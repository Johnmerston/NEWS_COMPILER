/**
 * Local browser smoke test for the built PWA (npm run preview on :4173).
 * Uses an already-installed Chrome/Edge via playwright-core — no browser download.
 *
 * Run: node scripts/smoke.mjs
 */
import { existsSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.SMOKE_URL || 'http://127.0.0.1:4173/';
const SHOTS = process.env.SMOKE_SHOTS || path.join(os.tmpdir(), 'news-compiler-shots');
mkdirSync(SHOTS, { recursive: true });

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const executablePath = CANDIDATES.find((candidate) => existsSync(candidate));
if (!executablePath) throw new Error('No Chrome/Edge found. Set CHROME_PATH.');

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond), detail });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? ` — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
}

const rectInfo = () => {
  const r = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { y: +b.y.toFixed(1), bottom: +b.bottom.toFixed(1), h: +b.height.toFixed(1), x: +b.x.toFixed(1), right: +b.right.toFixed(1), w: +b.width.toFixed(1) };
  };
  return {
    vw: innerWidth,
    vh: innerHeight,
    sw: document.documentElement.scrollWidth,
    sh: document.documentElement.scrollHeight,
    topbar: r('.topbar'),
    wire: r('.wire'),
    deck: r('.deck'),
    rail: r('.rail'),
    card: r('.story-card'),
    cardTop: r('.card-top'),
    chips: r('.chips'),
    body: r('.card-body'),
    headline: r('.headline'),
    excerpt: r('.excerpt'),
    sourceRow: r('.source-row'),
    onboardingPanel: r('.onboarding-panel'),
    onboardingScroll: (() => {
      const el = document.querySelector('.onboarding-panel');
      return el ? { scrollHeight: el.scrollHeight, clientHeight: el.clientHeight } : null;
    })(),
    railName: document.querySelector('.rail-channel-name')?.textContent?.trim() ?? null,
    railChannelKicker: document.querySelector('.rail-channel-kicker')?.textContent?.trim() ?? null,
    storyCount: document.querySelector('.rail-story-count')?.textContent?.trim() ?? null,
    headlineText: document.querySelector('.story-card .headline')?.textContent?.trim() ?? null,
    kickerText: document.querySelector('.card-kicker')?.textContent?.trim() ?? null,
    sourceName: document.querySelector('.story-card .source-name')?.textContent?.trim() ?? null,
    locChip: document.querySelector('.loc-chip .loc-name')?.textContent?.trim() ?? null,
    wireLabel: document.querySelector('.wire-label')?.textContent?.trim() ?? null,
    wireClass: document.querySelector('.wire')?.className ?? null,
    onLine: navigator.onLine,
    sheetOpen: Boolean(document.querySelector('.sheet-panel')),
    onboardingOpen: Boolean(document.querySelector('.onboarding-layer')),
    chipsText: [...document.querySelectorAll('.story-card .chips .chip')].map((x) => x.textContent?.replace(/\s+/g, ' ').trim()),
    modalCount: document.querySelectorAll('[role="dialog"]').length,
  };
};

const tickerState = (page) =>
  page.evaluate(() => {
    const track = document.querySelector('.ticker-track');
    const sets = [...document.querySelectorAll('.ticker-set')];
    const viewport = document.querySelector('.wire-window');
    const style = track ? getComputedStyle(track) : null;
    let matrix = null;
    if (style?.transform && style.transform !== 'none') {
      try {
        matrix = new DOMMatrixReadOnly(style.transform);
      } catch {
        matrix = null;
      }
    }
    return {
      transform: style?.transform ?? null,
      tx: matrix ? matrix.e : null,
      ty: matrix ? matrix.f : null,
      copies: sets.length,
      setWidth: sets[0]?.getBoundingClientRect().width ?? 0,
      totalWidth: track?.getBoundingClientRect().width ?? 0,
      viewportWidth: viewport?.clientWidth ?? 0,
    };
  });

function coversTickerWindow(state) {
  // At the end of a cycle the visible window needs setWidth + viewportWidth of track.
  return state.copies >= 2 && state.setWidth > 0 && state.totalWidth >= state.setWidth + state.viewportWidth - 1;
}

async function swipeMouse(page, x1, y1, x2, y2, steps = 12, holdAtEnd = false, stepDelay = 12) {
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps);
    if (stepDelay > 0) await page.waitForTimeout(stepDelay);
  }
  if (holdAtEnd) return;
  await page.mouse.up();
}

async function loadPage(context, { clearStorage = true } = {}) {
  context.setDefaultTimeout(10000);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('dialog', async (dialog) => {
    errors.push(`unexpected dialog: ${dialog.message()}`);
    await dialog.dismiss();
  });
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  if (clearStorage) {
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'domcontentloaded' });
  }
  await page.waitForSelector('.onboarding-layer, .app-main', { timeout: 15000 });
  await page.waitForTimeout(450);
  return { page, errors };
}

async function dismissOnboarding(page) {
  const start = page.locator('.onboarding-start');
  if (await start.count()) {
    await start.click();
    await page.waitForSelector('.onboarding-layer', { state: 'detached', timeout: 5000 });
    await page.waitForTimeout(550);
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--disable-features=Translate'] });

  // ------------------------------------------------------------------ main flow
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    locale: 'en-IN',
    colorScheme: 'dark',
    permissions: ['geolocation'],
    geolocation: { latitude: 11.0168, longitude: 76.9558 },
  });

  const { page, errors } = await loadPage(context);
  await page.screenshot({ path: path.join(SHOTS, '01-onboarding-390x844.png') });
  let info = await page.evaluate(rectInfo);
  check('Onboarding visible on first run', info.onboardingOpen);
  check('Onboarding fits 390x844 without scroll', info.onboardingScroll && info.onboardingScroll.scrollHeight <= info.onboardingScroll.clientHeight + 2, info.onboardingScroll);
  await dismissOnboarding(page);

  info = await page.evaluate(rectInfo);
  await page.screenshot({ path: path.join(SHOTS, '02-top-390x844.png') });
  check('Onboarding dismissed', !info.onboardingOpen);
  check('390x844: no horizontal document overflow', info.sw <= info.vw, { sw: info.sw, vw: info.vw });
  check('390x844: deck fits viewport between ticker and rail', info.deck.y >= info.topbar.bottom && info.deck.bottom <= info.rail.y + 1, { deck: info.deck, rail: info.rail });
  check('390x844: story card exactly fills deck area', info.card && Math.abs(info.card.h - info.deck.h) < 2 && Math.abs(info.card.bottom - info.deck.bottom) < 2, { card: info.card, deck: info.deck });
  check('390x844: source row inside card', info.sourceRow && info.sourceRow.bottom <= info.card.bottom + 1, { sourceRow: info.sourceRow, card: info.card });
  check('390x844: card body does not overlap top kicker', info.body && info.body.y >= info.cardTop.bottom - 1, { bodyTop: info.body?.y, kickerBottom: info.cardTop?.bottom });
  check('390x844: rail dots + labels visible', info.rail.bottom <= info.vh + 1, { railBottom: info.rail?.bottom, vh: info.vh });
  check('First card has headline and original source link', Boolean(info.headlineText && info.sourceName), { headline: info.headlineText, source: info.sourceName });

  // Publisher logo + alert palette tokens.
  await page
    .waitForFunction(() => {
      const img = document.querySelector('.story-card .source-logo');
      return Boolean(img && img.complete && img.naturalWidth > 0);
    }, undefined, { timeout: 5000 })
    .catch(() => {});
  const branding = await page.evaluate(() => {
    const img = document.querySelector('.story-card .source-logo');
    const initials = document.querySelector('.story-card .source-mark.is-initials');
    const root = getComputedStyle(document.documentElement);
    return {
      logoSrc: img?.getAttribute('src') ?? null,
      logoLoaded: Boolean(img && img.complete && img.naturalWidth > 0),
      hasInitialsBox: Boolean(initials),
      signal: root.getPropertyValue('--signal').trim(),
      amber: root.getPropertyValue('--amber').trim(),
      paper: root.getPropertyValue('--paper').trim(),
    };
  });
  check('Story card shows the publisher’s original logo, not an initials box', Boolean(branding.logoSrc && branding.logoSrc.startsWith('/NEWS_COMPILER/logos/') && branding.logoLoaded && !branding.hasInitialsBox), branding);
  check('Alert newsroom palette tokens are active', branding.signal === '#ff3b30' && branding.amber === '#ffb000' && branding.paper === '#f7f1e6', { signal: branding.signal, amber: branding.amber, paper: branding.paper });

  // iOS 26+ top blur guards: no black-translucent tag, opaque sticky top bar.
  const header = await page.evaluate(() => {
    const el = document.querySelector('.topbar');
    const cs = el ? getComputedStyle(el) : null;
    const meta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    const rect = el?.getBoundingClientRect();
    const webkitBackdrop = cs ? cs.getPropertyValue('-webkit-backdrop-filter') : 'none';
    return {
      meta: meta?.getAttribute('content') ?? null,
      position: cs?.position ?? null,
      top: cs?.top ?? null,
      bg: cs?.backgroundColor ?? null,
      backdrop: cs && cs.backdropFilter && cs.backdropFilter !== 'none' ? cs.backdropFilter : webkitBackdrop && webkitBackdrop !== 'none' ? webkitBackdrop : 'none',
      rect: rect ? { top: rect.top, left: rect.left, width: rect.width } : null,
    };
  });
  check('No black-translucent status-bar tag (prevents iOS 26+ top blur)', header.meta === null, { meta: header.meta });
  check('Top bar is opaque, full-width and sticky at top 0', header.position === 'sticky' && header.bg === 'rgb(7, 8, 10)' && header.backdrop === 'none' && header.top === '0px' && Math.abs((header.rect?.width ?? 0) - 390) < 1, header);

  // Ticker: JS rAF marquee, enough repeated sets to cover the window, and
  // press-to-pause / smooth-resume.
  const tickerA = await tickerState(page);
  await page.waitForTimeout(450);
  const tickerB = await tickerState(page);
  check('Live wire ticker is moving', Boolean(tickerA.transform && tickerB.transform && tickerA.transform !== tickerB.transform), { before: tickerA.transform, after: tickerB.transform });
  check('Live wire has enough copies to cover the whole loop', coversTickerWindow(tickerA), { copies: tickerA.copies, setWidth: +tickerA.setWidth.toFixed(1), totalWidth: +tickerA.totalWidth.toFixed(1), viewportWidth: tickerA.viewportWidth });

  const wireBox = await page.locator('.wire').boundingBox();
  const pressX = wireBox.x + wireBox.width * 0.72;
  const pressY = wireBox.y + wireBox.height / 2;
  await page.mouse.move(pressX, pressY);
  await page.mouse.down();
  await page.waitForTimeout(140);
  const pausedA = await tickerState(page);
  await page.waitForTimeout(300);
  const pausedB = await tickerState(page);
  check('Ticker pauses while pressed', pausedA.transform !== null && pausedA.transform === pausedB.transform, { at: pausedA.tx, later: pausedB.tx });
  // Move off the ticker while still holding: pointer-leave resumes it without a jump.
  await page.mouse.move(pressX, wireBox.y + wireBox.height + 70, { steps: 5 });
  await page.waitForTimeout(120);
  const resumedA = await tickerState(page);
  await page.waitForTimeout(320);
  const resumedB = await tickerState(page);
  await page.mouse.up();
  await page.waitForTimeout(120);
  check('Ticker resumes smoothly after press ends', resumedA.transform !== null && resumedB.transform !== null && resumedA.transform !== resumedB.transform, { at: resumedA.tx, later: resumedB.tx });
  check('Press-pause on the ticker does not open a sheet or navigate', await page.evaluate(() => !document.querySelector('.sheet-panel') && document.querySelector('.rail-story-count')?.textContent?.trim() === '01/34'));

  // Anchor attributes and target.
  const anchor = await page.evaluate(() => {
    const a = document.querySelector('.story-card a.source-row');
    return a ? { href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel'), text: a.textContent?.replace(/\s+/g, ' ').trim() } : null;
  });
  check('Source link points to publisher with safe target', Boolean(anchor?.href?.startsWith('http') && anchor.target === '_blank' && /noopener/.test(anchor.rel ?? '')), anchor);

  // Horizontal swipe: next.
  const before = await page.evaluate(rectInfo);
  const deckBox = await page.locator('.deck').boundingBox();
  const cy = deckBox.y + deckBox.height * 0.46;
  const dragEndX = deckBox.x + deckBox.width * 0.2;
  const expectedDragX = dragEndX - (deckBox.x + deckBox.width * 0.78);
  await swipeMouse(page, deckBox.x + deckBox.width * 0.78, cy, dragEndX, cy, 10, true);
  await page.screenshot({ path: path.join(SHOTS, '02b-dragging.png') });
  const midDrag = await page.evaluate(() => {
    const el = document.querySelector('.card-drag');
    const m = el ? new DOMMatrixReadOnly(getComputedStyle(el).transform) : null;
    return {
      ghost: Boolean(document.querySelector('.card-ghost')),
      dragTransform: el ? getComputedStyle(el).transform : 'none',
      tx: m ? m.e : 0,
      ty: m ? m.f : 0,
      rotationDeg: m ? (Math.atan2(m.b, m.a) * 180) / Math.PI : 0,
    };
  });
  await page.mouse.up();
  await page.waitForTimeout(850);
  let after = await page.evaluate(rectInfo);
  check('Horizontal drag renders a live transform', midDrag.dragTransform !== 'none', midDrag);
  check('Card tracks the finger about 1:1 during a drag', Math.abs(midDrag.tx - expectedDragX) <= 2 && Math.abs(midDrag.ty) <= 1, { tx: +midDrag.tx.toFixed(2), expected: +expectedDragX.toFixed(2), ty: +midDrag.ty.toFixed(2) });
  check('Card tilt stays subtle while dragging', Math.abs(midDrag.rotationDeg) <= 2.35, { rotationDeg: +midDrag.rotationDeg.toFixed(2) });
  check('Swipe left advances to next story', after.storyCount !== before.storyCount && after.headlineText !== before.headlineText, { before: before.storyCount, after: after.storyCount });
  check('Swipe does not accidentally open a sheet', !after.sheetOpen && after.modalCount === 0);

  // Swipe right: back.
  await swipeMouse(page, deckBox.x + deckBox.width * 0.22, cy, deckBox.x + deckBox.width * 0.8, cy, 10);
  await page.waitForTimeout(850);
  after = await page.evaluate(rectInfo);
  check('Swipe right returns to previous story', after.storyCount === before.storyCount && after.headlineText === before.headlineText, { count: after.storyCount, headline: after.headlineText?.slice(0, 50) });

  // Small drag bounces back with a short spring and leaves no residual offset.
  await swipeMouse(page, deckBox.x + deckBox.width * 0.57, cy, deckBox.x + deckBox.width * 0.54, cy, 4);
  await page.waitForTimeout(450);
  after = await page.evaluate(rectInfo);
  const bounced = await page.evaluate(() => {
    const el = document.querySelector('.card-drag');
    const m = el ? new DOMMatrixReadOnly(getComputedStyle(el).transform) : null;
    return { tx: m ? m.e : 99, ty: m ? m.f : 99, rotationDeg: m ? (Math.atan2(m.b, m.a) * 180) / Math.PI : 99 };
  });
  check('A short drag snaps back without navigating', after.storyCount === before.storyCount && after.headlineText === before.headlineText);
  check('Failed swipe returns cleanly to rest', Math.abs(bounced.tx) < 1 && Math.abs(bounced.ty) < 1 && Math.abs(bounced.rotationDeg) < 0.2, bounced);

  // A plain tap in the middle of the card must not navigate.
  await page.mouse.click(deckBox.x + deckBox.width * 0.5, deckBox.y + deckBox.height * 0.42);
  await page.waitForTimeout(250);
  after = await page.evaluate(rectInfo);
  check('Tap on the card does not navigate', after.storyCount === before.storyCount && !after.sheetOpen, { count: after.storyCount, sheet: after.sheetOpen });

  // Real touch pointer sequence via CDP (what a phone actually sends).
  const cdp = await context.newCDPSession(page);
  const touchSwipe = async (x1, y1, x2, y2, steps = 12) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1, id: 1 }] });
    for (let i = 1; i <= steps; i += 1) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x1 + ((x2 - x1) * i) / steps, y: y1 + ((y2 - y1) * i) / steps, id: 1 }],
      });
      await page.waitForTimeout(12);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await touchSwipe(deckBox.x + deckBox.width * 0.8, cy, deckBox.x + deckBox.width * 0.2, cy);
  await page.waitForTimeout(900);
  after = await page.evaluate(rectInfo);
  check('Touch swipe left advances the deck', after.storyCount === '02/34' && after.headlineText !== before.headlineText, { count: after.storyCount });
  await touchSwipe(deckBox.x + deckBox.width * 0.2, cy, deckBox.x + deckBox.width * 0.8, cy);
  await page.waitForTimeout(900);
  after = await page.evaluate(rectInfo);
  check('Touch swipe right returns without opening a link', after.storyCount === '01/34' && !after.sheetOpen, { count: after.storyCount });

  // A fast, shorter flick (below the distance threshold) should commit.
  await swipeMouse(page, deckBox.x + deckBox.width * 0.64, cy, deckBox.x + deckBox.width * 0.52, cy, 3, false, 0);
  await page.waitForTimeout(650);
  after = await page.evaluate(rectInfo);
  check('Short quick flick left advances the story', after.storyCount === '02/34', { count: after.storyCount });
  await swipeMouse(page, deckBox.x + deckBox.width * 0.48, cy, deckBox.x + deckBox.width * 0.6, cy, 3, false, 0);
  await page.waitForTimeout(650);
  after = await page.evaluate(rectInfo);
  check('Short quick flick right returns to the previous story', after.storyCount === '01/34', { count: after.storyCount });

  // Slightly diagonal drag (84px left, 74px up): dominant horizontal axis wins
  // with the less sensitive lock, and the story changes rather than stalling.
  const diagStartX = deckBox.x + deckBox.width * 0.68;
  const diagStartY = deckBox.y + deckBox.height * 0.58;
  await swipeMouse(page, diagStartX, diagStartY, diagStartX - 84, diagStartY - 74, 12);
  await page.waitForTimeout(700);
  after = await page.evaluate(rectInfo);
  check('Slightly diagonal swipe locks to its dominant horizontal axis', after.storyCount === '02/34', { count: after.storyCount, vyKicker: after.railChannelKicker });
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(700);
  after = await page.evaluate(rectInfo);
  check('Keyboard previous restores the story after the diagonal swipe', after.storyCount === '01/34', { count: after.storyCount });

  // Vertical swipe up: next channel (Local).
  await swipeMouse(page, deckBox.x + deckBox.width * 0.5, deckBox.y + deckBox.height * 0.62, deckBox.x + deckBox.width * 0.5, deckBox.y + deckBox.height * 0.2, 10);
  await page.waitForTimeout(900);
  after = await page.evaluate(rectInfo);
  check('Swipe up changes to Local channel', after.railName === 'Coimbatore' && /CH 02/.test(after.railChannelKicker ?? ''), { railName: after.railName, kicker: after.railChannelKicker });
  await page.screenshot({ path: path.join(SHOTS, '02c-local-channel.png') });

  // Vertical swipe down: back to For You.
  await swipeMouse(page, deckBox.x + deckBox.width * 0.5, deckBox.y + deckBox.height * 0.25, deckBox.x + deckBox.width * 0.5, deckBox.y + deckBox.height * 0.72, 10);
  await page.waitForTimeout(900);
  after = await page.evaluate(rectInfo);
  check('Swipe down returns to For You', after.railName === 'For You' && /CH 01/.test(after.railChannelKicker ?? ''), { railName: after.railName });

  // Bounce at the first card (no previous story).
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(450);
  after = await page.evaluate(rectInfo);
  check('At first card, previous does nothing', after.storyCount === before.storyCount, after.storyCount);

  // Walk For You to find a text-only fallback card and a translated card.
  let foundFallback = false;
  let foundTranslated = false;
  for (let i = 0; i < 34; i += 1) {
    const state = await page.evaluate(() => ({
      noImage: Boolean(document.querySelector('.story-card.no-image:not(.empty-card)')),
      translated: Boolean(document.querySelector('.story-card .chips .translate-glyph')),
      count: document.querySelector('.rail-story-count')?.textContent?.trim(),
      headline: document.querySelector('.story-card .headline')?.textContent?.trim(),
    }));
    if (state.noImage && !foundFallback) {
      foundFallback = true;
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(SHOTS, '03-fallback-noimage.png') });
      const fallbackLayout = await page.evaluate(rectInfo);
      check('Text-only fallback card fits one screen', fallbackLayout.sourceRow && fallbackLayout.sourceRow.bottom <= fallbackLayout.card.bottom + 1 && fallbackLayout.body.y >= fallbackLayout.cardTop.bottom - 1, { card: fallbackLayout.card, body: fallbackLayout.body, kicker: fallbackLayout.cardTop, sourceRow: fallbackLayout.sourceRow });
    }
    if (state.translated && !foundTranslated) {
      foundTranslated = true;
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(SHOTS, '04-translated-card.png') });
      // cluster / translated chip opens the story sheet
      const chip = page.locator('.story-card .chips .chip--action').filter({ hasText: /Translated/i }).first();
      await chip.click();
      await page.waitForSelector('.sheet-panel', { timeout: 4000 });
      await page.waitForTimeout(650);
      await page.screenshot({ path: path.join(SHOTS, '05-story-sheet-translated.png') });
      const sheet = await page.evaluate(() => {
        const panel = document.querySelector('.sheet-panel');
        const panelRect = panel?.getBoundingClientRect();
        return {
          title: document.querySelector('.sheet-title')?.textContent?.trim(),
          headline: document.querySelector('.sheet-headline')?.textContent?.trim(),
          originalTitle: document.querySelector('.original-title')?.textContent?.trim(),
          originalLang: document.querySelector('.original-block')?.getAttribute('lang'),
          timelineCount: document.querySelectorAll('.timeline-item').length,
          timelineTitle: document.querySelector('.timeline-title')?.textContent?.trim(),
          sourceLink: document.querySelector('.provenance-card a')?.getAttribute('href'),
          panelTop: panelRect?.top,
          panelBottom: panelRect?.bottom,
          bodyScrollable: (() => { const b = document.querySelector('.sheet-body'); return b ? b.scrollHeight > b.clientHeight : false; })(),
          vh: innerHeight,
          focusInside: Boolean(panel && document.activeElement && panel.contains(document.activeElement)),
          inlineScripts: document.querySelectorAll('.sheet-panel script').length,
        };
      });
      check('Translated card opens a story provenance sheet', sheet.title === 'Source & coverage' && Boolean(sheet.headline), { title: sheet.title, headline: sheet.headline?.slice(0, 50) });
      check('Story sheet keeps the original Tamil headline and language', Boolean(sheet.originalTitle && sheet.originalLang === 'ta'), { lang: sheet.originalLang, original: sheet.originalTitle?.slice(0, 45) });
      check('Story sheet has a coverage timeline and publisher link', sheet.timelineCount >= 1 && Boolean(sheet.timelineTitle) && Boolean(sheet.sourceLink?.startsWith('http')), { timelineCount: sheet.timelineCount, link: sheet.sourceLink?.slice(0, 40) });
      check('Story sheet stays inside viewport and takes focus', sheet.panelTop >= 0 && sheet.panelBottom <= sheet.vh + 1 && sheet.focusInside, { top: sheet.panelTop, bottom: sheet.panelBottom, vh: sheet.vh });
      check('Story sheet content did not inject scripts', sheet.inlineScripts === 0);
      await page.locator('.sheet-close').click();
      await page.waitForSelector('.sheet-panel', { state: 'detached', timeout: 3000 });
      await page.waitForTimeout(350);
    }
    if (foundFallback && foundTranslated) break;
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(520);
  }
  check('Found a text-only fallback card in For You', foundFallback);
  check('Found a translated Tamil card in For You', foundTranslated);

  // Native story sheet from the top-right card info button.
  await page.locator('.story-card .card-info').click();
  await page.waitForSelector('.sheet-panel', { timeout: 4000 });
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.sheet-panel', { state: 'detached', timeout: 3000 });
  await page.waitForTimeout(300);
  after = await page.evaluate(rectInfo);
  check('Escape closes the story sheet', !after.sheetOpen);

  // Wire ticker.
  await page.locator('.wire').click();
  await page.waitForSelector('.sheet-panel', { timeout: 4000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS, '06-wire-sheet.png') });
  const wire = await page.evaluate(() => ({
    title: document.querySelector('.sheet-title')?.textContent?.trim(),
    rows: document.querySelectorAll('.wire-row').length,
    external: [...document.querySelectorAll('.wire-row')].every((a) => a.getAttribute('target') === '_blank' && (a.getAttribute('href') ?? '').startsWith('http')),
  }));
  check('Ticker opens the Live wire sheet with publisher links', wire.title === 'Live wire' && wire.rows > 0 && wire.external, wire);
  await page.locator('.sheet-close').click();
  await page.waitForSelector('.sheet-panel', { state: 'detached', timeout: 3000 });
  await page.waitForTimeout(250);

  // Channels sheet.
  await page.locator('.rail-channel').click();
  await page.waitForSelector('.sheet-panel', { timeout: 4000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS, '07-channels-sheet.png') });
  const channelsSheet = await page.evaluate(() => ({
    rows: document.querySelectorAll('.channel-row').length,
    active: document.querySelector('.channel-row.is-active .channel-row-title')?.textContent?.replace(/\s+/g, ' ').trim(),
    items: [...document.querySelectorAll('.channel-row')].map((x) => x.textContent?.replace(/\s+/g, ' ').trim().slice(0, 100)),
  }));
  check('Channels sheet lists all 11 sections and marks the active one', channelsSheet.rows === 11 && Boolean(channelsSheet.active), { rows: channelsSheet.rows, active: channelsSheet.active });
  const worldRow = page.locator('.channel-row').filter({ hasText: '05World' });
  await worldRow.click();
  await page.waitForSelector('.sheet-panel', { state: 'detached', timeout: 4000 });
  await page.waitForTimeout(850);
  after = await page.evaluate(rectInfo);
  check('Selecting World jumps to the World channel', after.railName === 'World' && /CH 05/.test(after.railChannelKicker ?? ''), { rail: after.railName, kicker: after.railChannelKicker });
  await page.screenshot({ path: path.join(SHOTS, '08-world.png') });

  // About sheet.
  await page.locator('.topbar-info').click();
  await page.waitForSelector('.sheet-panel', { timeout: 4000 });
  await page.waitForTimeout(650);
  await page.screenshot({ path: path.join(SHOTS, '09-about-sheet.png') });
  const about = await page.evaluate(() => ({
    title: document.querySelector('.sheet-title')?.textContent?.trim(),
    stats: document.querySelectorAll('.stat-tile').length,
    rules: document.querySelectorAll('.rules-list li').length,
    sources: document.querySelectorAll('.source-card').length,
    owners: document.querySelectorAll('.source-card-owner').length,
  }));
  check('About sheet shows stats, trust rules and publisher registry', about.title === 'How this is compiled' && about.stats === 4 && about.rules >= 5 && about.sources >= 20 && about.owners === about.sources, about);
  await page.locator('.sheet-close').click();
  await page.waitForSelector('.sheet-panel', { state: 'detached', timeout: 3000 });
  await page.waitForTimeout(250);

  // Location sheet + GPS + manual edition.
  await page.locator('.loc-chip').click();
  await page.waitForSelector('.sheet-panel', { timeout: 4000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS, '10-location-sheet.png') });
  const locationSheet = await page.evaluate(() => ({
    title: document.querySelector('.sheet-title')?.textContent?.trim(),
    editions: document.querySelectorAll('.edition-chip').length,
    groups: document.querySelectorAll('.edition-group').length,
    active: document.querySelector('.edition-chip.is-active')?.textContent?.trim(),
  }));
  check('Location sheet groups all city editions', locationSheet.title === 'Location' && locationSheet.editions >= 50 && locationSheet.groups >= 20 && locationSheet.active === 'Coimbatore', locationSheet);

  await page.locator('.location-btn').click();
  // Permissions + mock geolocation are pre-granted; reverse geocoding falls back to nearest city.
  await page.waitForSelector('.sheet-panel', { state: 'detached', timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(900);
  let gpsState = await page.evaluate(() => ({
    sheetOpen: Boolean(document.querySelector('.sheet-panel')),
    loc: document.querySelector('.loc-chip .loc-name')?.textContent?.trim(),
    stored: localStorage.getItem('news-compiler:v1'),
    alert: document.querySelector('.sheet-alert')?.textContent?.trim(),
  }));
  if (gpsState.sheetOpen) {
    // Could be a geolocation/reverse-geocode hiccup or unsupported-place notice; report it rather than hang.
    await page.locator('.sheet-close').click();
    await page.waitForSelector('.sheet-panel', { state: 'detached', timeout: 3000 });
  }
  let stored = gpsState.stored ? JSON.parse(gpsState.stored) : null;
  check('GPS finds Coimbatore and keeps the Coimbatore edition', gpsState.loc === 'Coimbatore' && stored?.location?.source === 'gps' && stored?.location?.matched === true, { loc: gpsState.loc, source: stored?.location?.source, matched: stored?.location?.matched, alert: gpsState.alert });

  // Manual edition switch to Mumbai via the picker.
  await page.locator('.loc-chip').click();
  await page.waitForSelector('.sheet-panel', { timeout: 4000 });
  await page.waitForTimeout(450);
  await page.locator('.edition-chip').filter({ hasText: /^Mumbai$/ }).click();
  await page.waitForSelector('.sheet-panel', { state: 'detached', timeout: 4000 });
  await page.waitForTimeout(700);
  after = await page.evaluate(rectInfo);
  check('Picking Mumbai updates the edition and resets to For You', after.locChip === 'Mumbai' && after.railName === 'For You', { loc: after.locChip, rail: after.railName });
  await page.screenshot({ path: path.join(SHOTS, '11-mumbai-edition.png') });
  const mumbaiChannels = await page.evaluate(() => {
    const names = [...document.querySelectorAll('.rail-dot')].map((d) => d.getAttribute('aria-label'));
    return names;
  });
  check('Mumbai edition has populated local and state channels', mumbaiChannels.some((x) => /Local · Mumbai — \d+ stories/.test(x ?? '')), mumbaiChannels.slice(0, 4));

  // Switch back to Coimbatore manually.
  await page.locator('.loc-chip').click();
  await page.waitForSelector('.sheet-panel', { timeout: 4000 });
  await page.waitForTimeout(400);
  await page.locator('.edition-chip').filter({ hasText: /^Coimbatore$/ }).click();
  await page.waitForSelector('.sheet-panel', { state: 'detached', timeout: 4000 });
  await page.waitForTimeout(600);
  after = await page.evaluate(rectInfo);
  check('Manual switch back to Coimbatore works', after.locChip === 'Coimbatore', after.locChip);

  const errorsBeforeOffline = [...errors];
  check('No browser console errors / page errors before offline test', errorsBeforeOffline.length === 0, errorsBeforeOffline.slice(0, 8));

  // Offline behaviour via service worker after its runtime cache is warm.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForTimeout(700);
  let sw = await page.evaluate(async () => ({ controller: Boolean(navigator.serviceWorker.controller), caches: await caches.keys() }));
  if (!sw.controller) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.app-main', { timeout: 15000 });
    await page.waitForTimeout(800);
    sw = await page.evaluate(async () => ({ controller: Boolean(navigator.serviceWorker.controller), caches: await caches.keys() }));
  }
  check('Service worker controls the page and keeps a data cache', sw.controller && sw.caches.includes('news-data'), sw);
  await context.setOffline(true);
  // Let Chrome's network emulation flip navigator.onLine before reloading.
  await page.waitForFunction(() => navigator.onLine === false, null, { timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(150);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.app-main', { timeout: 15000 });
    await page.waitForTimeout(1000);
    let offline = await page.evaluate(rectInfo);
    const swOfflineReported = offline.onLine === false;
    if (offline.onLine) {
      // Playwright's offline emulation occasionally leaves navigator.onLine
      // true after a service-worker-served reload. Deliver the same offline
      // signal the OS would, so the UI's offline state can still be verified.
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
        window.dispatchEvent(new Event('offline'));
      });
      await page.waitForTimeout(250);
      offline = await page.evaluate(rectInfo);
    }
    await page.screenshot({ path: path.join(SHOTS, '12-offline.png') });
    check('Offline reload renders the saved deck', Boolean(offline.headlineText && offline.locChip === 'Coimbatore' && offline.sheetOpen === false), { headline: offline.headlineText?.slice(0, 50), loc: offline.locChip });
    check('Offline ticker is labelled SAVED', offline.wireLabel === 'SAVED', { label: offline.wireLabel, wireClass: offline.wireClass, onLine: offline.onLine, swOfflineReported });
  } finally {
    await context.setOffline(false);
  }

  check('Only offline-related resource errors were logged while offline', errors.every((e) => /ERR_INTERNET_DISCONNECTED|ERR_FAILED|Failed to load resource/i.test(e)), errors.slice(errorsBeforeOffline.length, errorsBeforeOffline.length + 5));
  await context.close();

  // ------------------------------------------------------- responsive layouts
  for (const viewport of [
    { width: 375, height: 667, name: '375x667' },
    { width: 360, height: 640, name: '360x640' },
    { width: 320, height: 568, name: '320x568' },
    { width: 430, height: 932, name: '430x932' },
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      locale: 'en-IN',
      colorScheme: 'dark',
    });
    const { page: p, errors: pErrors } = await loadPage(ctx);
    await p.screenshot({ path: path.join(SHOTS, `v-${viewport.name}-onboarding.png`) });
    const ob = await p.evaluate(rectInfo);
    check(`${viewport.name}: onboarding fits without vertical scroll`, ob.onboardingScroll && ob.onboardingScroll.scrollHeight <= ob.onboardingScroll.clientHeight + 2, ob.onboardingScroll);
    check(`${viewport.name}: onboarding start button visible`, await p.locator('.onboarding-start').isVisible());
    await dismissOnboarding(p);
    let layout = await p.evaluate(rectInfo);
    await p.screenshot({ path: path.join(SHOTS, `v-${viewport.name}-deck.png`) });
    check(`${viewport.name}: no horizontal overflow`, layout.sw <= layout.vw, { sw: layout.sw, vw: layout.vw });
    check(`${viewport.name}: deck and rail fit viewport`, layout.deck.y >= layout.topbar.bottom && layout.deck.bottom <= layout.rail.y + 1 && layout.rail.bottom <= layout.vh + 1, { deck: layout.deck, rail: layout.rail, vh: layout.vh });
    check(`${viewport.name}: card fills deck`, layout.card && Math.abs(layout.card.h - layout.deck.h) < 2, { card: layout.card?.h, deck: layout.deck?.h });
    check(`${viewport.name}: source row inside card on first card`, layout.sourceRow && layout.sourceRow.bottom <= layout.card.bottom + 1 && layout.body.y >= layout.cardTop.bottom - 1, { sourceBottom: layout.sourceRow?.bottom, cardBottom: layout.card?.bottom, bodyTop: layout.body?.y, kickerBottom: layout.cardTop?.bottom });

    // Check the first 10 cards for text overflow/overlap at this viewport.
    let overflowCount = 0;
    let worst = null;
    for (let i = 0; i < 10; i += 1) {
      const m = await p.evaluate(rectInfo);
      const bad = m.body && m.cardTop && m.sourceRow && m.card && (m.body.y < m.cardTop.bottom - 1 || m.sourceRow.bottom > m.card.bottom + 1);
      if (bad) {
        overflowCount += 1;
        worst = { i, headline: m.headlineText?.slice(0, 45), bodyY: m.body?.y, kickerBottom: m.cardTop?.bottom, sourceBottom: m.sourceRow?.bottom, cardBottom: m.card?.bottom };
      }
      if (i < 9) {
        await p.keyboard.press('ArrowRight');
        await p.waitForTimeout(430);
      }
    }
    check(`${viewport.name}: first 10 cards keep clean separation between kicker and source row`, overflowCount === 0, worst ?? { overflowCount });
    await p.screenshot({ path: path.join(SHOTS, `v-${viewport.name}-card11.png`) });
    // Publisher images/CDNs can fail transiently; the UI falls back to text
    // cards by design. Only page errors and non-resource console errors fail here.
    const appErrors = pErrors.filter((message) => !/Failed to load resource|net::ERR_/i.test(message));
    check(`${viewport.name}: no app console/page errors`, appErrors.length === 0, pErrors.slice(0, 5));
    await ctx.close();
  }

  // --------------------------- reading resume + top-bar start-fresh button
  {
    const freshCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
    });
    const { page: rp } = await loadPage(freshCtx);
    await dismissOnboarding(rp);
    await rp.waitForSelector('.story-card', { timeout: 15000 });
    await rp.waitForTimeout(600);

    await rp.keyboard.press('ArrowRight');
    await rp.waitForTimeout(850);
    const moved = await rp.evaluate(rectInfo);
    await rp.waitForTimeout(300);
    await rp.reload({ waitUntil: 'domcontentloaded' });
    await rp.waitForSelector('.story-card', { timeout: 15000 });
    await rp.waitForTimeout(650);
    const resumed = await rp.evaluate(rectInfo);
    check(
      'Reading position resumes after a reload',
      moved.storyCount === '02/34' && resumed.storyCount === '02/34' && resumed.railName === 'For You',
      { moved: moved.storyCount, resumed: resumed.storyCount },
    );

    await rp.locator('.topbar-refresh').click();
    await rp.waitForTimeout(700);
    const reset = await rp.evaluate(rectInfo);
    const stored = await rp.evaluate(() => JSON.parse(localStorage.getItem('news-compiler:v1') || '{}'));
    check(
      'Top-bar refresh resets to For You story 1 and clears saved channel positions',
      reset.storyCount === '01/34' &&
        reset.railName === 'For You' &&
        /CH 01/.test(reset.railChannelKicker ?? '') &&
        stored.channelId === 'top' &&
        Object.keys(stored.storyByChannel ?? {}).length === 0,
      { count: reset.storyCount, rail: reset.railName, kicker: reset.railChannelKicker, stored },
    );

    await rp.reload({ waitUntil: 'domcontentloaded' });
    await rp.waitForSelector('.story-card', { timeout: 15000 });
    await rp.waitForTimeout(650);
    const afterResetReload = await rp.evaluate(rectInfo);
    check(
      'Refresh reset persists across another reload',
      afterResetReload.storyCount === '01/34' && afterResetReload.railName === 'For You',
      { count: afterResetReload.storyCount, rail: afterResetReload.railName },
    );
    await freshCtx.close();
  }

  // -------------------------- ticker with a short wire + viewport resizing
  {
    const snapshot = await (await fetch(new URL('data/news.json', BASE_URL).href, { cache: 'no-store' })).json();
    const wireId = snapshot.wire[0] ?? snapshot.stories[0].id;
    const shortSource = snapshot.sources.find((source) => source.id === 'bbc') ?? snapshot.sources[0];
    const shortSnapshot = {
      ...snapshot,
      wire: [wireId],
      stories: snapshot.stories.map((story) =>
        story.id === wireId
          ? { ...story, title: 'Short wire test', sourceId: shortSource.id, breaking: false }
          : story,
      ),
    };

    const shortCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      locale: 'en-IN',
      colorScheme: 'dark',
      serviceWorkers: 'block',
    });
    await shortCtx.route('**/data/news.json*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(shortSnapshot) }),
    );
    const sp = await shortCtx.newPage();
    sp.setDefaultTimeout(10000);
    await sp.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await sp.waitForSelector('.onboarding-layer, .app-main', { timeout: 15000 });
    await dismissOnboarding(sp);
    await sp.waitForTimeout(450);

    const shortA = await tickerState(sp);
    await sp.waitForTimeout(420);
    const shortB = await tickerState(sp);
    check('Short single-headline wire duplicates enough sets to cover its window', shortA.copies >= 3 && coversTickerWindow(shortA), { copies: shortA.copies, setWidth: +shortA.setWidth.toFixed(1), totalWidth: +shortA.totalWidth.toFixed(1), viewportWidth: shortA.viewportWidth });
    check('Short single-headline wire scrolls continuously', Boolean(shortA.transform && shortB.transform && shortA.transform !== shortB.transform), { before: shortA.tx, after: shortB.tx });

    await sp.setViewportSize({ width: 320, height: 640 });
    await sp.waitForTimeout(350);
    const narrowA = await tickerState(sp);
    await sp.waitForTimeout(320);
    const narrowB = await tickerState(sp);
    check('Short wire adapts to a 320px viewport and keeps scrolling', coversTickerWindow(narrowA) && narrowA.transform !== narrowB.transform, { copies: narrowA.copies, setWidth: +narrowA.setWidth.toFixed(1), viewportWidth: narrowA.viewportWidth, before: narrowA.tx, after: narrowB.tx });

    await sp.setViewportSize({ width: 430, height: 932 });
    await sp.waitForTimeout(350);
    const wideA = await tickerState(sp);
    await sp.waitForTimeout(320);
    const wideB = await tickerState(sp);
    check('Short wire adapts after resizing up to 430px and keeps scrolling', coversTickerWindow(wideA) && wideA.transform !== wideB.transform, { copies: wideA.copies, setWidth: +wideA.setWidth.toFixed(1), viewportWidth: wideA.viewportWidth, before: wideA.tx, after: wideB.tx });
    await shortCtx.close();
  }

  // ------------------------------------------- emulated iOS Home Screen app
  {
    const iosCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
      locale: 'en-IN',
      colorScheme: 'dark',
    });
    await iosCtx.addInitScript(() => {
      Object.defineProperty(navigator, 'standalone', { configurable: true, get: () => true });
      const original = window.matchMedia.bind(window);
      window.matchMedia = (query) => {
        if (/display-mode:\s*standalone/.test(query)) {
          return {
            matches: true,
            media: query,
            onchange: null,
            addListener() {},
            removeListener() {},
            addEventListener() {},
            removeEventListener() {},
            dispatchEvent() {
              return false;
            },
          };
        }
        return original(query);
      };
    });
    const ip = await iosCtx.newPage();
    const iosErrors = [];
    ip.on('pageerror', (error) => iosErrors.push(error.message));
    await ip.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await ip.waitForSelector('.onboarding-layer, .app-main', { timeout: 15000 });
    await dismissOnboarding(ip);
    await ip.waitForTimeout(1500);
    const iso = await ip.evaluate(() => {
      const app = document.querySelector('.app');
      const rect = app?.getBoundingClientRect();
      const rootStyle = getComputedStyle(document.documentElement);
      const bodyStyle = getComputedStyle(document.body);
      const rail = document.querySelector('.rail')?.getBoundingClientRect();
      const topbar = document.querySelector('.topbar')?.getBoundingClientRect();
      return {
        cls: document.documentElement.className,
        appHeightVar: rootStyle.getPropertyValue('--app-height').trim(),
        appHeight: rect?.height ?? 0,
        appBottom: rect?.bottom ?? 0,
        innerHeight: window.innerHeight,
        screenHeight: window.innerHeight,
        bodyPosition: bodyStyle.position,
        rootHeight: document.documentElement.getBoundingClientRect().height,
        railBottom: rail?.bottom ?? 0,
        topbarTop: topbar?.top ?? 0,
        topbarHeight: topbar?.height ?? 0,
      };
    });
    await ip.screenshot({ path: path.join(SHOTS, '14-ios-standalone-emulated.png') });
    check('iOS standalone: detected and flagged before paint', iso.cls.includes('ios-standalone'), iso.cls);
    check('iOS standalone: app height settles to the full inner viewport', Math.abs(iso.appHeight - iso.innerHeight) < 1.5 && Math.abs(iso.appBottom - iso.innerHeight) < 1.5 && Math.abs(iso.railBottom - iso.innerHeight) < 2, iso);
    check('iOS standalone: root is in normal flow with the settled height applied', iso.bodyPosition === 'static' && iso.appHeightVar === `${iso.innerHeight}px` && Math.abs(iso.rootHeight - iso.innerHeight) < 1.5, { var: iso.appHeightVar, bodyPosition: iso.bodyPosition, rootHeight: iso.rootHeight });
    check('iOS standalone: top bar rests at the top edge', Math.abs(iso.topbarTop) < 1 && iso.topbarHeight >= 50, { top: iso.topbarTop, height: iso.topbarHeight });
    check('iOS standalone emulation has no page errors', iosErrors.length === 0, iosErrors.slice(0, 4));
    await iosCtx.close();
  }

  // ------------------------------------------------------- landscape gate
  {
    const lctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const lp = await lctx.newPage();
    await lp.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await lp.waitForSelector('.app', { timeout: 15000 });
    await lp.waitForTimeout(400);
    const gate = await lp.evaluate(() => {
      const el = document.querySelector('.rotate-gate');
      if (!el) return null;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return { display: style.display, width: rect.width, height: rect.height, text: el.textContent?.replace(/\s+/g, ' ').trim() };
    });
    await lp.screenshot({ path: path.join(SHOTS, '13-landscape-gate.png') });
    check('Landscape phone view is blocked by the portrait-only gate', gate?.display === 'flex' && Math.round(gate.width) === 844 && Math.round(gate.height) === 390 && /portrait/i.test(gate.text ?? ''), gate);
    await lctx.close();
  }

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots: ${SHOTS}`);
  if (failed.length) {
    console.log('FAILED CHECKS:');
    for (const f of failed) console.log(` - ${f.name}: ${JSON.stringify(f.detail)}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
