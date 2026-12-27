# News Compiler

**The news, compiled. Not forwarded.**

A one-screen, strictly portrait news deck for **Coimbatore, Tamil Nadu, India and the world** — built from newsroom feeds, not WhatsApp or Instagram forwards.

[**Open the live app →**](https://johnmerston.github.io/NEWS_COMPILER/)

On iPhone: open the link in Safari → **Share → Add to Home Screen**. It launches standalone, portrait-only, with a saved snapshot for offline reading.

<p align="center">
  <img src="docs/screenshot-deck.jpg" width="360" alt="News Compiler deck on an iPhone-sized screen showing a lead story card" />
  &nbsp;&nbsp;
  <img src="docs/screenshot-sources.jpg" width="360" alt="Story provenance sheet with the original Tamil headline and coverage timeline" />
</p>

## What it is

- **One story per screen, one hand, zero page scroll.** The deck fills the viewport, respects iPhone safe areas, and never extends past one screen.
- **Two axes of swiping.** Left / right moves through stories. Up / down changes section. The dominant axis locks after only 5px, cards follow the finger 1:1 while a target exists, and a short deliberate drag (~15% of card width or ~9.5% of height) or a quick aligned flick commits. Taps and small finger jitter never navigate; failed swipes settle back on a short spring.
- **Trust is visible on every card.** Publisher name and logo, byline when the feed exposes one, published/updated time, corroboration count, translation label, and a clear **Read at source ↗** link to the publisher. The interface uses a high-alert newsroom palette — ink black, breaking red, hazard amber and newsprint paper.
- **No social forwards, no full-article scraping, no AI-written summaries.** Headlines and excerpts are the publisher's own, with tracking parameters stripped. Cards always link to the original.
- **Tamil is translated and labelled.** Tamil and other-language copy is machine-translated into English; story details preserve the original headline in its native script.
- **Location-aware without tracking.** Tap **Use my location** once to pick your city edition; or choose any of 50 supported city editions manually across 22 states and union territories. Coordinates are never stored by the app.
- **No push notifications, no accounts, no analytics, no ads.**

## The deck

| Gesture / control | Action |
| --- | --- |
| Swipe **left** | Next story in the current channel |
| Swipe **right** | Previous story |
| Swipe **up** | Next channel |
| Swipe **down** | Previous channel |
| Tap **Read at source ↗** | Open the publisher's article in a new tab |
| Tap the **ⓘ** on a card or the cluster/translation chip | Story provenance sheet: source info, original headline, coverage timeline |
| Tap the **LIVE** wire | Open the Live wire sheet with recent hard-news signals |
| Tap the **channel label** or a **dot** in the bottom rail | Jump to any section |
| Tap the **location chip** | Use GPS or pick a city edition |
| Tap the **refresh icon** in the top bar | Start fresh from For You, story 1 (clears saved reading positions) |
| Arrow keys (desktop / external keyboard) | Same four directions as swiping |
| **Esc** | Close an open sheet |

**Sections, in swipe order:** For You → Local → State → India → World → Politics → Markets → Sport → Cinema → Sci & Tech → Cities.

Each city edition has its own **For You**, **Local** and **State** decks. For You balances city, state, national, world, top-Indian-city and desk stories, with more weight on hard, place-relevant reporting. The **Cities** channel carries reporting from Delhi, Mumbai, Bengaluru, Hyderabad, Chennai, Kolkata, Pune, Ahmedabad, Jaipur, Lucknow, Surat, Nagpur, Kanpur and Patna.

**Supported city editions (50):**
- **Tamil Nadu:** Coimbatore (default launch edition), Chennai, Madurai, Tiruchirappalli, Salem, Tiruppur, Erode, Vellore, Tirunelveli, Thanjavur, Ooty, Kanchipuram, Chengalpattu
- **Karnataka:** Bengaluru, Mysuru, Mangaluru, Hubballi
- **Kerala:** Kochi, Thiruvananthapuram, Kozhikode
- **Andhra Pradesh:** Visakhapatnam, Vijayawada
- **Telangana:** Hyderabad
- **Maharashtra:** Mumbai, Pune, Nagpur, Thane
- **Delhi:** Delhi
- **West Bengal:** Kolkata
- **Gujarat:** Ahmedabad, Surat, Vadodara, Rajkot
- **Rajasthan:** Jaipur
- **Uttar Pradesh:** Lucknow, Noida, Kanpur, Varanasi, Prayagraj
- **Uttarakhand:** Dehradun
- **Haryana:** Gurugram
- **Madhya Pradesh:** Bhopal
- **Bihar:** Patna
- **Jharkhand:** Ranchi
- **Odisha:** Bhubaneswar
- **Assam:** Guwahati
- **Goa:** Panaji
- **Chandigarh:** Chandigarh
- **Punjab:** Ludhiana
- **Puducherry:** Puducherry

If GPS finds a place without a dedicated edition, the app looks for the nearest supported edition within ~120 km and labels it explicitly as a nearest-edition fallback in the Location sheet (e.g. “No dedicated city edition for Pollachi yet. Showing the nearest supported edition: Coimbatore (~40 km away).”) If no supported edition is nearby, it stays on Coimbatore and says so instead of pretending it covers your city.

## Trust model

News Compiler is not a neutrality score or a truth detector. It is a narrow, transparent pipeline:

1. **Publisher feeds only.** Every card comes from a newsroom's own RSS/Atom feed. There are no social posts, user submissions or scraped article bodies.
2. **Attribution on every card.** Publisher, byline (when present), desk, timestamp and a direct source link. The card truncates the publisher's excerpt; the full story lives at the source.
3. **Conservative corroboration.** Similar headlines across publishers are clustered using token similarity, a 36-hour window, numeric-conflict checks and opposite-direction checks (e.g. "gold rises" is not merged with "gold falls"). Opinion pieces never corroborate news reports.
4. **"3 sources" means three publishers matched to one event** — not three articles from one desk. When a story is single-source, the provenance sheet says so. Coverage timelines show only the other matched publishers and link out.
5. **Breaking is strict and time-boxed.** "Breaking" is limited to straight-reporting or live hard-news clusters from the last few hours with at least two independent publishers. Analysis, explainers, reviews and question-led headlines do not qualify. "Developing" is similarly reserved for recent hard-news clusters. The wire is rebuilt every run; nothing is pushed to your phone.
6. **Translation is disclosed.** Machine-translated items show a **Translated from Tamil** chip, and the provenance sheet shows the original headline. Items whose headline cannot be translated are dropped rather than published untranslated.
7. **Diversity is enforced in ranking.** Playlists cap how many stories one publisher can hold at the top and back-fill with higher limits later. For You uses per-section quotas.
8. **Freshness is visible.** The ticker label becomes **STALE** when a snapshot is more than 90 minutes old and **SAVED** when the app is offline. The About sheet shows feed health and stats for the snapshot.

## Sources

The registry lives in [`scripts/sources.ts`](scripts/sources.ts) — **24 publishers, 145 feeds** at the time of writing.

| Class | Publishers |
| --- | --- |
| National | The Hindu (incl. Coimbatore, Chennai, Madurai, Tiruchirapalli, Mangaluru, Kozhikode, Vijayawada, Puducherry, Mumbai, Delhi, Hyderabad, Kolkata, Kochi, Thiruvananthapuram and Visakhapatnam bureaus; state desks; sport, cinema, tech, opinion), The Indian Express (incl. Chennai, Bengaluru and Chandigarh city desks), The Times of India (incl. 31 city feeds), Hindustan Times (incl. Chandigarh, Gurugram, Noida, Patna, Ranchi, Bhopal and Dehradun city feeds), News18, NDTV, The Federal |
| Regional | The South First, DT Next (Daily Thanthi Group), Deccan Herald, ABP Tamil (Coimbatore, Chennai, Madurai, Salem, Trichy, Vellore, Tirunelveli, Thanjavur, Kanchipuram, Chengalpattu, Tamil Nadu, India, World, Cinema), Samayam Tamil (Coimbatore), News18 Tamil (Coimbatore, Nilgiris, Tamil Nadu, Cinema), Vikatan (Kollywood), Oneindia Tamil (Cinema) |
| Local | Covai Mail (Coimbatore) |
| Public broadcasters | BBC News, NPR, Al Jazeera |
| Specialist | Mint, Business Standard, The Economic Times, Sportstar, ESPNcricinfo |

Every publisher's ownership and a short description appear inside the app under **About → Publishers**. The compiler does not claim this list is exhaustive or perfectly balanced; it is a starting editorial registry that is easy to inspect and change.

Publisher logos are the publishers' own favicons/logos, fetched from their sites or public favicon endpoints into `public/logos/` (see `scripts/fetch-source-logos.ts`). They remain the trademarks of their respective publishers and are shown only to identify where a story came from. If a logo fails to load, the card falls back to an initials tile.

Coimbatore local coverage combines The Hindu, The Times of India, ABP Tamil, Samayam Tamil, News18 Tamil and Covai Mail, plus city mentions in state and national reporting. Tamil feeds cover Coimbatore, Chennai, Madurai, Salem, Tiruchirappalli, Vellore, Tirunelveli, Thanjavur, Kanchipuram, Chengalpattu and Nilgiris (Ooty) locally, Tamil Nadu statewide, plus India, World and Cinema. Other new city desks use verified live feeds from The Hindu, Times of India, Hindustan Times, Indian Express and ABP Tamil; feeds that had stopped updating (several Indian Express and News18 Tamil district feeds) were left out rather than deployed as stale local news. Cities with sparse or mention-only local coverage still get state, national, world and topic stories in For You, plus mention-based Local coverage when their city is named in reporting.

## How it updates

The site is static and is rebuilt in GitHub Actions ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)):

