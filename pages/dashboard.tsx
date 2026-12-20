import { useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { BarChart3, Building2, Inbox, Plus } from "lucide-react";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { DashboardOverview } from "../components/DashboardOverview";
import { DashboardListings } from "../components/DashboardListings";
import { DashboardRequests } from "../components/DashboardRequests";
import { useAuth } from "../helpers/useAuth";
import { useMyListings } from "../helpers/useMyListings";
import { useOwnerStats } from "../helpers/useOwnerStats";
import { useListingRequests } from "../helpers/useListingRequests";
import styles from "./dashboard.module.css";

type Tab = "overview" | "listings" | "requests";

export default function DashboardPage() {
  const { user, profile, loading } = useAuth();
  const [tab, setTab] = useState<Tab>("overview");
  const canList = profile?.role === "agent" || profile?.role === "owner" || profile?.role === "admin";

  const listings = useMyListings();
  const stats = useOwnerStats(canList);
  const ids = useMemo(() => (listings.data ?? []).map((l) => l.id), [listings.data]);
  const requests = useListingRequests(ids);
  const titles = useMemo(() => Object.fromEntries((listings.data ?? []).map((l) => [l.id, l.title])), [listings.data]);

  if (loading || (user && !profile)) return <div className={styles.page}><Skeleton style={{ height: 260, borderRadius: 16 }} /></div>;
  if (!user) return <Navigate to="/login?next=%2Fdashboard" replace />;

  if (!canList) {
    return (
      <div className={styles.page}>
        <div className={styles.gate}>
          <Building2 size={32} />
          <h1>Agent and owner dashboard</h1>
          <p>Switch to an agent or owner account to list properties and track inquiries.</p>
          <Button asChild shape="pill"><Link to="/list-property">Get started</Link></Button>
        </div>
      </div>
    );
  }

  const inquiries = requests.data?.inquiries ?? [];
  const inspections = requests.data?.inspections ?? [];
  const newCount = inquiries.filter((i) => i.status === "new").length + inspections.filter((i) => i.status === "new").length;

  const tabs: [Tab, string, typeof BarChart3, number][] = [
    ["overview", "Overview", BarChart3, 0],
    ["listings", "My listings", Building2, 0],
    ["requests", "Inquiries and inspections", Inbox, newCount],
  ];

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1>Dashboard</h1>
          <p>Welcome back{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}. Manage your listings and follow up with buyers.</p>
        </div>
        <Button asChild shape="pill" className={styles.add}>
          <Link to="/list-property"><Plus size={16} /> New listing</Link>
        </Button>
      </header>

      <div className={styles.tabs} role="tablist">
        {tabs.map(([id, label, Icon, badge]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`${styles.tab} ${tab === id ? styles.tabActive : ""}`} onClick={() => setTab(id)}>
            <Icon size={16} /> {label}
            {badge > 0 && <span className={styles.badge}>{badge}</span>}
          </button>
        ))}
      </div>

      {listings.isError ? (
        <p className={styles.error}>Couldn't load your listings. Refresh the page to try again.</p>
      ) : listings.isLoading ? (
        <Skeleton style={{ height: 260, borderRadius: 16 }} />
      ) : tab === "overview" ? (
        <DashboardOverview
          listings={listings.data ?? []}
          stats={stats.data}
          statsLoading={stats.isLoading}
          inquiries={inquiries}
          inspections={inspections}
          titles={titles}
        />
      ) : tab === "listings" ? (
        <DashboardListings listings={listings.data ?? []} stats={stats.data} />
      ) : (
        <DashboardRequests inquiries={inquiries} inspections={inspections} titles={titles} />
      )}
    </div>
  );
}

