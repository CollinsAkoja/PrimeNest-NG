import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, DoorOpen, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./Dialog";
import { PhotoFrame, doorBox } from "./PhotoFrame";
import { SLOT_LABEL } from "../helpers/useWalkthrough";
import type { Tour, TourDoor } from "../helpers/useTour";
import styles from "./DoorTourViewer.module.css";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; tour: Tour; title: string };

const OPEN_MS = 850;
const reduced = () => typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

export const DoorTourViewer = ({ open, onOpenChange, tour, title }: Props) => {
  const byId = useMemo(() => new Map(tour.photos.map((p) => [p.id, p] as const)), [tour.photos]);
  const startId = useMemo(
    () => (tour.photos.find((p) => tour.doors.some((d) => d.from === p.id)) ?? tour.photos[0])?.id ?? null,
    [tour],
  );
  const [currentId, setCurrentId] = useState<string | null>(startId);
  const [history, setHistory] = useState<string[]>([]);
  const [opening, setOpening] = useState<TourDoor | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      if (timer.current) window.clearTimeout(timer.current);
      setCurrentId(startId);
      setHistory([]);
      setOpening(null);
    }
  }, [open, startId]);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const current = (currentId ? byId.get(currentId) : undefined) ?? (startId ? byId.get(startId) : undefined);
  const doors = useMemo(() => tour.doors.filter((d) => d.from === current?.id), [tour.doors, current?.id]);
  const rooms = useMemo(() => tour.photos.filter((p) => tour.doors.some((d) => d.from === p.id || d.to === p.id)), [tour]);

  // Warm up the pictures behind the doors so the walk-through feels instant.
  useEffect(() => {
    if (!open) return;
    for (const d of doors) {
      const target = byId.get(d.to);
      if (target) new Image().src = target.url;
    }
  }, [open, doors, byId]);

  const go = (id: string, push: boolean) => {
    if (push && current) setHistory((h) => [...h, current.id]);
    setCurrentId(id);
    setOpening(null);
  };

  const walkThrough = (d: TourDoor) => {
    if (opening) return;
    if (reduced()) return go(d.to, true);
    setOpening(d);
    timer.current = window.setTimeout(() => go(d.to, true), OPEN_MS);
  };

  const back = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setCurrentId(prev);
    setOpening(null);
  };

  const restart = () => {
    setHistory([]);
    setCurrentId(startId);
    setOpening(null);
  };

  if (!current) return null;
  const label = SLOT_LABEL[current.slot] ?? "Photo";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.content}>
        <DialogHeader>
          <DialogTitle className={styles.title}>Door tour</DialogTitle>
          <DialogDescription>{title}. Click a highlighted door to walk into the next room. Use Back to return.</DialogDescription>
        </DialogHeader>

        <div className={styles.stage}>
          <div key={current.id} className={styles.arrive}>
            <PhotoFrame src={current.url} alt={`${label} photo`} zoom={opening ? { x: opening.x, y: opening.y } : null}>
              {doors.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`${styles.door} ${opening?.id === d.id ? styles.doorOpening : ""}`}
                  style={doorBox(d)}
                  onClick={() => walkThrough(d)}
                  disabled={Boolean(opening)}
                  aria-label={`Open door${d.label ? `: ${d.label}` : ""}`}
                >
                  <span className={styles.leaf} />
                  <DoorOpen size={18} className={styles.icon} aria-hidden />
                  {d.label && <span className={styles.tip}>{d.label}</span>}
                </button>
              ))}
            </PhotoFrame>
          </div>
          <span className={styles.badge}>{label}</span>
        </div>

        <p className={styles.hint}>
          {doors.length > 0 ? "Click a highlighted door to go through it." : "There is no door on this photo. Use Back, or pick another room below."}
        </p>

        <div className={styles.controls}>
          <button type="button" className={styles.chip} onClick={back} disabled={history.length === 0}>
            <ArrowLeft size={15} /> Back
          </button>
          <button type="button" className={styles.chip} onClick={restart}>
            <RotateCcw size={15} /> Start again
          </button>
        </div>

        <div className={styles.strip}>
          {rooms.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`${styles.thumb} ${p.id === current.id ? styles.thumbOn : ""}`}
              onClick={() => p.id !== current.id && go(p.id, true)}
              aria-label={`Go to ${SLOT_LABEL[p.slot] ?? "photo"}`}
            >
              <img src={p.url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};
