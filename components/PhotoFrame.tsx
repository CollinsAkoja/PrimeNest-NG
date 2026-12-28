import { useRef, useState } from "react";
import styles from "./PhotoFrame.module.css";

/** Where a door sits inside the photo. Positions are percentages of the photo, kept inside its edges. */
export const doorBox = (d: { x: number; y: number; w: number; h: number }) => ({
  left: `${Math.max(0, Math.min(100 - d.w, d.x - d.w / 2))}%`,
  top: `${Math.max(0, Math.min(100 - d.h, d.y - d.h / 2))}%`,
  width: `${d.w}%`,
  height: `${d.h}%`,
});

type Props = {
  src: string;
  alt: string;
  children?: React.ReactNode;
  /** When given, a click on the photo reports where, as percentages (0 to 100) of the photo. */
  onPick?: (x: number, y: number) => void;
  /** Zoom towards this point (percentages), used while a door opens. */
  zoom?: { x: number; y: number } | null;
};

/** A photo shown at its own shape, so anything placed on top of it by percentage lines up exactly. */
export const PhotoFrame = ({ src, alt, children, onPick, zoom }: Props) => {
  const [ratio, setRatio] = useState(1.6);
  const box = useRef<HTMLDivElement>(null);

  const click = (e: React.MouseEvent) => {
    if (!onPick || !box.current) return;
    if ((e.target as HTMLElement).closest("[data-door]")) return;
    const r = box.current.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const x = Math.min(100, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * 10000) / 100));
    const y = Math.min(100, Math.max(0, Math.round(((e.clientY - r.top) / r.height) * 10000) / 100));
    onPick(x, y);
  };

  return (
    <div
      ref={box}
      className={`${styles.frame} ${onPick ? styles.pick : ""} ${zoom ? styles.zoom : ""}`}
      style={{ ["--ratio" as string]: ratio, transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : undefined } as React.CSSProperties}
      onClick={click}
    >
      <img
        src={src}
        alt={alt}
        className={styles.img}
        draggable={false}
        onLoad={(e) => {
          const i = e.currentTarget;
          if (i.naturalWidth > 0 && i.naturalHeight > 0) setRatio(i.naturalWidth / i.naturalHeight);
        }}
      />
      {children}
    </div>
  );
};
