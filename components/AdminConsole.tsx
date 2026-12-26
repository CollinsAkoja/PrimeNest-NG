import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { docLabel } from "../helpers/docTypes";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BadgeCheck, ExternalLink, FileText, ShieldAlert, XCircle } from "lucide-react";
import { Button } from "./Button";
import { Input } from "./Input";
import { Textarea } from "./Textarea";
import { Skeleton } from "./Skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { supabaseRest } from "../helpers/supabaseRest";
import { formatNaira } from "../helpers/formatNaira";
import type { ListingRow } from "../helpers/useMyListings";
import {
  signedDocumentUrl,
  useAdminActivity,
  useAdminComplaints,
  useAdminContactMessages,
  useAdminPropertyRequests,
  useAdminListings,
  useAdminOverview,
  useAdminPhotoFlags,
  useAdminProfiles,
  useAdminReports,
  useListingEvidence,
  type AdminProfile,
} from "../helpers/useAdminData";
import styles from "./AdminConsole.module.css";

export type AdminTab = "overview" | "queue" | "reports" | "listings" | "users" | "activity";

const REASON_TEXT: Record<string, string> = {
  same_address: "Same address",
  same_gps_location: "Pin on the same spot",
  same_title_document: "Same title document number",
  same_photos: "Re-used photos",
  not_a_real_property: "Not a real property",
  already_sold_or_rented: "Already sold or rented",
  wrong_details: "Wrong price or details",
  duplicate: "Duplicate of another listing",
  scam_or_suspicious: "Looks like a scam",
  other: "Something else",
};

const VERIFY_LABEL: Record<string, string> = {
  pending: "Pending",
  under_review: "Under review",
  verified: "Verified",
  rejected: "Rejected",
  flagged_duplicate: "Flagged duplicate",
};

const day = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });

const FLAG_TEXT: Record<string, string> = {
  ai_marker: "AI-generation marker in the file",
  ai_software: "AI tool named in the file",
  c2pa: "Content Credentials present",
  editing_software: "Edited with an app",
  generator_size: "Typical AI image size and no camera data",
};
const STRONG_FLAGS = ["ai_marker", "ai_software"];

function useAdminActions() {
  const { user, getToken } = useAuth();
  const qc = useQueryClient();
  const run = async (path: string, body: unknown, success: string) => {
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      const rows = await supabaseRest<unknown[]>(path, { method: "PATCH", token, body, prefer: "return=representation" });
      if (!Array.isArray(rows) || rows.length === 0) throw new Error("The database did not allow that change.");
      await qc.invalidateQueries({ queryKey: ["admin"] });
      void qc.invalidateQueries({ queryKey: ["property"] });
      void qc.invalidateQueries({ queryKey: ["properties"] });
      toast.success(success);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That didn't work. Please try again.");
      return false;
    }
  };
  return { run, adminId: user?.id ?? null, getToken };
}

/* ---------------------------------------------------------------- Overview */