1. every 15 minutes on a schedule, plus on every push to `main` and on manual dispatch;
2. typecheck and unit tests run;
3. `npm run ingest` fetches all feeds, drops stale/low-value items, translates non-English copy, clusters coverage and writes `public/data/news.json`;
4. the PWA is built and deployed to GitHub Pages.

The PWA keeps the app shell in the Workbox precache. `data/news.json` is **NetworkFirst** at runtime, so opening the app picks up the newest snapshot even if the shell is a version behind; the last good snapshot stays available offline. Publisher images use a bounded CacheFirst image cache.

**Good to know:**

- GitHub's cron scheduler is best-effort; builds can be delayed at busy times. The app labels stale snapshots honestly.
- If ingestion fails entirely (for example, a network outage), the workflow continues and deploys the last committed snapshot instead of an empty deck.
- Public-repo scheduled workflows can be paused by GitHub after a long period of repository inactivity. If the snapshot stops updating, open **Actions → Compile & deploy → Run workflow** (or push a commit).
- **Reload app** in the About sheet fetches the newest published snapshot and app version.

## Performance notes

- **Publisher image caps.** Card images are requested from publisher CDNs in card-sized, compressed renditions wherever the publisher's URL scheme allows it (`upgradeImageUrl` in [`scripts/lib/rss.ts`](scripts/lib/rss.ts)): NPR Brightspot at 1200px WebP, Hindustan Times and Mint at 960×540, Indian Express at 1000px, Times of India / Economic Times at 800×450 thumbnails, Business Standard at 826×465, Quintype/Gumlet CDNs at 800px, BBC at 800px, and heavy Hindu PNG screenshots at 480px. No image is dropped; publishers without a resizing rule keep their original feed URL, and each rule has unit tests.
- **Images off the critical path.** The deck's hero image is not rendered while the onboarding overlay covers it, and the next-story underlay image is requested only after the reader starts a drag or navigates. Both are requested as soon as they are actually visible.
- **Earlier data + fonts.** An inline bootstrap in `index.html` starts the snapshot fetch in parallel with the JS bundle (and seeds the service-worker `news-data` cache on the first visit, avoiding a duplicate fetch). The four Latin variable fonts are preloaded from `public/fonts/` with inline `@font-face` rules, which removes the onboarding font-swap layout shift. Sheets are lazy-loaded, and the live-wire pulse animates transform/opacity instead of `box-shadow`.
- **Remaining limits.** GitHub Pages hard-codes a 10-minute cache lifetime for static assets, which cannot be changed from the repo; the service worker precache covers repeat visits. A handful of publisher images outside the resize rules (for example ESPNcricinfo photos and some Covai Mail uploads) still use their original files.

