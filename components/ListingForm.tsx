import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, LocateFixed, Trash2, Upload } from "lucide-react";
import { Button } from "./Button";
import { Input } from "./Input";
import { Textarea } from "./Textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { LocationPicker } from "./LocationPicker";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { supabaseRest } from "../helpers/supabaseRest";
import { storageUpload } from "../helpers/storageUpload";
import { PhotoGuide } from "./PhotoGuide";
import { DoorEditor } from "./DoorEditor";
import { docLabel, docTypesFor } from "../helpers/docTypes";
import { missingSlots, orderedPhotos, slotPlan, type PhotoItem } from "../helpers/photoSlots";
import { NIGERIAN_STATES } from "../helpers/nigerianStates";
import { FEATURE_OPTIONS } from "../helpers/featureOptions";
import { CATEGORY_LABEL, LISTING_LABEL, isBusinessCategory, type PropertyRow } from "../helpers/propertyMapper";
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

const PHONE = /^\+?[0-9][0-9\s-]{8,15}$/;
const CAC = /^[A-Za-z0-9 /.-]{3,30}$/;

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
  const [photos, setPhotos] = useState<PhotoItem[]>((e?.images ?? []).map((url) => ({ url, slot: "other" })));
  const images = orderedPhotos(photos).map((p) => p.url);
  const [contactName, setContactName] = useState(e?.contact_name ?? profile?.full_name ?? "");
  const [contactPhone, setContactPhone] = useState(e?.contact_phone ?? profile?.phone ?? "");
  const [titleDoc, setTitleDoc] = useState(e?.title_doc_number ?? "");
  const [docs, setDocs] = useState<PendingDoc[]>([]);
  // Agents can list for a landlord who is not available. The mode is fixed once the listing exists.
  const canAgentMode = !e && profile?.role === "agent";
  const [mode, setMode] = useState<"owner" | "agent">(e?.listed_by === "agent" ? "agent" : "owner");
  const agentMode = mode === "agent";
  const [landlordName, setLandlordName] = useState<string | null>(null);
  const [landlordPhone, setLandlordPhone] = useState<string | null>(null);
  const [docType, setDocType] = useState<string>(docTypesFor(e?.category ?? "residential")[0].value);
  // Hotel rooms and event halls: guest capacity, plus the business name and CAC number (kept private).
  const [capacity, setCapacity] = useState(e?.capacity ? String(e.capacity) : "");
  const [bizName, setBizName] = useState<string | null>(null);
  const [bizCac, setBizCac] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState("");
  const isHotel = category === "hotel_room";
  const isHall = category === "event_hall";
  const isBusiness = isBusinessCategory(category);
  const listingOptions: PropertyRow["listing_type"][] = isHotel ? ["shortlet"] : isHall ? ["event"] : ["buy", "rent", "shortlet"];
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  const authorization = useQuery({
    queryKey: ["listing-authorization", e?.id ?? null],
    enabled: Boolean(e && user && e.listed_by === "agent"),
    queryFn: async () => {
      const token = await getToken();
      const rows = await supabaseRest<{ landlord_name: string; landlord_phone: string }[]>(
        `/rest/v1/listing_authorizations?property_id=eq.${e!.id}&select=landlord_name,landlord_phone`,
        { token },
      );
      return rows[0] ?? null;
    },
  });
  const landlordNameValue = landlordName ?? authorization.data?.landlord_name ?? "";
  const landlordPhoneValue = landlordPhone ?? authorization.data?.landlord_phone ?? "";

  const chooseMode = (m: "owner" | "agent") => {
    setMode(m);
    setDocType(m === "agent" ? "authorization_letter" : docTypesFor(category)[0].value);
  };

  // Hotel rooms are priced per night and event halls per event, so the type decides the listing type.
  const changeCategory = (next: string) => {
    setCategory(next);
    if (next === "hotel_room") setListingType("shortlet");
    else if (next === "event_hall") setListingType("event");
    else if (listingType === "event") setListingType("buy");
    if (!agentMode) setDocType(docTypesFor(next)[0].value);
    setPhotoNote("");
    if (!e) {
      const allowed = new Set(slotPlan(next).map((s) => s.id));
      const kept = photos.filter((p) => allowed.has(p.slot));
      if (kept.length !== photos.length) {
        setPhotos(kept);
        setPhotoNote("The photo sections change with the type, so photos from the old sections were removed from this form. Please add them again under the new sections.");
      }
    }
  };

  const business = useQuery({
    queryKey: ["listing-business", e?.id ?? null],
    enabled: Boolean(e && user && isBusinessCategory(e.category)),
    queryFn: async () => {
      const token = await getToken();
      const rows = await supabaseRest<{ business_name: string; cac_number: string }[]>(
        `/rest/v1/listing_business_details?property_id=eq.${e!.id}&select=business_name,cac_number`,
        { token },
      );
      return rows[0] ?? null;
    },
  });
  const bizNameValue = bizName ?? business.data?.business_name ?? "";
  const bizCacValue = bizCac ?? business.data?.cac_number ?? "";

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
    if (photos.length < 1) return "Add your photos using the guide below.";
    const missing = e ? [] : missingSlots(category, photos);
    if (missing.length > 0) return `Add a photo for: ${missing.join(", ")}.`;
    if (isHotel && unit.trim().length < 1) return "Give the room a name or number, for example Room 204.";
    if (isBusiness) {
      const guests = Number(capacity);
      if (!Number.isInteger(guests) || guests < 1 || guests > 100000) return isHall ? "Enter how many guests the hall holds." : "Enter how many guests the room sleeps.";
      if (bizNameValue.trim().length < 2) return "Enter the registered business name.";
      if (!CAC.test(bizCacValue.trim())) return "Enter the CAC registration number, for example RC 1234567.";
      if (!e && !docs.some((d) => d.docType === "business_licence")) return "Attach your business licence or permit. Hotels and event halls cannot be approved without it.";
    }
    if (!agentMode && !isBusiness && titleDoc.replace(/[^a-zA-Z0-9]/g, "").length < 4) return "Enter the title document number, for example your C of O number.";
    if (agentMode) {
      if (landlordNameValue.trim().length < 2) return "Enter the landlord's full name.";
      if (!PHONE.test(landlordPhoneValue.trim())) return "Enter the landlord's phone number, for example +234 803 000 0000.";
      if (!e && !docs.some((d) => d.docType === "authorization_letter")) return "Attach the landlord's letter of authorization. It is required for agent listings.";
    }
    if (!contactName.trim()) return "Enter the contact name.";
    if (!PHONE.test(contactPhone.trim())) return "Enter a valid phone number, for example +234 803 000 0000.";
    if (!e && docs.length < 1) return "Attach at least one ownership or authorization document.";
    for (const v of [bedrooms, bathrooms, size]) if (v !== "" && (!Number.isFinite(Number(v)) || Number(v) < 0)) return "Bedrooms, bathrooms and size must be zero or more.";
    return null;
  };

  const friendly = (err: unknown) => {
    const m = err instanceof Error ? err.message : "";
    if (/DUPLICATE_BLOCKED|RELIST_BLOCKED|TITLE_DOC_REQUIRED|AGENT_ONLY|AUTH_LETTER_REQUIRED|ROOM_LABEL_REQUIRED|BUSINESS_DOCS_REQUIRED/.test(m)) return m.replace(/^[A-Z_]+:\s*/, "");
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
      bedrooms: isHall ? 0 : Math.round(Number(bedrooms) || 0),
      bathrooms: Math.round(Number(bathrooms) || 0),
      size_sqm: Number(size) || 0,
      capacity: isBusiness ? Math.round(Number(capacity)) : null,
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
      ...(e ? {} : { listed_by: mode }),
    };

    setBusy(true);
    try {
      let row: { id: string; registration_id: string; verification_status: string; slug: string };
      let needsReverification = false;
      if (e) {
        needsReverification =
          e.address !== body.address || (e.unit_label ?? "") !== body.unit_label || e.city !== body.city ||
          e.latitude !== body.latitude || e.longitude !== body.longitude || e.category !== body.category;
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
      const fresh = photos.filter((p) => p.print);
      const hashRows = fresh.map((p) => ({ property_id: row.id, sha256: p.print!.sha256, dhash: p.print!.dhash }));
      if (hashRows.length > 0) {
        try {
          await supabaseRest("/rest/v1/property_image_hashes", { method: "POST", token, prefer: "return=minimal", body: hashRows });
        } catch {
          // The listing is already saved; a failed fingerprint upload must not block the owner.
        }
      }

      // Where each photo was taken, so reviewers can compare it with the map pin. The database measures the distances.
      if (fresh.length > 0) {
        try {
          await supabaseRest("/rest/v1/property_photos", {
            method: "POST", token, prefer: "return=minimal",
            body: fresh.map((p) => ({
              property_id: row.id, url: p.url, slot: p.slot,
              exif_lat: p.exifLat ?? null, exif_lng: p.exifLng ?? null, exif_taken_at: p.takenAt ?? null,
              meta_flags: p.metaFlags ?? [], meta_software: p.metaSoftware ?? null,
              device_lat: p.devLat ?? null, device_lng: p.devLng ?? null, device_accuracy_m: p.devAcc ?? null,
            })),
          });
        } catch {
          // The listing is saved already; reviewers simply won't see the location checks for it.
        }
      }

      let docsFailed = false;

      // The landlord's details are stored privately, apart from the public listing row.
      if (agentMode) {
        const auth = { landlord_name: landlordNameValue.trim(), landlord_phone: landlordPhoneValue.trim() };
        try {
          if (e) {
            const done = await supabaseRest<unknown[]>(`/rest/v1/listing_authorizations?property_id=eq.${row.id}&select=property_id`, {
              method: "PATCH", token, body: auth, prefer: "return=representation",
            });
            if (done.length === 0) {
              await supabaseRest("/rest/v1/listing_authorizations", { method: "POST", token, prefer: "return=minimal", body: { property_id: row.id, ...auth } });
            }
          } else {
            await supabaseRest("/rest/v1/listing_authorizations", { method: "POST", token, prefer: "return=minimal", body: { property_id: row.id, ...auth } });
          }
        } catch (err) {
          docsFailed = true;
          toast.error(err instanceof Error ? err.message : "The landlord details could not be saved. Edit the listing to add them again.");
        }
      }

      // Business name and CAC number are stored privately, apart from the public listing row.
      if (isBusiness) {
        const biz = { business_name: bizNameValue.trim(), cac_number: bizCacValue.trim() };
        try {
          if (e) {
            const done = await supabaseRest<unknown[]>(`/rest/v1/listing_business_details?property_id=eq.${row.id}&select=property_id`, {
              method: "PATCH", token, body: biz, prefer: "return=representation",
            });
            if (done.length === 0) {
              await supabaseRest("/rest/v1/listing_business_details", { method: "POST", token, prefer: "return=minimal", body: { property_id: row.id, ...biz } });
            }
          } else {
            await supabaseRest("/rest/v1/listing_business_details", { method: "POST", token, prefer: "return=minimal", body: { property_id: row.id, ...biz } });
          }
        } catch (err) {
          docsFailed = true;
          toast.error(err instanceof Error ? err.message : "The business details could not be saved. Edit the listing to add them again.");
        }
      }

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
      void queryClient.invalidateQueries({ queryKey: ["listing-business"] });
      onDone({ mode: e ? "updated" : "created", ...row, docsFailed, needsReverification });
    } catch (err) {
      toast.error(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  const num = (setter: (v: string) => void) => (ev: React.ChangeEvent<HTMLInputElement>) => setter(ev.target.value);

  const capacityField = (
    <label className={styles.field}>
      <span>{isHall ? "Guest capacity" : "Sleeps (guests)"}</span>
      <Input type="number" inputMode="numeric" min={1} max={100000} value={capacity} onChange={num(setCapacity)} />
    </label>
  );

  return (
    <form onSubmit={submit} className={styles.form} noValidate>
      {canAgentMode && (
        <section className={styles.card}>
          <h2>Who is this listing for?</h2>
          <div className={styles.chips} role="radiogroup" aria-label="Listing mode">
            <button type="button" role="radio" aria-checked={!agentMode} className={`${styles.chip} ${!agentMode ? styles.chipOn : ""}`} onClick={() => chooseMode("owner")}>
              I own this property
            </button>
            <button type="button" role="radio" aria-checked={agentMode} className={`${styles.chip} ${agentMode ? styles.chipOn : ""}`} onClick={() => chooseMode("agent")}>
              I'm listing for a landlord who isn't available
            </button>
          </div>
          {agentMode && (
            <p className={styles.note}>
              Agent listing: we need the landlord's name and phone number (kept private, shown only to you and PrimeNest administrators) and a signed letter of authorization. Without the letter, the listing cannot be approved.
            </p>
          )}
        </section>
      )}
      {e && agentMode && <p className={styles.note}>This is an agent listing made on a landlord's behalf.</p>}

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
                {listingOptions.map((v) => <SelectItem key={v} value={v}>{LISTING_LABEL[v]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className={styles.field}>
            <span>Type</span>
            <Select value={category} onValueChange={changeCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORY_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className={styles.field}>
            <span>{listingType === "rent" ? "Rent per year (₦)" : listingType === "shortlet" ? "Price per night (₦)" : listingType === "event" ? "Hire price per event (₦)" : "Price (₦)"}</span>
            <Input type="number" inputMode="numeric" min={0} value={price} onChange={num(setPrice)} />
          </label>
        </div>
        <div className={styles.grid3}>
          {isHall ? capacityField : <label className={styles.field}><span>Bedrooms</span><Input type="number" inputMode="numeric" min={0} max={50} value={bedrooms} onChange={num(setBedrooms)} /></label>}
          <label className={styles.field}><span>{isHall ? "Restrooms" : "Bathrooms"}</span><Input type="number" inputMode="numeric" min={0} max={50} value={bathrooms} onChange={num(setBathrooms)} /></label>
          <label className={styles.field}><span>Size (sqm)</span><Input type="number" inputMode="decimal" min={0} value={size} onChange={num(setSize)} /></label>
        </div>
        {isHotel && <div className={styles.grid3}>{capacityField}</div>}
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

      {isBusiness && (
        <section className={styles.card}>
          <h2>{isHotel ? "Hotel details" : "Event hall details"}</h2>
          <p className={styles.note}>
            Hotels and event halls are verified by business registration and licence, not a title deed. Your business name and CAC number are kept private: only you and PrimeNest administrators can see them.
          </p>
          <div className={styles.grid2}>
            <label className={styles.field}>
              <span>Registered business name</span>
              <Input value={bizNameValue} onChange={(ev) => setBizName(ev.target.value)} maxLength={120} />
            </label>
            <label className={styles.field}>
              <span>CAC registration number</span>
              <Input value={bizCacValue} onChange={(ev) => setBizCac(ev.target.value)} maxLength={30} placeholder="RC 1234567" />
            </label>
          </div>
        </section>
      )}

      <section className={styles.card}>
        <h2>Location</h2>
        <label className={styles.field}>
          <span>Street address</span>
          <Input value={address} onChange={(ev) => setAddress(ev.target.value)} maxLength={160} placeholder="14 Aguiyi Ironsi Street" autoComplete="street-address" />
        </label>
        <div className={styles.grid2}>
          <label className={styles.field}><span>{isHotel ? "Room name or number" : isHall ? "Hall name (optional)" : "Flat or unit (optional)"}</span><Input value={unit} onChange={(ev) => setUnit(ev.target.value)} maxLength={40} placeholder={isHotel ? "Room 204" : isHall ? "Main hall" : "Flat 3B"} /></label>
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
        {photoNote && <p className={styles.note} role="status">{photoNote}</p>}
        <PhotoGuide category={category} photos={photos} setPhotos={setPhotos} setUploading={setUploading} />
      </section>

      {e ? (
        <section className={styles.card}>
          <h2>Door tour (optional)</h2>
          <DoorEditor propertyId={e.id} />
        </section>
      ) : (
        <p className={styles.note}>After you submit, you can edit the listing to mark doors between your photos for a door tour.</p>
      )}

      <section className={styles.card}>
        <h2>{isBusiness ? "Business documents" : "Ownership or authorization documents"}</h2>
        <p className={styles.note}>
          Our team checks these before the listing goes public. Documents are private: only you and PrimeNest administrators can open them. PDF, JPG or PNG, 10 MB each.
          {isBusiness ? " Attach your business licence or permit (required). A CAC certificate also helps." : ""}
        </p>
        {e && existing.data && existing.data.length > 0 && (
          <ul className={styles.docList}>
            {existing.data.map((d) => (
              <li key={d.id}><FileText size={16} /> {docLabel(d.doc_type)} <small>uploaded {new Date(d.created_at).toLocaleDateString("en-NG")}</small></li>
            ))}
          </ul>
        )}
        {docs.length > 0 && (
          <ul className={styles.docList}>
            {docs.map((d, i) => (
              <li key={i}>
                <FileText size={16} /> {docLabel(d.docType)}: {d.file.name}
                <button type="button" aria-label="Remove document" onClick={() => setDocs((l) => l.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        )}
        {agentMode && (
          <div className={styles.grid2}>
            <label className={styles.field}>
              <span>Landlord's full name</span>
              <Input value={landlordNameValue} onChange={(ev) => setLandlordName(ev.target.value)} maxLength={80} />
            </label>
            <label className={styles.field}>
              <span>Landlord's phone number</span>
              <Input value={landlordPhoneValue} onChange={(ev) => setLandlordPhone(ev.target.value)} maxLength={20} inputMode="tel" placeholder="+234 803 000 0000" />
            </label>
          </div>
        )}
        <label className={styles.field}>
          <span>{agentMode || isBusiness ? "Title document number (optional if you have it)" : "Title document number (for example your C of O number)"}</span>
          <Input value={titleDoc} onChange={(ev) => setTitleDoc(ev.target.value)} maxLength={80} placeholder="e.g. FCT/ABJ/C of O/2019/12345" />
          <small>Each title document number can only be used on one active listing, except for different flats or units of the same building listed by the same account. Our team checks it against the documents you attach.</small>
        </label>
        <div className={styles.docAdd}>
          <Select value={docType} onValueChange={setDocType}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{docTypesFor(category).map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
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

      {e && <p className={styles.note}>If you change the address, city, map pin or property type, the listing returns to review and is hidden until it is approved again.</p>}

      <Button type="submit" size="lg" className={styles.submit} disabled={busy || uploading}>
        {busy ? "Saving..." : e ? "Save changes" : "Submit for verification"}
      </Button>
    </form>
  );
};

