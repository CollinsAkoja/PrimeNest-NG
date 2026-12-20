import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, ImagePlus, LocateFixed, Star, Trash2, Upload } from "lucide-react";
import { Button } from "./Button";
import { Input } from "./Input";
import { Textarea } from "./Textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { LocationPicker } from "./LocationPicker";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { supabaseRest } from "../helpers/supabaseRest";
import { storageUpload } from "../helpers/storageUpload";
import { fingerprintImage, type ImageFingerprint } from "../helpers/imageFingerprint";
import { NIGERIAN_STATES } from "../helpers/nigerianStates";
import { FEATURE_OPTIONS } from "../helpers/featureOptions";
import { CATEGORY_LABEL, LISTING_LABEL } from "../helpers/propertyMapper";
import type { ListingRow } from "../helpers/useMyListings";
import styles from "./ListingForm.module.css";

export type SubmitResult = {
  mode: "created" | "updated";
  id: string;
  registration_id: string;
  verification_status: string;
  slug: string;
  docsFailed: boolean;
  needsReverification: boolean;
};

const DOC_TYPES = [
  "Certificate of Occupancy (C of O)",
  "Deed of assignment",
  "Survey plan",
  "Governor's consent",
  "Letter of authorization from the owner",
  "Utility bill for the property",
];

const MAX_IMAGES = 8;
const PHONE = /^\+?[0-9][0-9\s-]{8,15}$/;

type PendingDoc = { docType: string; file: File };

type ExistingDoc = { id: string; doc_type: string; created_at: string };

