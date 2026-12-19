import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "./Dialog";
import styles from "./ImageGallery.module.css";

type Props = { images: string[]; title: string; className?: string };

export const ImageGallery = ({ images, title, className }: Props) => {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const total = images.length;

  const step = useCallback((dir: 1 | -1) => setIndex((i) => (i + dir + total) % total), [total]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step]);

  if (total === 0) {
    return <div className={`${styles.empty} ${className ?? ""}`}>No photos yet</div>;
  }

  return (
    <div className={`${styles.gallery} ${className ?? ""}`}>
      <div className={styles.stage}>
        <img src={images[index]} alt={`${title} photo ${index + 1} of ${total}`} className={styles.main} />
        <button type="button" className={styles.expand} onClick={() => setOpen(true)} aria-label="View photo full screen">
          <Expand size={18} />
        </button>
        {total > 1 && (
          <>
            <button type="button" className={`${styles.arrow} ${styles.left}`} onClick={() => step(-1)} aria-label="Previous photo">
              <ChevronLeft size={22} />
            </button>
            <button type="button" className={`${styles.arrow} ${styles.right}`} onClick={() => step(1)} aria-label="Next photo">
              <ChevronRight size={22} />
            </button>
            <span className={styles.counter}>
              {index + 1} / {total}
            </span>
          </>
        )}
      </div>

      {total > 1 && (
        <div className={styles.thumbs}>
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              className={`${styles.thumb} ${i === index ? styles.thumbActive : ""}`}
              onClick={() => setIndex(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index}
            >
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={styles.lightbox}>
          <DialogTitle className={styles.srOnly}>{title} photos</DialogTitle>
          <img src={images[index]} alt={`${title} photo ${index + 1}`} className={styles.lightboxImage} />
          {total > 1 && (
            <>
              <button type="button" className={`${styles.arrow} ${styles.left}`} onClick={() => step(-1)} aria-label="Previous photo">
                <ChevronLeft size={22} />
              </button>
              <button type="button" className={`${styles.arrow} ${styles.right}`} onClick={() => step(1)} aria-label="Next photo">
                <ChevronRight size={22} />
              </button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

