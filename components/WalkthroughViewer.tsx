import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./Dialog";
import type { WalkStep } from "../helpers/useWalkthrough";
import styles from "./WalkthroughViewer.module.css";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; steps: WalkStep[]; title: string };

export const WalkthroughViewer = ({ open, onOpenChange, steps, title }: Props) => {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = steps.length;

  useEffect(() => {
    if (!open) {
      setPlaying(false);
      setIndex(0);
    }
  }, [open]);

  const go = (delta: number) => setIndex((i) => (count === 0 ? 0 : (i + delta + count) % count));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, count]);

  useEffect(() => {
    if (!open || !playing || count < 2) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), 3500);
    return () => window.clearInterval(t);
  }, [open, playing, count]);

  // Warm the next photo so stepping feels instant.
  useEffect(() => {
    if (!open || count < 2) return;
    const img = new Image();
    img.src = steps[(index + 1) % count].url;
  }, [open, index, count, steps]);

  const sections = useMemo(() => {
    const out: { label: string; first: number; total: number }[] = [];
    steps.forEach((s, i) => {
      const last = out[out.length - 1];
      if (last && last.label === s.label) last.total += 1;
      else out.push({ label: s.label, first: i, total: 1 });
    });
    return out;
  }, [steps]);

  if (count === 0) return null;
  const current = steps[Math.min(index, count - 1)];
  const section = sections.find((s) => index >= s.first && index < s.first + s.total);
  const within = section ? index - section.first + 1 : 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.content}>
        <DialogHeader>
          <DialogTitle className={styles.title}>Virtual walkthrough</DialogTitle>
          <DialogDescription>{title}. Use the arrows, swipe, or press the arrow keys to move through the property.</DialogDescription>
        </DialogHeader>

        <div
          className={styles.stage}
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          }}
        >
          <img key={current.url} src={current.url} alt={`${current.label}, photo ${within} of ${section?.total ?? 1}`} className={styles.photo} />
          <span className={styles.badge}>{current.label} · {within} of {section?.total ?? 1}</span>
          <button type="button" className={`${styles.nav} ${styles.prev}`} onClick={() => go(-1)} aria-label="Previous photo"><ChevronLeft size={22} /></button>
          <button type="button" className={`${styles.nav} ${styles.next}`} onClick={() => go(1)} aria-label="Next photo"><ChevronRight size={22} /></button>
        </div>

        <div className={styles.controls}>
          <div className={styles.chips} role="tablist" aria-label="Sections">
            {sections.map((s) => (
              <button
                key={`${s.label}-${s.first}`}
                type="button"
                role="tab"
                aria-selected={index >= s.first && index < s.first + s.total}
                className={`${styles.chip} ${index >= s.first && index < s.first + s.total ? styles.chipOn : ""}`}
                onClick={() => setIndex(s.first)}
              >
                {s.label} ({s.total})
              </button>
            ))}
          </div>
          {count > 1 && (
            <button type="button" className={styles.play} onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? "Pause tour" : "Play tour"}
            </button>
          )}
        </div>

        <div className={styles.strip}>
          {steps.map((s, i) => (
            <button key={s.url} type="button" className={`${styles.thumb} ${i === index ? styles.thumbOn : ""}`} onClick={() => setIndex(i)} aria-label={`Go to ${s.label}, photo ${i + 1}`}>
              <img src={s.url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};

