import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Inertia scrolling: the page glides toward where the wheel or trackpad points instead of jumping.
 * It stays off for people who ask their device for reduced motion, and it steps aside inside
 * dialogs, side menus and maps so those keep their own native scrolling.
 */
export const SmoothScroll = () => {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 1,
      smoothWheel: true,
      anchors: true,
      prevent: (node) => Boolean(node.closest('[role="dialog"], [role="listbox"], [role="menu"], .leaflet-container, [data-lenis-prevent]')),
    });

    let frame = 0;
    const tick = (time: number) => {
      lenis.raf(time);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    // Dialogs and menus lock the page behind them. Pause the glide while that lock is on.
    const syncLock = () => {
      const locked = document.body.hasAttribute("data-scroll-locked") || getComputedStyle(document.body).overflow === "hidden";
      if (locked) lenis.stop();
      else lenis.start();
    };
    const observer = new MutationObserver(syncLock);
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked", "style", "class"] });

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, []);

  return null;
};

