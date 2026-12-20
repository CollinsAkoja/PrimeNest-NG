import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Info, Pencil, Plus } from "lucide-react";
import { Button } from "./Button";
import { Badge } from "./Badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./Dialog";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { supabaseRest } from "../helpers/supabaseRest";
import { formatNaira } from "../helpers/formatNaira";
import { CATEGORY_LABEL, LISTING_LABEL, PRICE_SUFFIX } from "../helpers/propertyMapper";
import { verificationInfo } from "../helpers/verificationInfo";
import type { ListingRow } from "../helpers/useMyListings";
import type { OwnerStats } from "../helpers/useOwnerStats";
import styles from "./DashboardListings.module.css";

const STATUS_OPTIONS = [
  { value: "available", label: "Available" },
  { value: "rented", label: "Rented" },
  { value: "sold", label: "Sold" },
  { value: "withdrawn", label: "Withdrawn" },
];

export const DashboardListings = ({ listings, stats }: { listings: ListingRow[]; stats: OwnerStats | undefined }) => {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<{ listing: ListingRow; next: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const counts = new Map((stats?.per_property ?? []).map((p) => [p.id, p]));

  const apply = async (listing: ListingRow, next: string) => {
    setSaving(true);
    try {
      const token = await getToken();
      const rows = await supabaseRest<{ status: string }[]>(`/rest/v1/properties?id=eq.${listing.id}&select=status`, {
        method: "PATCH", token, body: { status: next }, prefer: "return=representation",
      });
      if (!rows[0]) throw new Error("You can't change this listing.");
      await queryClient.invalidateQueries({ queryKey: ["my-listings"] });
      void queryClient.invalidateQueries({ queryKey: ["property"] });
      toast.success(`Marked as ${next}.`);
    } catch (err) {
      const m = err instanceof Error ? err.message : "";
      toast.error(/RELIST_BLOCKED/.test(m) ? "A sold or rented property can't be made available again without an administrator." : "Couldn't update the status. Please try again.");
    } finally {
      setSaving(false);
      setPending(null);
    }
  };

  const change = (listing: ListingRow, next: string) => {
    if (next === listing.status) return;
    if (next === "sold" || next === "rented") setPending({ listing, next });
    else void apply(listing, next);
  };

  if (listings.length === 0) {
    return (
      <div className={styles.empty}>
        <p>You haven't listed a property yet.</p>
        <Button asChild shape="pill"><Link to="/list-property"><Plus size={16} /> List a property</Link></Button>
      </div>
    );
  }

  return (
    <>
      <ul className={styles.list}>
        {listings.map((l) => {
          const v = verificationInfo(l.verification_status);
          const c = counts.get(l.id);
          const publicNow = l.verification_status === "verified" && l.status === "available";
          const locked = l.status === "sold" || l.status === "rented";
          return (
            <li key={l.id} className={styles.item}>
              <img src={l.images[0]} alt="" className={styles.thumb} loading="lazy" />
              <div className={styles.main}>
                <div className={styles.titleRow}>
                  <h3>{l.title}</h3>
                  <span className={`${styles.pill} ${styles[`tone_${v.tone}`]}`}>{v.label}</span>
                </div>
                <p className={styles.meta}>
                  {l.registration_id} · {[l.neighbourhood, l.city].filter(Boolean).join(", ")} · {LISTING_LABEL[l.listing_type]} · {CATEGORY_LABEL[l.category]}
                </p>
                <p className={styles.price}>{formatNaira(Number(l.price))}{PRICE_SUFFIX[l.listing_type]}</p>
                <p className={styles.numbers}>
                  {(c?.views ?? l.view_count)} views · {c?.inquiries ?? 0} inquiries · {c?.inspections ?? 0} inspections · {c?.favourites ?? 0} saves
                </p>
                {l.verification_status === "rejected" && l.rejection_reason && (
                  <p className={styles.reason}><Info size={14} /> Reason: {l.rejection_reason}</p>
                )}
                {l.verification_status !== "verified" && v.hint && <p className={styles.hint}>{v.hint}</p>}
                {l.verification_status === "verified" && !publicNow && <p className={styles.hint}>Not shown to the public while its status is {l.status}.</p>}
              </div>
              <div className={styles.actions}>
                <Select value={l.status} onValueChange={(next) => change(l, next)} disabled={saving}>
                  <SelectTrigger aria-label="Availability"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <div className={styles.buttons}>
                  <Button asChild variant="outline" size="sm" shape="pill"><Link to={`/list-property?edit=${l.id}`}><Pencil size={14} /> Edit</Link></Button>
                  {publicNow && (
                    <Button asChild variant="ghost" size="sm" shape="pill"><Link to={`/property/${l.slug}`}><ExternalLink size={14} /> View</Link></Button>
                  )}
                </div>
                {locked && <Badge variant="outline">Locked: only an admin can relist</Badge>}
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog open={Boolean(pending)} onOpenChange={(o) => { if (!o && !saving) setPending(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark as {pending?.next}?</DialogTitle>
            <DialogDescription>
              Once a property is {pending?.next}, it can't be made available again without an administrator. This protects buyers from stale or duplicate listings.
            </DialogDescription>
          </DialogHeader>
          <div className={styles.confirm}>
            <Button variant="outline" shape="pill" disabled={saving} onClick={() => setPending(null)}>Cancel</Button>
            <Button shape="pill" disabled={saving} onClick={() => pending && apply(pending.listing, pending.next)}>
              {saving ? "Saving..." : `Yes, mark as ${pending?.next}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

