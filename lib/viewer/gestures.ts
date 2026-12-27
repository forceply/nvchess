export function createStepwiseScroll(
  inner: (e: WheelEvent, scroll: boolean) => void
): (e: WheelEvent) => void {
  let scrollTotal = 0;
  return (e: WheelEvent) => {
    scrollTotal += e.deltaY * (e.deltaMode ? 40 : 1);
    if (Math.abs(scrollTotal) >= 4) {
      inner(e, true);
      scrollTotal = 0;
    } else {
      inner(e, false);
    }
  };
}

export function startEventRepeater(
  action: () => void,
  eventType: string
): () => void {
  let delay = 350;
  let timeout: ReturnType<typeof setTimeout> | null = null;
  let active = true;

  const repeat = () => {
    if (!active) return;
    action();
    delay = Math.max(100, delay - delay / 15);
    timeout = setTimeout(repeat, delay);
  };

  timeout = setTimeout(repeat, 500);
  action();

  const stop = () => {
    active = false;
    if (timeout !== null) {
      clearTimeout(timeout);
      timeout = null;
    }
  };

  const endEvent = eventType === "touchstart" ? "touchend" : "mouseup";
  if (typeof document !== "undefined") {
    document.addEventListener(endEvent, stop, { once: true });
    if (eventType === "touchstart") {
      document.addEventListener("touchcancel", stop, { once: true });
    }
  }

  return stop;
}

export function shouldSuppressViewerKeyNav(e: KeyboardEvent): boolean {
  const active =
    typeof document !== "undefined" ? document.activeElement : null;
  const tagName = active?.tagName?.toUpperCase();
  return (
    e.altKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.metaKey ||
    tagName === "INPUT" ||
    tagName === "TEXTAREA"
  );
}