## iOS Home Screen notes

Three iOS-specific measures keep the installed app full-screen and smooth:

- **No top blur.** The app deliberately omits `apple-mobile-web-app-status-bar-style` (in particular, not `black-translucent`). On iOS 26+, that tag triggers the system's frosted scroll-edge blur over the top of the page. Instead, the top bar is a full-width, opaque, sticky element at `top: 0` with no `backdrop-filter`; WebKit samples its colour for the status-bar strip and hides the blur. **iOS captures this status-bar mode when the icon is added.** If you installed an earlier version, delete its Home Screen icon and add it again after this update to pick up the blur fix.
- **Full-screen height on cold launch.** iOS standalone apps can start with a viewport one status-bar shorter than the screen, leaving an empty band under the bottom rail. An inline bootstrap flags iPhone/iPad Home Screen mode before paint; CSS sizes the root with `100vh` so WebKit re-measures to the full screen, then the app pins `--app-height` to the settled `innerHeight` (and keeps it in sync on resize). In standalone mode `html`, `body` and `#root` sit in normal flow rather than a fixed root. Safari tabs and desktop keep `100dvh` and the centred phone frame.
- **Reliable ticker.** The live wire is driven by a `requestAnimationFrame` pixel loop at a steady 38 px/s. It measures one headline set and the visible window, then renders as many identical copies as needed to cover the whole loop — including a one-headline wire — and re-measures on font load and resize without resetting its position. Touching/pressing pauses it; leaving or releasing eases it back up to speed. If Reduce Motion is enabled, it stops scrolling and advances one headline at a time instead of freezing.

