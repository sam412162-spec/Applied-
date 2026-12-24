/** How far (in points) the list must move before the tab bar changes. Small jitters are ignored. */
export const SCROLL_STEP = 6;
/** Near the top of a screen the tab bar always shows in full. */
export const TOP_ZONE = 24;

/**
 * Whether the floating tab bar should be minimized after a scroll from
 * `lastY` to `y`: scrolling down shrinks it, scrolling up or reaching the
 * top brings it back, small moves keep it as it is.
 */
export function nextMinimized(minimized: boolean, lastY: number, y: number): boolean {
  if (y <= TOP_ZONE) return false;
  const delta = y - lastY;
  if (delta > SCROLL_STEP) return true;
  if (delta < -SCROLL_STEP) return false;
  return minimized;
}
