import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Activity, BarChart3, Building2, ClipboardCheck, Flag, ShieldCheck, Users } from "lucide-react";
import { Skeleton } from "../components/Skeleton";
import { AdminConsole, type AdminTab } from "../components/AdminConsole";
import { useAuth } from "../helpers/useAuth";
import { useAdminOverview } from "../helpers/useAdminData";
import styles from "./admin.module.css";

export default function AdminPage() {
  const { user, profile, loading } = useAuth();
  const [tab, setTab] = useState<AdminTab>("queue");
  const isAdmin = profile?.role === "admin";
  const overview = useAdminOverview(isAdmin);

  if (loading || (user && !profile)) return <div className={styles.page}><Skeleton style={{ height: 260, borderRadius: 16 }} /></div>;
  if (!user) return <Navigate to="/login?next=%2Fadmin" replace />;

  // This is only a convenience. The database rejects every admin action from a non-admin account.
  if (!isAdmin) {
    return (
      <div className={styles.page}>
        <div className={styles.gate}>
          <ShieldCheck size={32} />
          <h1>Administrators only</h1>
          <p>This area is for the PrimeNest review team.</p>
        </div>
      </div>
    );
  }

  const o = overview.data;
  const waiting = o ? (o.listings_by_verification.pending ?? 0) + (o.listings_by_verification.under_review ?? 0) + (o.listings_by_verification.flagged_duplicate ?? 0) : 0;
  const reports = o ? o.open_reports + o.open_complaints : 0;

  const tabs: [AdminTab, string, typeof BarChart3, number][] = [
    ["queue", "Review queue", ClipboardCheck, waiting],
    ["overview", "Overview", BarChart3, 0],
    ["reports", "Reports and complaints", Flag, reports],
    ["listings", "All listings", Building2, 0],
    ["users", "Users", Users, 0],
    ["activity", "Activity log", Activity, 0],
  ];

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>Admin</h1>
        <p>Review new listings, check documents, and handle reports.</p>
      </header>
      <div className={styles.tabs} role="tablist">
        {tabs.map(([id, label, Icon, badge]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`${styles.tab} ${tab === id ? styles.tabActive : ""}`} onClick={() => setTab(id)}>
            <Icon size={16} /> {label}
            {badge > 0 && <span className={styles.badge}>{badge}</span>}
          </button>
        ))}
      </div>
      <AdminConsole tab={tab} />
    </div>
  );
}