Removing a Home Screen icon also removes that web app's local storage and cache on iOS; the onboarding primer will show again after you re-add it.

## Architecture

```
scripts/
  sources.ts            Editorial registry: publishers, 145 feeds, 50 cities, 36 states/UTs
  ingest.ts             Fetch → filter → translate → classify → cluster → rank → snapshot
  lib/rss.ts            RSS/Atom/RDF parser, HTML/entity cleanup, image/author filters and CDN resize rules
  lib/translate.ts      Batched translation with cache, fallbacks and per-item script detection
  lib/classify.ts       Conservative keyword topic rules (general desks only)
  lib/cluster.ts        Headline-token clustering with numeric/opposite-conflict guards
  lib/playlists.ts      Edition, topic, For You and Live wire playlists with diversity caps
  generate-icons.ts     Favicons / PWA icons rasterised from the shared in-app brand mark
  fetch-source-logos.ts Publisher logo fetcher / normaliser (npm run logos)
  smoke.mjs             Playwright-core browser smoke test (Chrome or Edge)
src/
  App.tsx               Snapshot loading, location, sheets, keyboard, background refresh
  brand-mark.ts         Shared brand-mark geometry (header logo + every favicon / PWA icon)
  channels.ts            Channel metadata and edition playlist resolution
  palettes.ts            High-alert fallback card and underlay palette set
  components/Deck.tsx   Pointer-gesture deck, underlay, transition ghost, keyboard + arrows
  components/StoryCard.tsx  Photo / typographic fallback card, chips, source link
  components/Sheets.tsx Location, channels, wire, story provenance, About & sources
  components/Onboarding.tsx  One-screen gesture primer
  lib/gesture.ts        Drag-axis lock, commit thresholds, flick rules, rubber-band and tilt helpers
  lib/ticker.ts         Marquee copy-count, loop wrapping and speed-easing helpers
  lib/news.ts           Relative time, geocode → edition resolution, formatting
  lib/storage.ts        Validated localStorage persistence (no coordinates)
  lib/viewport.ts       iOS Home Screen viewport bootstrap/correction
  styles.css            Design tokens, portrait app shell, cards, sheets, responsive rules
public/
  data/news.json        Latest compiled snapshot (network-first at runtime; committed fallback)
  favicon.ico, favicon.svg, favicon-16.png, favicon-32.png, apple-touch-icon.png
  fonts/                Preloaded Latin variable fonts (Newsreader, Space Grotesk, JetBrains Mono)
  icons/, logos/        PWA icons and publisher logos; robots.txt
design/
  icon-source.jpg       Original uploaded artwork (reference; icons use src/brand-mark.ts)
```

**Stack:** Vite 8, React 19, TypeScript, Motion (gesture/transition springs), vite-plugin-pwa/Workbox, fast-xml-parser, tsx, Vitest, Sharp. No runtime server or database.

