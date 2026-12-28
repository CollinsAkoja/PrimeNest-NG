import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { Button } from "./Button";
import { Input } from "./Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { PhotoFrame, doorBox } from "./PhotoFrame";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { supabaseRest } from "../helpers/supabaseRest";
import { useTour } from "../helpers/useTour";
import { SLOT_LABEL } from "../helpers/useWalkthrough";
import styles from "./DoorEditor.module.css";

const SIZES = { s: [8, 16], m: [12, 26], l: [18, 36] } as const;
const SIZE_LABEL = { s: "Small", m: "Medium", l: "Large" } as const;

const friendly = (err: unknown) => {
  const m = err instanceof Error ? err.message : "";
  if (/TOUR_PHOTO_MISMATCH|TOUR_TOO_MANY_DOORS/.test(m)) return m.replace(/^[A-Z_]+:\s*/, "");
  if (/row-level security|permission denied/i.test(m)) return "You can't change this listing's tour.";
  return m || "That didn't work. Please try again.";
};

/** Lets the lister mark doors on the listing's saved photos and say which photo each door leads to. */
export const DoorEditor = ({ propertyId }: { propertyId: string }) => {
  const { getToken } = useAuth();
  const qc = useQueryClient();
  const tour = useTour(propertyId);
  const photos = useMemo(() => tour.data?.photos ?? [], [tour.data]);
  const doors = useMemo(() => tour.data?.doors ?? [], [tour.data]);

  const [fromId, setFromId] = useState<string | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [size, setSize] = useState<keyof typeof SIZES>("m");
  const [target, setTarget] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  const from = photos.find((p) => p.id === fromId) ?? photos[0] ?? null;
  const here = doors.filter((d) => d.from === from?.id);

  // "Front 1", "Front 2", "Inside 1"... so each photo has a name the lister can recognise.
  const names = useMemo(() => {
    const count: Record<string, number> = {};
    const out = new Map<string, string>();
    for (const p of photos) {
      count[p.slot] = (count[p.slot] ?? 0) + 1;
      out.set(p.id, `${SLOT_LABEL[p.slot] ?? "Photo"} ${count[p.slot]}`);
    }
    return out;
  }, [photos]);

  const refresh = () => qc.invalidateQueries({ queryKey: ["tour", propertyId] });

  const add = async () => {
    if (!from || !pos) return toast.error("Click on the photo where the door is.");
    if (!target) return toast.error("Choose the photo the door leads to.");
    setBusy(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      const [w, h] = SIZES[size];
      await supabaseRest("/rest/v1/tour_doors", {
        method: "POST", token, prefer: "return=minimal",
        body: { property_id: propertyId, from_photo: from.id, to_photo: target, x: pos.x, y: pos.y, w, h, label: label.trim() || null },
      });
      await refresh();
      setPos(null);
      setLabel("");
      toast.success("Door added.");
    } catch (err) {
      toast.error(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setBusy(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      await supabaseRest(`/rest/v1/tour_doors?id=eq.${id}`, { method: "DELETE", token, prefer: "return=minimal" });
      await refresh();
    } catch (err) {
      toast.error(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  if (tour.isLoading) return <p className={styles.note}>Loading your photos...</p>;
  if (photos.length < 2) {
    return (
      <p className={styles.note}>
        A door tour needs at least two saved photos. Add photos with the guide above, save the listing, then come back here to mark doors.
      </p>
    );
  }

  const [w, h] = SIZES[size];
  return (
    <div className={styles.wrap}>
      <p className={styles.note}>
        Optional. Pick a photo, click on a door in it, choose the photo that door leads to, then add it. Visitors can click the door on the listing page to walk into the next room. Photos you add in this edit appear here after you save the listing.
      </p>

      <div className={styles.thumbs} role="group" aria-label="Choose a photo">
        {photos.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={from?.id === p.id}
            className={`${styles.thumb} ${from?.id === p.id ? styles.thumbOn : ""}`}
            onClick={() => { setFromId(p.id); setPos(null); setTarget(""); }}
            title={names.get(p.id)}
          >
            <img src={p.url} alt={names.get(p.id) ?? "Photo"} loading="lazy" />
            <span>{names.get(p.id)}</span>
          </button>
        ))}
      </div>

      {from && (
        <div className={styles.stage}>
          <PhotoFrame src={from.url} alt={names.get(from.id) ?? "Photo"} onPick={(x, y) => setPos({ x, y })}>
            {here.map((d) => (
              <div key={d.id} data-door className={styles.doorBox} style={doorBox(d)}>
                <span className={styles.doorLabel}>{d.label ?? names.get(d.to)}</span>
              </div>
            ))}
            {pos && <div className={styles.draft} style={doorBox({ x: pos.x, y: pos.y, w, h })} />}
          </PhotoFrame>
        </div>
      )}

      {from && (
        <div className={styles.form}>
          <p className={styles.note}>
            {pos ? `Door placed at ${pos.x.toFixed(0)}% across and ${pos.y.toFixed(0)}% down. Click again to move it.` : "Click on the photo where the door is."}
          </p>
          <div className={styles.row}>
            <label className={styles.field}>
              <span>Across (%)</span>
              <Input type="number" min={0} max={100} step={1} value={pos?.x ?? ""} onChange={(ev) => setPos({ x: Math.min(100, Math.max(0, Number(ev.target.value))), y: pos?.y ?? 50 })} />
            </label>
            <label className={styles.field}>
              <span>Down (%)</span>
              <Input type="number" min={0} max={100} step={1} value={pos?.y ?? ""} onChange={(ev) => setPos({ x: pos?.x ?? 50, y: Math.min(100, Math.max(0, Number(ev.target.value))) })} />
            </label>
          </div>
          <div className={styles.row}>
            <div className={styles.field}>
              <span>The door leads to</span>
              <Select value={target} onValueChange={setTarget}>
                <SelectTrigger><SelectValue placeholder="Choose a photo" /></SelectTrigger>
                <SelectContent>
                  {photos.filter((p) => p.id !== from.id).map((p) => <SelectItem key={p.id} value={p.id}>{names.get(p.id)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <label className={styles.field}>
              <span>Name (optional)</span>
              <Input
                value={label}
                maxLength={40}
                placeholder="Living room"
                onChange={(ev) => setLabel(ev.target.value)}
                onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); void add(); } }}
              />
            </label>
          </div>
          <div className={styles.sizes} role="group" aria-label="Door size">
            {(Object.keys(SIZES) as (keyof typeof SIZES)[]).map((k) => (
              <button key={k} type="button" aria-pressed={size === k} className={`${styles.size} ${size === k ? styles.sizeOn : ""}`} onClick={() => setSize(k)}>
                {SIZE_LABEL[k]}
              </button>
            ))}
            <Button type="button" onClick={() => void add()} disabled={busy || !pos || !target}>Add door</Button>
          </div>

          {here.length > 0 && (
            <ul className={styles.list}>
              {here.map((d) => (
                <li key={d.id}>
                  <span>{d.label ? `${d.label} → ` : "Door → "}{names.get(d.to) ?? "photo"}</span>
                  <button type="button" aria-label="Remove door" className={styles.remove} disabled={busy} onClick={() => void remove(d.id)}>
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
