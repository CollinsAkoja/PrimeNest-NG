import { useState } from "react";
import { Camera, CheckCircle2, ImagePlus, MapPin, Trash2 } from "lucide-react";
import { useAuth } from "../helpers/useAuth";
import { storageUpload } from "../helpers/storageUpload";
import { preparePhoto } from "../helpers/preparePhoto";
import { MAX_PHOTOS, slotPlan, type PhotoItem, type PhotoSlot } from "../helpers/photoSlots";
import styles from "./PhotoGuide.module.css";

type Props = {
  category: string;
  photos: PhotoItem[];
  setPhotos: React.Dispatch<React.SetStateAction<PhotoItem[]>>;
  setUploading: (busy: boolean) => void;
};

type Position = { lat: number; lng: number; acc: number } | null;

const currentPosition = (): Promise<Position> =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    );
  });

export const PhotoGuide = ({ category, photos, setPhotos, setUploading }: Props) => {
  const { user, getToken } = useAuth();
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [noLocation, setNoLocation] = useState(false);

  const add = async (slot: PhotoSlot, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const token = await getToken();
    if (!token || !user) return setErrors((e) => ({ ...e, [slot.id]: ["Please sign in again."] }));
    const inSlot = photos.filter((p) => p.slot === slot.id).length;
    const room = Math.min(slot.max - inSlot, MAX_PHOTOS - photos.length);
    if (room <= 0) return setErrors((e) => ({ ...e, [slot.id]: [`You can add up to ${slot.max} photos here (${MAX_PHOTOS} in total).`] }));

    setBusySlot(slot.id);
    setUploading(true);
    setErrors((e) => ({ ...e, [slot.id]: [] }));
    const pos = await currentPosition();
    setNoLocation(pos === null);

    const added: PhotoItem[] = [];
    const problems: string[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      try {
        const prep = await preparePhoto(file);
        const up = await storageUpload("image", prep.file, user.id, token);
        if (!up.publicUrl) throw new Error("Upload failed. Please try again.");
        added.push({
          url: up.publicUrl,
          slot: slot.id,
          exifLat: prep.exifLat,
          exifLng: prep.exifLng,
          takenAt: prep.takenAt,
          metaFlags: prep.metaFlags,
          metaSoftware: prep.metaSoftware,
          devLat: pos?.lat ?? null,
          devLng: pos?.lng ?? null,
          devAcc: pos?.acc ?? null,
          print: prep.print,
        });
      } catch (err) {
        problems.push(err instanceof Error ? err.message : "Upload failed. Please try again.");
      }
    }
    if (files.length > room) problems.push(`Only ${room} more photo${room === 1 ? "" : "s"} fit here, so the rest were skipped.`);
    setPhotos((prev) => [...prev, ...added]);
    setErrors((e) => ({ ...e, [slot.id]: problems }));
    setBusySlot(null);
    setUploading(false);
  };

  return (
    <div className={styles.wrap}>
      <p className={styles.note}>
        Follow the guide below. When your browser asks, allow location so we can confirm the photos were taken at the property. Photos are shrunk to a sensible size before they upload.
      </p>
      {noLocation && <p className={styles.warn}>Your location wasn't shared, so these photos will show as unconfirmed to our reviewers. You can still submit.</p>}
      {slotPlan(category).map((slot) => {
        const mine = photos.filter((p) => p.slot === slot.id);
        const busy = busySlot === slot.id;
        return (
          <section key={slot.id} className={styles.slot}>
            <header>
              <h3>
                {mine.length > 0 && slot.required ? <CheckCircle2 size={16} className={styles.ok} /> : null} {slot.label}
                <span className={styles.tag}>{slot.required ? "Required" : "Optional"}</span>
              </h3>
              <p>{slot.help}</p>
            </header>
            <div className={styles.thumbs}>
              {mine.map((p) => (
                <div key={p.url} className={styles.thumb}>
                  <img src={p.url} alt={`${slot.label} photo`} />
                  {(p.devLat != null || p.exifLat != null) && <span className={styles.gps} title="Location recorded"><MapPin size={12} /></span>}
                  <button type="button" aria-label="Remove photo" onClick={() => setPhotos((l) => l.filter((x) => x.url !== p.url))}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
            {mine.length < slot.max && (
              <div className={styles.buttons}>
                <label className={styles.add} aria-disabled={busy}>
                  <Camera size={16} /> {busy ? "Uploading..." : "Take photo"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden disabled={busySlot !== null} onChange={(ev) => { void add(slot, ev.target.files); ev.target.value = ""; }} />
                </label>
                <label className={styles.add} aria-disabled={busy}>
                  <ImagePlus size={16} /> Choose photos
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={busySlot !== null} onChange={(ev) => { void add(slot, ev.target.files); ev.target.value = ""; }} />
                </label>
              </div>
            )}
            {(errors[slot.id] ?? []).map((m) => <p key={m} className={styles.error} role="alert">{m}</p>)}
          </section>
        );
      })}
    </div>
  );
};