### Ingestion details

- **Fetching:** 145 feeds with concurrency 10, 18 s timeout, one retry for transient errors, a 7 MB response cap and a browser-compatible user agent. Feeds that fail are recorded in `feedHealth` and reported in the About sheet.
- **Filtering:** each feed declares a max age and item cap. A shared junk-title filter removes daily price/holiday listicles, status-image posts, TV-show promo clips and headline round-ups before translation. Items whose headline is not clearly translatable are dropped. Future timestamps are clamped or skipped.
- **Translation:** Google's public `translate_a/t` endpoint is called in batches (POST, 12 strings or ~5.5k characters per batch), with a second endpoint as fallback and a SHA-1-keyed translation cache at `.cache/translations.json` (restored/saved via `actions/cache`). This endpoint is unofficial and can rate-limit; failure drops the affected non-English item. Only translation happens — no summary, rewrite or generation. Script detection runs per item, so an English feed carrying a Tamil story (Covai Mail occasionally does) is handled too.
- **Topics:** dedicated desks (Markets, Sport, Cinema, Sci & Tech) are tagged from their feeds and flagged as non-general so they do not flood State/India/World. General desks use deliberately narrow keyword rules with guards for known newsroom false positives ("MP" in press-release tags, "Boxing Day", "hacked to death", "Intel chief", "CPI(M)", "World Hindu Congress", etc.). Publisher tags are not trusted for topic inference.
- **Clustering:** titles are lightly stemmed and stop-worded; matches need 3+ shared tokens (or a short-title rule), sufficient Jaccard/containment, no conflicting numbers and no opposite-direction conflict. Opinion never clusters with reporting. A cluster's lead is chosen by source class, image/excerpt/bylines, then recency. `clusterSize` counts distinct publishers; `related` stores up to three other publishers. Ranking uses the lead's timestamp; updates are surfaced as `updatedAt`/Developing rather than making an old lead look new.
- **Playlists:** source-aware ranking with caps (2 → 4 → unlimited per publisher, plus city caps for Cities). For You uses quotas: local 7, state 5, India 6, World 4, top cities 2, plus one each from Politics, Markets, Sport, Cinema and Sci & Tech, with soft-desk stories penalised, then fills to 34 with overall score. The wire selects recent hard-news signals with one-per-source first pass, then two, then unlimited.
- **Safety:** the ingest refuses to overwrite the snapshot unless ≥10 feeds responded, ≥30 stories survived and the default Coimbatore edition has a usable deck (≥10 For You, ≥5 Local). Writes are atomic via a temp file.

## Local development

Requires **Node ≥ 22.12**.

```bash
npm install
npm run dev          # http://localhost:5173
npm run ingest       # fetch live feeds → public/data/news.json
npm run typecheck
npm test             # Vitest unit tests
npm run build        # typecheck + production PWA build → dist/
npm run preview      # serve the production build on :4173
```

To test the exact GitHub Pages base path locally:

```powershell
# PowerShell
$env:VITE_BASE_PATH='/NEWS_COMPILER/'; npm run build; npm run preview
# then open http://127.0.0.1:4173/NEWS_COMPILER/
```

```bash
# bash
VITE_BASE_PATH=/NEWS_COMPILER/ npm run build && npm run preview
```

`npm run ingest` needs outbound network access. The first translation run fetches new Tamil strings; later runs reuse `.cache/translations.json`. Do not commit `.cache/`. `npm run icons` regenerates every favicon/PWA icon from the shared in-app brand mark (`src/brand-mark.ts`), and `npm run logos` re-fetches the publisher marks into `public/logos/` (both outputs are committed, so deploys need no network for assets).

### Browser smoke test

`scripts/smoke.mjs` drives the production build with `playwright-core` using an installed Chrome or Edge (set `CHROME_PATH` if needed):

```bash
npm run build && npm run preview -- --port 4173
# in another terminal:
npm run smoke
```

