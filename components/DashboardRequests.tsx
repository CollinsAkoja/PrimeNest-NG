import { useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Mail, MessageCircle, Phone } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { supabaseRest } from "../helpers/supabaseRest";
import type { ListingInquiry, ListingInspection, RequestStatus } from "../helpers/useListingRequests";
import styles from "./DashboardRequests.module.css";

const STATUSES: { value: RequestStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "scheduled", label: "Scheduled" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const when = (iso: string) => new Date(iso).toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const digits = (p: string) => p.replace(/\D/g, "");

export const DashboardRequests = ({
  inquiries,
  inspections,
  titles,
}: {
  inquiries: ListingInquiry[];
  inspections: ListingInspection[];
  titles: Record<string, string>;
}) => {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  const setStatus = async (table: "inquiries" | "inspection_requests", id: string, status: RequestStatus) => {
    try {
      const token = await getToken();
      const rows = await supabaseRest<{ id: string }[]>(`/rest/v1/${table}?id=eq.${id}&select=id`, {
        method: "PATCH", token, body: { status }, prefer: "return=representation",
      });
      if (!rows[0]) throw new Error("not allowed");
      await queryClient.invalidateQueries({ queryKey: ["listing-requests"] });
    } catch {
      toast.error("Couldn't update the status. Please try again.");
    }
  };

  if (inquiries.length === 0 && inspections.length === 0) {
    return <div className={styles.empty}><p>Inquiries and inspection requests from buyers will appear here.</p></div>;
  }

  const select = (value: RequestStatus, onChange: (v: RequestStatus) => void) => (
    <Select value={value} onValueChange={(v) => onChange(v as RequestStatus)}>
      <SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger>
      <SelectContent>{STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
    </Select>
  );

  return (
    <div className={styles.wrap}>
      {inspections.length > 0 && (
        <section>
          <h3><CalendarCheck size={18} /> Inspection requests</h3>
          <ul className={styles.list}>
            {inspections.map((i) => (
              <li key={i.id} className={styles.item}>
                <div className={styles.body}>
                  <strong>{titles[i.property_id] ?? "Listing"}</strong>
                  <p className={styles.when}>Wants to visit {when(i.preferred_at)}</p>
                  {i.note && <p className={styles.text}>{i.note}</p>}
                  <small>Requested {when(i.created_at)}</small>
                </div>
                <div className={styles.side}>{select(i.status, (v) => setStatus("inspection_requests", i.id, v))}</div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {inquiries.length > 0 && (
        <section>
          <h3><Mail size={18} /> Inquiries</h3>
          <ul className={styles.list}>
            {inquiries.map((i) => (
              <li key={i.id} className={styles.item}>
                <div className={styles.body}>
                  <strong>{i.name}</strong> <span className={styles.about}>about {titles[i.property_id] ?? "a listing"}</span>
                  <p className={styles.text}>{i.message}</p>
                  <div className={styles.contact}>
                    <a href={`mailto:${i.email}`}><Mail size={14} /> {i.email}</a>
                    {i.phone && digits(i.phone).length >= 8 && (
                      <>
                        <a href={`tel:${i.phone.replace(/[^\d+]/g, "")}`}><Phone size={14} /> {i.phone}</a>
                        <a href={`https://wa.me/${digits(i.phone)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> WhatsApp</a>
                      </>
                    )}
                  </div>
                  <small>{when(i.created_at)}</small>
                </div>
                <div className={styles.side}>{select(i.status, (v) => setStatus("inquiries", i.id, v))}</div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

