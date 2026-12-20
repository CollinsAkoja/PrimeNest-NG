import { Link } from "react-router-dom";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarCheck, Eye, Heart, Home, Hourglass, Mail } from "lucide-react";
import { Skeleton } from "./Skeleton";
import { CountUp } from "./CountUp";
import type { ListingRow } from "../helpers/useMyListings";
import type { OwnerStats } from "../helpers/useOwnerStats";
import type { ListingInquiry, ListingInspection } from "../helpers/useListingRequests";
import styles from "./DashboardOverview.module.css";

type Props = {
  listings: ListingRow[];
  stats: OwnerStats | undefined;
  statsLoading: boolean;
  inquiries: ListingInquiry[];
  inspections: ListingInspection[];
  titles: Record<string, string>;
};

const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });

export const DashboardOverview = ({ listings, stats, statsLoading, inquiries, inspections, titles }: Props) => {
  const live = listings.filter((l) => l.verification_status === "verified" && l.status === "available").length;
  const waiting = listings.filter((l) => ["pending", "under_review", "flagged_duplicate"].includes(l.verification_status)).length;
  const views = stats?.per_property.reduce((s, p) => s + p.views, 0) ?? 0;
  const saves = stats?.per_property.reduce((s, p) => s + p.favourites, 0) ?? 0;

  const cards = [
    { label: "Total listings", value: listings.length, icon: Home },
    { label: "Live now", value: live, icon: Home },
    { label: "Awaiting approval", value: waiting, icon: Hourglass },
    { label: "Views", value: views, icon: Eye },
    { label: "Inquiries", value: inquiries.length, icon: Mail },
    { label: "Inspections", value: inspections.length, icon: CalendarCheck },
    { label: "Saved by buyers", value: saves, icon: Heart },
  ];

  const daily = (stats?.inquiries_by_day ?? []).map((d) => ({ day: shortDay(d.day), count: d.count }));
  const top = (stats?.per_property ?? []).slice(0, 5).map((p) => ({ name: p.title.length > 22 ? p.title.slice(0, 21) + "..." : p.title, views: p.views, inquiries: p.inquiries }));

  const activity = [
    ...inquiries.slice(0, 6).map((i) => ({ at: i.created_at, text: `${i.name} sent an inquiry about ${titles[i.property_id] ?? "a listing"}`, kind: "inquiry" })),
    ...inspections.slice(0, 6).map((i) => ({ at: i.created_at, text: `Inspection requested for ${titles[i.property_id] ?? "a listing"}`, kind: "inspection" })),
  ]
    .sort((a, b) => +new Date(b.at) - +new Date(a.at))
    .slice(0, 6);

  return (
    <div className={styles.wrap}>
      <div className={styles.cards}>
        {cards.map((c) => (
          <div key={c.label} className={styles.card}>
            <span className={styles.icon}><c.icon size={18} /></span>
            <strong><CountUp text={String(c.value)} /></strong>
            <small>{c.label}</small>
          </div>
        ))}
      </div>

      <div className={styles.charts}>
        <section className={styles.panel}>
          <h3>Inquiries, last 30 days</h3>
          {statsLoading ? (
            <Skeleton style={{ height: 220, borderRadius: 12 }} />
          ) : (
            <div className={styles.chart}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} interval={6} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="count" name="Inquiries" stroke="var(--accent)" fill="var(--gold-soft)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
        <section className={styles.panel}>
          <h3>Top listings by views</h3>
          {statsLoading ? (
            <Skeleton style={{ height: 220, borderRadius: 12 }} />
          ) : top.length === 0 ? (
            <p className={styles.empty}>Numbers appear once your listings are live.</p>
          ) : (
            <div className={styles.chart}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={top} layout="vertical" margin={{ left: 0, right: 12 }}>
                  <CartesianGrid stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Bar dataKey="views" name="Views" fill="var(--primary)" radius={[0, 6, 6, 0]} />
                  <Bar dataKey="inquiries" name="Inquiries" fill="var(--accent)" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <section className={styles.panel}>
        <h3>Recent activity</h3>
        {activity.length === 0 ? (
          <p className={styles.empty}>
            No activity yet. {listings.length === 0 ? <Link to="/list-property">List your first property</Link> : "Inquiries and inspection requests will show up here."}
          </p>
        ) : (
          <ul className={styles.activity}>
            {activity.map((a, i) => (
              <li key={i}>
                <span className={a.kind === "inquiry" ? styles.dotMail : styles.dotCal} />
                <div>
                  <p>{a.text}</p>
                  <small>{new Date(a.at).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

