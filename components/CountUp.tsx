import { useEffect, useRef, useState } from "react";
import styles from "./CountUp.module.css";

/**
 * Animated number. Counts up to its value when scrolled into view and counts
 * back down to zero when it leaves the screen, so it replays on every pass.
 * Pass the display text ("4,200+", "₦12M", "36"); prefix and suffix are kept.
 */
export const CountUp = ({
  text,
  upDuration = 1600,
  downDuration = 700,
}: {
  text: string;
  upDuration?: number;
  downDuration?: number;
}) => {
  const match = text.match(/^([^\d]*)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  const prefix = match ? match[1] : "";
  const raw = match ? match[2] : "";
  const suffix = match ? match[3] : "";
  const target = match ? parseFloat(raw.replace(/,/g, "")) : 0;
  const useCommas = raw.includes(",");
  const decimals = raw.includes(".") ? raw.split(".")[1].length : 0;

  const ref = useRef<HTMLSpanElement>(null);
  const current = useRef(0);
  const frame = useRef<number | null>(null);
  const [value, setValue] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !match) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  useEffect(() => {
    if (!match) return;
    const goal = visible ? target : 0;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (frame.current !== null) cancelAnimationFrame(frame.current);

    if (reduceMotion) {
      current.current = goal;
      setValue(goal);
      return;
    }

    const from = current.current;
    const duration = visible ? upDuration : downDuration;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (goal - from) * eased;
      current.current = next;
      setValue(next);
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);

    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, target]);

  if (!match) return <span>{text}</span>;

  const shown = useCommas
    ? value.toLocaleString("en-NG", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : value.toFixed(decimals);

  return (
    <span ref={ref} className={styles.num} aria-label={text}>
      {prefix}
      {shown}
      {suffix}
    </span>
  );
};