export const ListingForm = ({ editing, onDone }: { editing?: ListingRow | null; onDone: (r: SubmitResult) => void }) => {
  const { user, profile, getToken } = useAuth();
  const queryClient = useQueryClient();
  const e = editing ?? null;

  const [title, setTitle] = useState(e?.title ?? "");
  const [listingType, setListingType] = useState<string>(e?.listing_type ?? "buy");
  const [category, setCategory] = useState<string>(e?.category ?? "residential");
  const [price, setPrice] = useState(e ? String(Number(e.price)) : "");
  const [bedrooms, setBedrooms] = useState(e ? String(e.bedrooms) : "0");
  const [bathrooms, setBathrooms] = useState(e ? String(e.bathrooms) : "0");
  const [size, setSize] = useState(e ? String(Number(e.size_sqm)) : "");
  const [description, setDescription] = useState(e?.description ?? "");
  const [address, setAddress] = useState(e?.address ?? "");
  const [unit, setUnit] = useState(e?.unit_label ?? "");
  const [neighbourhood, setNeighbourhood] = useState(e?.neighbourhood ?? "");
  const [city, setCity] = useState(e?.city ?? "");
  const [state, setState] = useState(e?.state ?? "FCT");
  const [lat, setLat] = useState<number | null>(e ? e.latitude : null);
  const [lng, setLng] = useState<number | null>(e ? e.longitude : null);
  const [features, setFeatures] = useState<string[]>(e?.features ?? []);
  const [images, setImages] = useState<string[]>(e?.images ?? []);
  const [contactName, setContactName] = useState(e?.contact_name ?? profile?.full_name ?? "");
  const [contactPhone, setContactPhone] = useState(e?.contact_phone ?? profile?.phone ?? "");
  const [titleDoc, setTitleDoc] = useState(e?.title_doc_number ?? "");
  const [prints, setPrints] = useState<Record<string, ImageFingerprint>>({});
  const [docs, setDocs] = useState<PendingDoc[]>([]);
  const [docType, setDocType] = useState(DOC_TYPES[0]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  const existing = useQuery({
    queryKey: ["listing-docs", e?.id ?? null],
    enabled: Boolean(e && user),
    queryFn: async () => {
      const token = await getToken();
      return supabaseRest<ExistingDoc[]>(
        `/rest/v1/property_documents?property_id=eq.${e!.id}&select=id,doc_type,created_at&order=created_at.desc`,
        { token },
      );
    },
  });

  const locateMe = () => {
    if (!navigator.geolocation) return toast.error("Your browser can't share its location. Click the map instead.");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLat(Number(p.coords.latitude.toFixed(6)));
        setLng(Number(p.coords.longitude.toFixed(6)));
        toast.success("Location set. Drag the pin if it needs adjusting.");
      },
      () => toast.error("Couldn't get your location. Click the map to place the pin."),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const addImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = MAX_IMAGES - images.length;
    if (room <= 0) return toast.error(`You can add up to ${MAX_IMAGES} photos.`);
    const token = await getToken();
    if (!token || !user) return toast.error("Please sign in again.");
    setUploading(true);
    const added: string[] = [];
    const newPrints: Record<string, ImageFingerprint> = {};
    for (const file of Array.from(files).slice(0, room)) {
      try {
        // Fingerprint first: this also rejects pictures too small to be a real listing photo.
        const print = await fingerprintImage(file);
        const r = await storageUpload("image", file, user.id, token);
        if (r.publicUrl) {
          added.push(r.publicUrl);
          newPrints[r.publicUrl] = print;
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Upload failed.");
      }
    }
    setPrints((p) => ({ ...p, ...newPrints }));
    setImages((prev) => [...prev, ...added]);
    setUploading(false);
  };

  const addDoc = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (docs.length >= 6) return toast.error("You can attach up to 6 documents at a time.");
    setDocs((d) => [...d, { docType, file }]);
  };

  const toggleFeature = (f: string) => setFeatures((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));

  const problem = (): string | null => {
    if (title.trim().length < 10) return "Give the listing a title of at least 10 characters.";
    const p = Number(price);
    if (!Number.isFinite(p) || p <= 0) return "Enter the price in naira.";
    if (description.trim().length < 40) return "Write a description of at least 40 characters.";
    if (address.trim().length < 5) return "Enter the street address.";
    if (city.trim().length < 2) return "Enter the city.";
    if (lat === null || lng === null || Number.isNaN(lat) || Number.isNaN(lng)) return "Place the pin on the map so buyers can find the property.";
    if (lat < 3.5 || lat > 14.0 || lng < 2.5 || lng > 15.0) return "The pin is outside Nigeria. Please move it to the property.";
    if (images.length < 1) return "Add at least one photo.";
    if (titleDoc.replace(/[^a-zA-Z0-9]/g, "").length < 4) return "Enter the title document number, for example your C of O number.";
    if (!contactName.trim()) return "Enter the contact name.";
    if (!PHONE.test(contactPhone.trim())) return "Enter a valid phone number, for example +234 803 000 0000.";
    if (!e && docs.length < 1) return "Attach at least one ownership or authorization document.";
    for (const v of [bedrooms, bathrooms, size]) if (v !== "" && (!Number.isFinite(Number(v)) || Number(v) < 0)) return "Bedrooms, bathrooms and size must be zero or more.";
    return null;
  };

  const friendly = (err: unknown) => {
    const m = err instanceof Error ? err.message : "";
    if (/DUPLICATE_BLOCKED|RELIST_BLOCKED|TITLE_DOC_REQUIRED/.test(m)) return m.replace(/^[A-Z_]+:\s*/, "");
    if (/row-level security/i.test(m)) return "Your account can't list properties yet. Switch to an agent or owner account first.";
    if (/violates check constraint/i.test(m)) return "One of the values is outside the allowed range. Please review the form.";
    return m || "Couldn't save the listing. Please try again.";
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const issue = problem();
    if (issue) return toast.error(issue);
    const token = await getToken();
    if (!token || !user) return toast.error("Please sign in again.");

    const body = {
      title: title.trim(),
      description: description.trim(),
      category,
      listing_type: listingType,
      price: Number(price),
      bedrooms: Math.round(Number(bedrooms) || 0),
      bathrooms: Math.round(Number(bathrooms) || 0),
      size_sqm: Number(size) || 0,
      address: address.trim(),
      unit_label: unit.trim(),
      neighbourhood: neighbourhood.trim() || null,
      city: city.trim(),
      state,
      latitude: lat,
      longitude: lng,
      images,
      features,
      contact_name: contactName.trim(),
      contact_phone: contactPhone.trim(),
      title_doc_number: titleDoc.trim(),
    };

    setBusy(true);
    try {
      let row: { id: string; registration_id: string; verification_status: string; slug: string };
      let needsReverification = false;
      if (e) {
        needsReverification =
          e.address !== body.address || (e.unit_label ?? "") !== body.unit_label || e.city !== body.city ||
          e.latitude !== body.latitude || e.longitude !== body.longitude;
        const rows = await supabaseRest<(typeof row)[]>(`/rest/v1/properties?id=eq.${e.id}&select=id,registration_id,verification_status,slug`, {
          method: "PATCH", token, body, prefer: "return=representation",
        });
        if (!rows[0]) throw new Error("You can't edit this listing.");
        row = rows[0];
      } else {
        const rows = await supabaseRest<(typeof row)[]>("/rest/v1/properties?select=id,registration_id,verification_status,slug", {
          method: "POST", token, body, prefer: "return=representation",
        });
        row = rows[0];
      }

      // Photo fingerprints let the system spot photos re-used from another listing. Best effort.
      const hashRows = images
        .filter((u) => prints[u])
        .map((u) => ({ property_id: row.id, sha256: prints[u].sha256, dhash: prints[u].dhash }));
      if (hashRows.length > 0) {
        try {
          await supabaseRest("/rest/v1/property_image_hashes", { method: "POST", token, prefer: "return=minimal", body: hashRows });
        } catch {
          // The listing is already saved; a failed fingerprint upload must not block the owner.
        }
      }

      let docsFailed = false;
      for (const d of docs) {
        try {
          const up = await storageUpload("document", d.file, user.id, token);
          await supabaseRest("/rest/v1/property_documents", {
            method: "POST", token, prefer: "return=minimal",
            body: { property_id: row.id, doc_type: d.docType, storage_path: up.path, uploaded_by: user.id },
          });
        } catch (err) {
          docsFailed = true;
          toast.error(err instanceof Error ? err.message : "A document failed to upload.");
        }
      }

      void queryClient.invalidateQueries({ queryKey: ["my-listings"] });
      void queryClient.invalidateQueries({ queryKey: ["owner-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["property"] });
      void queryClient.invalidateQueries({ queryKey: ["listing-docs"] });
      onDone({ mode: e ? "updated" : "created", ...row, docsFailed, needsReverification });
    } catch (err) {
      toast.error(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  const num = (setter: (v: string) => void) => (ev: React.ChangeEvent<HTMLInputElement>) => setter(ev.target.value);

  return (
    <form onSubmit={submit} className={styles.form} noValidate>
      <section className={styles.card}>
        <h2>The basics</h2>
        <label className={styles.field}>
          <span>Listing title</span>
          <Input value={title} onChange={(ev) => setTitle(ev.target.value)} maxLength={120} placeholder="4-bedroom detached duplex with BQ" />
        </label>
        <div className={styles.grid3}>
          <div className={styles.field}>
            <span>For</span>
            <Select value={listingType} onValueChange={setListingType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(LISTING_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className={styles.field}>
            <span>Type</span>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORY_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className={styles.field}>
            <span>{listingType === "rent" ? "Rent per year (₦)" : listingType === "shortlet" ? "Price per night (₦)" : "Price (₦)"}</span>
            <Input type="number" inputMode="numeric" min={0} value={price} onChange={num(setPrice)} />
          </label>
        </div>
        <div className={styles.grid3}>
          <label className={styles.field}><span>Bedrooms</span><Input type="number" inputMode="numeric" min={0} max={50} value={bedrooms} onChange={num(setBedrooms)} /></label>
          <label className={styles.field}><span>Bathrooms</span><Input type="number" inputMode="numeric" min={0} max={50} value={bathrooms} onChange={num(setBathrooms)} /></label>
          <label className={styles.field}><span>Size (sqm)</span><Input type="number" inputMode="decimal" min={0} value={size} onChange={num(setSize)} /></label>
        </div>
        <label className={styles.field}>
          <span>Description</span>
          <Textarea value={description} onChange={(ev) => setDescription(ev.target.value)} rows={6} maxLength={4000} placeholder="Describe the layout, finishing, neighbourhood and anything a buyer should know." />
          <small>{description.trim().length}/4000</small>
        </label>
        <div className={styles.field}>
          <span>Features</span>
          <div className={styles.chips}>
            {FEATURE_OPTIONS.map((f) => (
              <button key={f} type="button" aria-pressed={features.includes(f)} className={`${styles.chip} ${features.includes(f) ? styles.chipOn : ""}`} onClick={() => toggleFeature(f)}>
                {f}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <h2>Location</h2>
        <label className={styles.field}>
          <span>Street address</span>
          <Input value={address} onChange={(ev) => setAddress(ev.target.value)} maxLength={160} placeholder="14 Aguiyi Ironsi Street" autoComplete="street-address" />
        </label>
        <div className={styles.grid2}>
          <label className={styles.field}><span>Flat or unit (optional)</span><Input value={unit} onChange={(ev) => setUnit(ev.target.value)} maxLength={40} placeholder="Flat 3B" /></label>
          <label className={styles.field}><span>Neighbourhood (optional)</span><Input value={neighbourhood} onChange={(ev) => setNeighbourhood(ev.target.value)} maxLength={60} placeholder="Maitama" /></label>
        </div>
        <div className={styles.grid2}>
          <label className={styles.field}><span>City</span><Input value={city} onChange={(ev) => setCity(ev.target.value)} maxLength={60} placeholder="Abuja" /></label>
          <div className={styles.field}>
            <span>State</span>
            <Select value={state} onValueChange={setState}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{NIGERIAN_STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className={styles.mapHead}>
          <p>Click the map or drag the pin to the exact property. GPS coordinates are part of the property's verification.</p>
          <Button type="button" variant="outline" shape="pill" onClick={locateMe}><LocateFixed size={16} /> Use my location</Button>
        </div>
        <LocationPicker lat={lat} lng={lng} onChange={(a, b) => { setLat(a); setLng(b); }} />
        <div className={styles.grid2}>
          <label className={styles.field}><span>Latitude</span><Input type="number" step="any" value={lat ?? ""} onChange={(ev) => setLat(ev.target.value === "" ? null : Number(ev.target.value))} /></label>
          <label className={styles.field}><span>Longitude</span><Input type="number" step="any" value={lng ?? ""} onChange={(ev) => setLng(ev.target.value === "" ? null : Number(ev.target.value))} /></label>
        </div>
      </section>

      <section className={styles.card}>
        <h2>Photos</h2>
        <p className={styles.note}>Up to {MAX_IMAGES} photos (JPG, PNG or WebP, 5 MB each). The first photo is the cover.</p>
        <div className={styles.thumbs}>
          {images.map((src, i) => (
            <div key={src} className={styles.thumb}>
              <img src={src} alt={`Property photo ${i + 1}`} />
              {i === 0 && <span className={styles.cover}>Cover</span>}
              <div className={styles.thumbActions}>
                {i > 0 && (
                  <button type="button" aria-label="Make cover photo" title="Make cover photo" onClick={() => setImages((l) => [l[i], ...l.filter((_, j) => j !== i)])}><Star size={14} /></button>
                )}
                <button type="button" aria-label="Remove photo" title="Remove photo" onClick={() => setImages((l) => l.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
          {images.length < MAX_IMAGES && (
            <label className={styles.add}>
              <ImagePlus size={22} />
              <span>{uploading ? "Uploading..." : "Add photos"}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={uploading} onChange={(ev) => { void addImages(ev.target.files); ev.target.value = ""; }} />
            </label>
          )}
        </div>
      </section>

      <section className={styles.card}>
        <h2>Ownership or authorization documents</h2>
        <p className={styles.note}>
          Our team checks these before the listing goes public. Documents are private: only you and PrimeNest administrators can open them. PDF, JPG or PNG, 10 MB each.
        </p>
        {e && existing.data && existing.data.length > 0 && (
          <ul className={styles.docList}>
            {existing.data.map((d) => (
              <li key={d.id}><FileText size={16} /> {d.doc_type} <small>uploaded {new Date(d.created_at).toLocaleDateString("en-NG")}</small></li>
            ))}
          </ul>
        )}
        {docs.length > 0 && (
          <ul className={styles.docList}>
            {docs.map((d, i) => (
              <li key={i}>
                <FileText size={16} /> {d.docType}: {d.file.name}
                <button type="button" aria-label="Remove document" onClick={() => setDocs((l) => l.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        )}
        <label className={styles.field}>
          <span>Title document number (for example your C of O number)</span>
          <Input value={titleDoc} onChange={(ev) => setTitleDoc(ev.target.value)} maxLength={80} placeholder="e.g. FCT/ABJ/C of O/2019/12345" />
          <small>Each title document number can only be used on one active listing. Our team checks it against the documents you attach.</small>
        </label>
        <div className={styles.docAdd}>
          <Select value={docType} onValueChange={setDocType}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{DOC_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
          <label className={styles.docButton}>
            <Upload size={16} /> Attach file
            <input type="file" accept="application/pdf,image/jpeg,image/png" hidden onChange={(ev) => { addDoc(ev.target.files); ev.target.value = ""; }} />
          </label>
        </div>
      </section>

      <section className={styles.card}>
        <h2>Contact for buyers</h2>
        <div className={styles.grid2}>
          <label className={styles.field}><span>Contact name</span><Input value={contactName} onChange={(ev) => setContactName(ev.target.value)} maxLength={80} /></label>
          <label className={styles.field}><span>Phone or WhatsApp</span><Input value={contactPhone} onChange={(ev) => setContactPhone(ev.target.value)} maxLength={20} inputMode="tel" placeholder="+234 803 000 0000" /></label>
        </div>
      </section>

      {e && <p className={styles.note}>If you change the address, city or map pin, the listing returns to review and is hidden until it is approved again.</p>}

      <Button type="submit" size="lg" className={styles.submit} disabled={busy || uploading}>
        {busy ? "Saving..." : e ? "Save changes" : "Submit for verification"}
      </Button>
    </form>
  );
};