function Overview() {
  const q = useAdminOverview(true);
  if (q.isLoading) return <Skeleton style={{ height: 260, borderRadius: 16 }} />;
  if (q.isError || !q.data) return <p className={styles.error}>Couldn't load the overview. Make sure you are signed in as an administrator.</p>;
  const d = q.data;
  const v = d.listings_by_verification;
  const cards: [string, number][] = [
    ["Waiting for review", (v.pending ?? 0) + (v.under_review ?? 0)],
    ["Flagged duplicates", v.flagged_duplicate ?? 0],
    ["Open listing reports", d.open_reports],
    ["Open complaints", d.open_complaints],
    ["Verified listings", v.verified ?? 0],
    ["New inquiries", d.new_inquiries],
    ["Total listing views", Number(d.views_total)],
    ["Users", Object.values(d.users_by_role).reduce((a, b) => a + b, 0)],
  ];
  const chart = (title: string, rows: { day: string; n: number }[]) => (
    <section className={styles.card}>
      <h3>{title}</h3>
      <div className={styles.chart}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows.map((r) => ({ ...r, label: new Date(r.day).toLocaleDateString("en-NG", { day: "numeric", month: "short" }) }))}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={4} />
            <YAxis allowDecimals={false} width={28} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Line type="monotone" dataKey="n" stroke="var(--accent)" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
  return (
    <div className={styles.stack}>
      <div className={styles.stats}>
        {cards.map(([label, n]) => (
          <div key={label} className={styles.stat}>
            <strong>{n.toLocaleString("en-NG")}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className={styles.twoCol}>
        {chart("New sign-ups, last 30 days", d.signups_by_day)}
        {chart("Listings submitted, last 30 days", d.submissions_by_day)}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ Listing card */

function MiniListing({ l, heading, docs }: { l: ListingRow; heading: string; docs?: number }) {
  return (
    <div className={styles.mini}>
      <small>{heading}</small>
      {l.images?.[0] ? <img src={l.images[0]} alt="" className={styles.miniImg} /> : <div className={styles.miniImg} />}
      <strong>{l.title}</strong>
      <span>{l.registration_id} · {VERIFY_LABEL[l.verification_status] ?? l.verification_status} · {l.status}</span>
      <span>{l.address}{l.unit_label ? `, ${l.unit_label}` : ""}, {l.city}</span>
      <span>{formatNaira(Number(l.price))} · {l.bedrooms} bed · {l.category}</span>
      <span>Title document: {l.title_doc_number || "none given"}</span>
      <span>Submitted {day(l.created_at)}{typeof docs === "number" ? ` · ${docs} document${docs === 1 ? "" : "s"}` : ""}</span>
      <span className={styles.coords}>{l.latitude.toFixed(5)}, {l.longitude.toFixed(5)}</span>
    </div>
  );
}

/* ------------------------------------------------------------ Review queue */

function ReviewDetail({ listing, onClose }: { listing: ListingRow; onClose: () => void }) {
  const { run, adminId, getToken } = useAdminActions();
  const ev = useListingEvidence(listing.id);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [checkedDocs, setCheckedDocs] = useState(false);
  const [checkedDup, setCheckedDup] = useState(false);
  const [checkedPhotos, setCheckedPhotos] = useState(false);
  const [busy, setBusy] = useState(false);

  const isAgent = listing.listed_by === "agent";
  const landlord = useQuery({
    queryKey: ["admin-landlord", listing.id],
    enabled: isAgent,
    queryFn: async () => {
      const token = await getToken();
      const rows = await supabaseRest<{ landlord_name: string; landlord_phone: string }[]>(
        `/rest/v1/listing_authorizations?property_id=eq.${listing.id}&select=landlord_name,landlord_phone`,
        { token },
      );
      return rows[0] ?? null;
    },
  });
  const docs = ev.docs.data ?? [];
  const hasLetter = docs.some((d) => d.doc_type === "authorization_letter");
  const hasLicence = docs.some((d) => d.doc_type === "business_licence");
  const isBusiness = listing.category === "hotel_room" || listing.category === "event_hall";
  const business = useQuery({
    queryKey: ["admin-business", listing.id],
    enabled: isBusiness,
    queryFn: async () => {
      const token = await getToken();
      const rows = await supabaseRest<{ business_name: string; cac_number: string }[]>(
        `/rest/v1/listing_business_details?property_id=eq.${listing.id}&select=business_name,cac_number`,
        { token },
      );
      return rows[0] ?? null;
    },
  });
  const dups = ev.dups.data ?? [];
  const checks = ev.photos.data ?? [];
  const near = (m: number | null) => m !== null && m <= 150;
  const onSite = checks.filter((c) => near(c.device_distance_m) || near(c.exif_distance_m)).length;
  const strongCount = checks.filter((c) => (c.meta_flags ?? []).some((f) => STRONG_FLAGS.includes(f))).length;
  const noteFlags = checks.filter((c) => (c.meta_flags ?? []).length > 0);
  const flagged = listing.verification_status === "flagged_duplicate" || dups.length > 0;

  const openDoc = async (path: string) => {
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      const url = await signedDocumentUrl(path, token);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Couldn't open that document.");
    }
  };

  const resolveDuplicates = (outcome: "resolved" | "dismissed", text: string) =>
    dups.length > 0
      ? run(`/rest/v1/duplicate_reports?property_id=eq.${listing.id}&status=eq.open`, {
          status: outcome, resolved_by: adminId, resolved_at: new Date().toISOString(), resolution_note: text,
        }, "Duplicate report closed.")
      : Promise.resolve(true);

  const approve = async () => {
    if (docs.length > 0 && !checkedDocs) return toast.error("Confirm that you have reviewed the ownership documents.");
    if (flagged && !checkedDup) return toast.error("Confirm that this is not a duplicate of the matched listing.");
    if (strongCount > 0 && !checkedPhotos) return toast.error("Confirm that you opened the photos that carry AI markers and they show the real property.");
    setBusy(true);
    const ok = await run(`/rest/v1/properties?id=eq.${listing.id}`, { verification_status: "verified", rejection_reason: null }, "Listing approved and now public.");
    if (ok && flagged) await resolveDuplicates("dismissed", note.trim() || "Checked by admin: not a duplicate.");
    setBusy(false);
    if (ok) onClose();
  };

  const reject = async () => {
    if (reason.trim().length < 10) return toast.error("Write a reason of at least 10 characters. The owner will see it.");
    setBusy(true);
    const ok = await run(`/rest/v1/properties?id=eq.${listing.id}`, { verification_status: "rejected", rejection_reason: reason.trim() }, "Listing rejected.");
    if (ok && flagged) await resolveDuplicates("resolved", note.trim() || `Rejected: ${reason.trim()}`);
    setBusy(false);
    if (ok) onClose();
  };

  const markReview = async () => {
    setBusy(true);
    await run(`/rest/v1/properties?id=eq.${listing.id}`, { verification_status: "under_review" }, "Marked as under review.");
    setBusy(false);
  };

  return (
    <section className={`${styles.card} ${styles.detail}`}>
      <div className={styles.detailHead}>
        <h3>Review: {listing.title}</h3>
        <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
      </div>

      {isAgent && (
        <div>
          <h4>Agent listing</h4>
          <p className={styles.muted}>
            Listed by an agent for a landlord who was not available. Landlord:{" "}
            {landlord.isLoading ? "loading..." : landlord.data ? `${landlord.data.landlord_name}, ${landlord.data.landlord_phone}` : "no landlord details were saved"}.
            Call the landlord to confirm before approving.
          </p>
          {!ev.docs.isLoading && !hasLetter && (
            <p className={styles.warn}><ShieldAlert size={16} /> No letter of authorization was uploaded. The database will not allow this listing to be approved without one.</p>
          )}
        </div>
      )}

      {isBusiness && (
        <div>
          <h4>{listing.category === "hotel_room" ? "Hotel room" : "Event hall"}: business details</h4>
          <p className={styles.muted}>
            Business name: {business.isLoading ? "loading..." : business.data?.business_name ?? "not provided"}. CAC number:{" "}
            {business.isLoading ? "loading..." : business.data?.cac_number ?? "not provided"}. Capacity: {listing.capacity ?? "not stated"} guests.
            Check the CAC number on the CAC public search and compare it with the business licence before approving.
          </p>
          {!business.isLoading && !business.data && (
            <p className={styles.warn}><ShieldAlert size={16} /> No business name or CAC number was saved. The database will not allow this listing to be approved without them.</p>
          )}
          {!ev.docs.isLoading && !hasLicence && (
            <p className={styles.warn}><ShieldAlert size={16} /> No business licence was uploaded. The database will not allow this listing to be approved without one.</p>
          )}
        </div>
      )}

      {flagged && (
        <p className={styles.warn}>
          <ShieldAlert size={16} /> This listing was flagged by the system.
          {dups.map((d) => ` ${REASON_TEXT[d.reason] ?? d.reason}${d.distance_m != null ? ` (${Math.round(d.distance_m)} m apart)` : ""}.`)}
        </p>
      )}

      <div className={styles.compare}>
        <MiniListing l={listing} heading="This submission" docs={docs.length} />
        {(ev.matches.data ?? []).map((m) => (
          <MiniListing key={m.id} l={m} heading="Already on the site" docs={(ev.matchedDocs.data ?? []).filter((x) => x.property_id === m.id).length} />
        ))}
      </div>

      {listing.images && listing.images.length > 1 && (
        <div className={styles.photoRow}>
          {listing.images.map((src) => <a key={src} href={src} target="_blank" rel="noopener noreferrer"><img src={src} alt="Submitted property" /></a>)}
        </div>
      )}

      <div>
        <h4>Photo location checks</h4>
        {ev.photos.isLoading ? <Skeleton style={{ height: 40 }} /> : checks.length === 0 ? (
          <p className={styles.muted}>No location data was recorded for these photos.</p>
        ) : (
          <>
            <p className={onSite === checks.length ? styles.muted : styles.warn}>
              {onSite} of {checks.length} photos have a location within 150 m of the map pin.
            </p>
            <ul className={styles.docs}>
              {checks.map((c) => (
                <li key={c.id}>
                  <a href={c.url} target="_blank" rel="noopener noreferrer"><img src={c.url} alt="" className={styles.thumb} /></a>
                  <span>
                    {c.slot.replace(/_/g, " ")}: phone {c.device_distance_m === null ? "location not shared" : `${Math.round(c.device_distance_m)} m from pin`}
                    {c.device_accuracy_m != null ? ` (accuracy ${Math.round(c.device_accuracy_m)} m)` : ""}
                    {" · "}photo file {c.exif_distance_m === null ? "has no location" : `${Math.round(c.exif_distance_m)} m from pin`}
                    {c.exif_taken_at ? ` · taken ${day(c.exif_taken_at)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div>
        <h4>Photo authenticity checks</h4>
        {ev.photos.isLoading ? <Skeleton style={{ height: 40 }} /> : noteFlags.length === 0 ? (
          <p className={styles.muted}>
            No AI-tool or editing markers were reported for these photos. That proves little, because the information can be removed before upload. Compare the photos with the map pin and the location checks above.
          </p>
        ) : (
          <>
            {strongCount > 0 && (
              <p className={styles.warn}>
                <ShieldAlert size={16} /> {strongCount} photo{strongCount === 1 ? "" : "s"} carry a marker of AI generation or an AI tool. Open each one and check that it really shows this property before approving.
              </p>
            )}
            <ul className={styles.docs}>
              {noteFlags.map((c) => (
                <li key={c.id}>
                  <a href={c.url} target="_blank" rel="noopener noreferrer"><img src={c.url} alt="" className={styles.thumb} /></a>
                  <span>
                    {c.slot.replace(/_/g, " ")}: {(c.meta_flags ?? []).map((f) => FLAG_TEXT[f] ?? f).join("; ")}
                    {c.meta_software ? ` (${c.meta_software})` : ""}
                  </span>
                </li>
              ))}
            </ul>
            <p className={styles.muted}>
              Editing apps are common for honest touch-ups such as brightness, and Content Credentials can also come from genuine cameras. Treat these as reasons to look closely, not proof.
            </p>
          </>
        )}
      </div>

      <div>
        <h4>Ownership documents</h4>
        {ev.docs.isLoading ? <Skeleton style={{ height: 40 }} /> : docs.length === 0 ? (
          <p className={styles.muted}>No documents were uploaded.</p>
        ) : (
          <ul className={styles.docs}>
            {docs.map((d) => (
              <li key={d.id}>
                <FileText size={16} /> {docLabel(d.doc_type)} <small>{day(d.created_at)}</small>
                <Button variant="outline" size="sm" onClick={() => void openDoc(d.storage_path)}>Open <ExternalLink size={13} /></Button>
              </li>
            ))}
          </ul>
        )}
        <p className={styles.muted}>Links expire after two minutes. Compare the title document number above with the number printed on the document.</p>
      </div>

      <div className={styles.decide}>
        {docs.length > 0 && (
          <label className={styles.check}><input type="checkbox" checked={checkedDocs} onChange={(e) => setCheckedDocs(e.target.checked)} /> I have reviewed the ownership documents.</label>
        )}
        {strongCount > 0 && (
          <label className={styles.check}><input type="checkbox" checked={checkedPhotos} onChange={(e) => setCheckedPhotos(e.target.checked)} /> I opened the photos with AI markers and I am satisfied they show the real property.</label>
        )}
        {flagged && (
          <label className={styles.check}><input type="checkbox" checked={checkedDup} onChange={(e) => setCheckedDup(e.target.checked)} /> I checked and this is not a duplicate of the listing above.</label>
        )}
        {flagged && (
          <label className={styles.field}><span>Note on the duplicate check (optional)</span><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></label>
        )}
        <label className={styles.field}>
          <span>Reason for rejecting (shown to the owner)</span>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} placeholder="For example: the C of O number does not match the uploaded document." />
        </label>
        <div className={styles.buttons}>
          <Button onClick={() => void approve()} disabled={busy} className={styles.approve}><BadgeCheck size={16} /> Approve</Button>
          <Button variant="outline" onClick={() => void reject()} disabled={busy}><XCircle size={16} /> Reject</Button>
          {listing.verification_status === "pending" && <Button variant="ghost" onClick={() => void markReview()} disabled={busy}>Mark under review</Button>}
        </div>
      </div>
    </section>
  );
}

function Queue() {
  const all = useAdminListings(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = useMemo(
    () => (all.data ?? []).filter((l) => ["pending", "under_review", "flagged_duplicate"].includes(l.verification_status))
      .sort((a, b) => (a.verification_status === "flagged_duplicate" ? -1 : 0) - (b.verification_status === "flagged_duplicate" ? -1 : 0) || +new Date(a.created_at) - +new Date(b.created_at)),
    [all.data],
  );
  const open = rows.find((r) => r.id === openId) ?? null;
  const flags = useAdminPhotoFlags(true);
  const flagMap = useMemo(() => new Map((flags.data ?? []).map((f) => [f.property_id, f] as const)), [flags.data]);

  if (all.isLoading) return <Skeleton style={{ height: 220, borderRadius: 16 }} />;
  if (all.isError) return <p className={styles.error}>Couldn't load the queue. Make sure you are signed in as an administrator.</p>;
  return (
    <div className={styles.stack}>
      {open && <ReviewDetail key={open.id} listing={open} onClose={() => setOpenId(null)} />}
      {rows.length === 0 ? (
        <div className={styles.empty}><BadgeCheck size={28} /><p>Nothing is waiting for review.</p></div>
      ) : (
        <ul className={styles.rows}>
          {rows.map((l) => (
            <li key={l.id} className={styles.row}>
              {l.images?.[0] ? <img src={l.images[0]} alt="" className={styles.thumb} /> : <div className={styles.thumb} />}
              <div className={styles.rowMain}>
                <strong>{l.title}</strong>
                <span className={styles.muted}>{l.registration_id} · {l.address}, {l.city} · submitted {day(l.created_at)}</span>
              </div>
              <span className={`${styles.pill} ${l.verification_status === "flagged_duplicate" ? styles.bad : styles.wait}`}>{VERIFY_LABEL[l.verification_status]}</span>
              {(flagMap.get(l.id)?.strong_flags ?? 0) > 0 && <span className={`${styles.pill} ${styles.bad}`}>AI marker in photos</span>}
              <Button size="sm" variant="outline" onClick={() => setOpenId(l.id)}>Review</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Reports */

function Reports() {
  const reports = useAdminReports(true);
  const complaints = useAdminComplaints(true);
  const contacts = useAdminContactMessages(true);
  const requests = useAdminPropertyRequests(true);
  const { run } = useAdminActions();
  return (
    <div className={styles.stack}>
      <section className={styles.card}>
        <h3>Contact messages</h3>
        {contacts.isLoading ? <Skeleton style={{ height: 80 }} /> : (contacts.data ?? []).length === 0 ? <p className={styles.muted}>No messages yet.</p> : (
          <ul className={styles.rows}>
            {(contacts.data ?? []).map((c) => (
              <li key={c.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <strong>{c.name} · {c.topic.replace(/_/g, " ")}</strong>
                  <span className={styles.muted}>{c.email}{c.phone ? ` · ${c.phone}` : ""} · {day(c.created_at)}</span>
                  <span>{c.message}</span>
                </div>
                <Select value={c.status} onValueChange={(v) => void run(`/rest/v1/contact_messages?id=eq.${c.id}`, { status: v }, "Message updated.")}>
                  <SelectTrigger className={styles.smallSelect}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["new", "read", "answered", "spam"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className={styles.card}>
        <h3>Property requests</h3>
        {requests.isLoading ? <Skeleton style={{ height: 80 }} /> : (requests.data ?? []).length === 0 ? <p className={styles.muted}>No requests yet.</p> : (
          <ul className={styles.rows}>
            {(requests.data ?? []).map((q) => {
              const digits = (q.phone ?? "").replace(/\D/g, "");
              const wa = digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
              return (
                <li key={q.id} className={styles.row}>
                  <div className={styles.rowMain}>
                    <strong>{q.want} · {q.category ?? "any type"} · {q.location}</strong>
                    <span>
                      Budget {q.budget_min ? `${formatNaira(Number(q.budget_min))} to ` : "up to "}{formatNaira(Number(q.budget_max))}
                      {q.bedrooms ? ` · ${q.bedrooms}+ bedrooms` : ""}
                    </span>
                    {q.note && <span>{q.note}</span>}
                    <span className={styles.muted}>{q.name}{q.phone ? ` · ${q.phone}` : ""}{q.email ? ` · ${q.email}` : ""} · {day(q.created_at)}</span>
                    {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">Message {q.name} on WhatsApp</a>}
                  </div>
                  <Select value={q.status} onValueChange={(v) => void run(`/rest/v1/property_requests?id=eq.${q.id}`, { status: v }, "Request updated.")}>
                    <SelectTrigger className={styles.smallSelect}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["new", "contacted", "closed"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className={styles.card}>
        <h3>Listing reports</h3>
        {reports.isLoading ? <Skeleton style={{ height: 80 }} /> : (reports.data ?? []).length === 0 ? <p className={styles.muted}>No reports yet.</p> : (
          <ul className={styles.rows}>
            {(reports.data ?? []).map((r) => (
              <li key={r.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <strong>{REASON_TEXT[r.reason] ?? r.reason}</strong>
                  <span className={styles.muted}>
                    {r.properties ? <Link to={`/property/${r.properties.slug}`}>{r.properties.title} ({r.properties.registration_id})</Link> : "Listing removed"} · {day(r.created_at)}
                  </span>
                  {r.details && <span>{r.details}</span>}
                </div>
                <span className={`${styles.pill} ${r.status === "open" ? styles.wait : styles.good}`}>{r.status}</span>
                {r.status === "open" && (
                  <div className={styles.buttons}>
                    <Button size="sm" variant="outline" onClick={() => void run(`/rest/v1/listing_reports?id=eq.${r.id}`, { status: "reviewed" }, "Marked as reviewed.")}>Reviewed</Button>
                    <Button size="sm" variant="ghost" onClick={() => void run(`/rest/v1/listing_reports?id=eq.${r.id}`, { status: "dismissed" }, "Report dismissed.")}>Dismiss</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.card}>
        <h3>Complaints</h3>
        {complaints.isLoading ? <Skeleton style={{ height: 80 }} /> : (complaints.data ?? []).length === 0 ? <p className={styles.muted}>No complaints yet.</p> : (
          <ul className={styles.rows}>
            {(complaints.data ?? []).map((c) => (
              <li key={c.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <strong>{c.subject}</strong>
                  <span>{c.body}</span>
                  <span className={styles.muted}>{day(c.created_at)}</span>
                </div>
                <Select value={c.status} onValueChange={(v) => void run(`/rest/v1/complaints?id=eq.${c.id}`, { status: v }, "Complaint updated.")}>
                  <SelectTrigger className={styles.smallSelect}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["open", "resolved", "dismissed"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------ All listings */

function AllListings() {
  const all = useAdminListings(true);
  const { run } = useAdminActions();
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (all.data ?? []).filter((l) => !t || `${l.title} ${l.registration_id} ${l.address} ${l.city} ${l.title_doc_number ?? ""}`.toLowerCase().includes(t));
  }, [all.data, q]);
  if (all.isLoading) return <Skeleton style={{ height: 220, borderRadius: 16 }} />;
  if (all.isError) return <p className={styles.error}>Couldn't load listings.</p>;
  return (
    <div className={styles.stack}>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title, registration ID, address or title document number" />
      <ul className={styles.rows}>
        {rows.slice(0, 200).map((l) => (
          <li key={l.id} className={styles.row}>
            {l.images?.[0] ? <img src={l.images[0]} alt="" className={styles.thumb} /> : <div className={styles.thumb} />}
            <div className={styles.rowMain}>
              <strong>{l.title}</strong>
              <span className={styles.muted}>{l.registration_id} · {l.city} · {formatNaira(Number(l.price))} · {VERIFY_LABEL[l.verification_status] ?? l.verification_status}</span>
            </div>
            <Select value={l.status} onValueChange={(v) => void run(`/rest/v1/properties?id=eq.${l.id}`, { status: v }, `Marked as ${v}.`)}>
              <SelectTrigger className={styles.smallSelect}><SelectValue /></SelectTrigger>
              <SelectContent>
                {["available", "rented", "sold", "withdrawn"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button asChild size="sm" variant="ghost"><Link to={`/property/${l.slug}`}>View</Link></Button>
          </li>
        ))}
      </ul>
      {rows.length > 200 && <p className={styles.muted}>Showing the first 200 matches. Narrow the search to see more.</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ Users */

function Users() {
  const profiles = useAdminProfiles(true);
  const { run, adminId } = useAdminActions();
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (profiles.data ?? []).filter((p: AdminProfile) => !t || `${p.full_name} ${p.company ?? ""} ${p.phone ?? ""} ${p.role}`.toLowerCase().includes(t));
  }, [profiles.data, q]);
  if (profiles.isLoading) return <Skeleton style={{ height: 220, borderRadius: 16 }} />;
  if (profiles.isError) return <p className={styles.error}>Couldn't load users.</p>;
  return (
    <div className={styles.stack}>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, company, phone or role" />
      <ul className={styles.rows}>
        {rows.map((p) => (
          <li key={p.id} className={styles.row}>
            <div className={styles.rowMain}>
              <strong>{p.full_name || "No name"}</strong>
              <span className={styles.muted}>{p.role}{p.company ? ` · ${p.company}` : ""}{p.phone ? ` · ${p.phone}` : ""} · joined {day(p.created_at)}</span>
            </div>
            {p.is_suspended && <span className={`${styles.pill} ${styles.bad}`}>Suspended</span>}
            <Button
              size="sm"
              variant="outline"
              disabled={p.id === adminId || p.role === "admin"}
              onClick={() => void run(`/rest/v1/profiles?id=eq.${p.id}`, { is_suspended: !p.is_suspended }, p.is_suspended ? "Account restored." : "Account suspended.")}
            >
              {p.is_suspended ? "Restore" : "Suspend"}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --------------------------------------------------------------- Activity */

function Activity() {
  const logs = useAdminActivity(true);
  if (logs.isLoading) return <Skeleton style={{ height: 220, borderRadius: 16 }} />;
  if (logs.isError) return <p className={styles.error}>Couldn't load the activity log.</p>;
  return (
    <ul className={styles.rows}>
      {(logs.data ?? []).map((a) => (
        <li key={a.id} className={styles.row}>
          <div className={styles.rowMain}>
            <strong>{a.action.replace(/_/g, " ")}</strong>
            <span className={styles.muted}>
              {a.entity_type ?? ""} {a.details && typeof a.details.registration_id === "string" ? a.details.registration_id : ""}
              {a.details && a.details.verification_to ? ` · ${String(a.details.verification_from)} to ${String(a.details.verification_to)}` : ""}
              {a.details && a.details.status_to ? ` · ${String(a.details.status_from)} to ${String(a.details.status_to)}` : ""}
            </span>
          </div>
          <small className={styles.muted}>{new Date(a.created_at).toLocaleString("en-NG")}</small>
        </li>
      ))}
    </ul>
  );
}

export const AdminConsole = ({ tab }: { tab: AdminTab }) => {
  switch (tab) {
    case "overview": return <Overview />;
    case "queue": return <Queue />;
    case "reports": return <Reports />;
    case "listings": return <AllListings />;
    case "users": return <Users />;
    default: return <Activity />;
  }
};

