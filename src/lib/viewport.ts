export interface StandaloneEnvironment {
  userAgent: string;
  standalone?: boolean;
  displayModeStandalone?: boolean;
  maxTouchPoints?: number;
  platform?: string;
}

/** True when the page is an iOS Home Screen web app (including iPadOS desktop UA). */
export function isIosStandalone(env: StandaloneEnvironment): boolean {
  const ios =
    /iPad|iPhone|iPod/.test(env.userAgent) ||
    (env.platform === 'MacIntel' && (env.maxTouchPoints ?? 0) > 1);
  return ios && (env.standalone === true || env.displayModeStandalone === true);
}

/**
 * iOS Home Screen apps can cold-start with a layout viewport that is one
 * status-bar shorter than the physical screen, leaving a dead band at the
 * bottom. A root sized in `100vh` overflows that short viewport, and WebKit
 * re-measures the app to the full screen within about a second.
 *
 * The initial 100vh is set by index.html + CSS. Once the viewport has settled
 * (or grown), we pin `--app-height` to the measured inner height so the layout
 * fits exactly — including on iOS builds where the system band cannot be
 * painted by any page element. A resize after launch/picture-in-picture/etc.
 * reschedules the same sync.
 */
export function installIosStandaloneHeight(doc: Document = document, win: Window = window): () => void {
  const root = doc.documentElement;
  if (!root.classList.contains('ios-standalone')) return () => {};

  let updateTimer: number | undefined;
  let initialTimer: number | undefined;
  let listening = false;

  const apply = () => {
    const height = Math.round(win.innerHeight || root.clientHeight || 0);
    if (height > 0) root.style.setProperty('--app-height', `${height}px`);
  };
  const schedule = () => {
    if (updateTimer !== undefined) win.clearTimeout(updateTimer);
    updateTimer = win.setTimeout(apply, 120);
  };
  const onVisibility = () => {
    if (doc.visibilityState === 'visible') schedule();
  };
  const onOrientation = () => schedule();

  const startListening = () => {
    listening = true;
    apply();
    win.addEventListener('resize', schedule);
    win.addEventListener('orientationchange', onOrientation);
    win.visualViewport?.addEventListener('resize', schedule);
    doc.addEventListener('visibilitychange', onVisibility);
  };

  // Keep the overflowing 100vh root in place long enough for WebKit's own
  // re-measure to run before pinning to the measured pixel height.
  initialTimer = win.setTimeout(startListening, 1000);

  return () => {
    if (initialTimer !== undefined) win.clearTimeout(initialTimer);
    if (updateTimer !== undefined) win.clearTimeout(updateTimer);
    if (!listening) return;
    win.removeEventListener('resize', schedule);
    win.removeEventListener('orientationchange', onOrientation);
    win.visualViewport?.removeEventListener('resize', schedule);
    doc.removeEventListener('visibilitychange', onVisibility);
  };
}