It checks 106 behaviours: onboarding and deck geometry at 390×844, 430×932, 375×667, 360×640 and 320×568; publisher logo loading and the alert-palette tokens; the 50-city location picker; reading-position resume and the top-bar start-fresh refresh reset; one-screen overflow; 1:1 drag tracking, ~2.2° tilt, reduced commit thresholds, short quick flicks, a slightly diagonal swipe, tap safety, failed-swipe return, and all four swipe directions; short and long ticker loops, press-to-pause/resume, resizing, and a mocked single-headline wire; fallback cards; translated provenance (original Tamil headline preserved); the opaque sticky top bar and absence of the iOS top-blur status-bar tag; an emulated iOS Home Screen launch with the viewport-height correction; wire/channel/About/location sheets; GPS match and unsupported-city fallback; manual Mumbai edition switch; service-worker offline reload; the landscape portrait-only gate; and app console errors. For the GitHub Pages base, set `SMOKE_URL=http://127.0.0.1:4173/NEWS_COMPILER/` after building/previewing with `VITE_BASE_PATH=/NEWS_COMPILER/`. The smoke test is a local QA tool, not part of CI.

## Location & privacy

- Location permission is requested only after tapping **Use my location**.
- Coordinates go from the browser to BigDataCloud's public reverse-geocode endpoint to identify city/state/country. The app stores only `{ editionId, source, matched, detectedCity?, detectedState? }` in `localStorage`; coordinates are not persisted or sent anywhere else.
- If reverse geocoding fails, distance to the 50 supported cities is used as a fallback only when the geocoder could not name a city. When a named place has no dedicated edition but is within ~120 km of a supported city, that nearest edition is shown and explicitly labelled as a nearest-edition fallback in the Location sheet; farther places stay on Coimbatore with the same honest note.
- Preferences stored in `localStorage` under `news-compiler:v1`: edition, location source label, last section, last story id per channel, onboarding flag. **Clear site data** in Safari to reset.
- No analytics, cookies, fingerprinting, ads, third-party scripts or push notifications. Fonts are bundled. Images load directly from publisher CDNs.

## Editorial limits & fair use

- **Not affiliated with any publisher.** All headlines, excerpts, images and trademarks belong to their respective publishers. Images load from publisher CDNs and may fail or block hotlinking; cards then fall back to a designed typographic card.
- **Headlines and excerpts only.** No article bodies are stored, reproduced or scraped. Up to 240 characters of the publisher's own description are shown; full reporting is one tap away at the source. Some publishers' feeds omit excerpts or images, or are paywalled.
- **Machine translation is imperfect**, especially for headlines, idioms and proper nouns. The original headline is preserved in the provenance sheet; the source link is the authoritative text.
- **Clustering can miss or merge.** Thresholds are tuned for precision, but two differently worded reports of the same event will often remain separate, and unusual phrasing can occasionally pair unrelated headlines. The timeline is a reading aid, not a verification badge. No automated system can guarantee that a single feed item is accurate.
- **GitHub Actions scheduling is not real-time.** Updates are typically every 15–25 minutes when the scheduler is healthy; STALE appears after 90 minutes. No push notifications are sent by design.
- **Publisher feed availability and terms can change.** If a feed moves, remove or replace it in `scripts/sources.ts`. Before relying on a new source, check that its feed permits this use. To request removal of a source, open an issue in this repository.

## Adding a source

1. Add a `SourceInfo` entry to `SOURCES` in [`scripts/sources.ts`](scripts/sources.ts) (name, homepage, description, ownership, class, badge colour).
2. Add `FeedDef` entries: RSS/Atom URL, language (`en` or `ta`), geo (`cityGeo`, `stateGeo`, `NATIONAL`, `WORLD`), dedicated `topics`, `general: false` for soft-topic desks, `maxItems`, `maxAgeHours`, optional `kind: 'opinion'`.
3. Run `npm run ingest` and check the logged feed health, the About sheet stats and the generated snapshot before pushing.
4. Add new cities/states to `CITIES` / `STATES` and the matching old city feed URLs; the new edition and its Location picker entry are generated automatically.
5. Add the publisher's logo/favicon source to `scripts/fetch-source-logos.ts` and run `npm run logos` so cards show its original mark (otherwise they fall back to the initials tile using its badge colour).

## License

Code and original written content in this repository are MIT-licensed — see [`LICENSE`](LICENSE). That license does not cover publisher headlines, excerpts, images or trademarks, which remain the property of their respective publishers.
