import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Building2, UserRound } from "lucide-react";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { supabaseRest } from "../helpers/supabaseRest";
import styles from "./agents.module.css";

type AgentRow = { id: string; full_name: string; company: string | null; avatar_url: string | null; listing_count: number };

const safeAvatar = (url: string | null) => (url && /^https:\/\//i.test(url) ? url : null);

export default function AgentsPage() {
  const agents = useQuery({
    queryKey: ["public-agents"],
    queryFn: () => supabaseRest<AgentRow[]>("/rest/v1/rpc/public_agents", { method: "POST", body: {} }),
  });

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>Find an agent</h1>
        <p>Agents and owners with verified, available listings on PrimeNest. To reach one, open their listing and send an inquiry.</p>
      </header>

      {agents.isLoading ? (
        <div className={styles.grid}>{[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 150, borderRadius: 16 }} />)}</div>
      ) : agents.isError ? (
        <p className={styles.error}>Couldn't load agents. Please refresh the page.</p>
      ) : (agents.data ?? []).length === 0 ? (
        <div className={styles.empty}>
          <UserRound size={32} />
          <p>No agents have verified listings yet. Check back soon, or browse properties directly.</p>
          <Button asChild shape="pill"><Link to="/properties">Browse properties</Link></Button>
        </div>
      ) : (
        <ul className={styles.grid}>
          {(agents.data ?? []).map((a) => {
            const photo = safeAvatar(a.avatar_url);
            return (
              <li key={a.id} className={styles.card}>
                {photo ? <img src={photo} alt="" className={styles.avatar} referrerPolicy="no-referrer" /> : <span className={styles.avatar}>{a.full_name.slice(0, 1).toUpperCase()}</span>}
                <strong>{a.full_name}</strong>
                {a.company && <span className={styles.company}>{a.company}</span>}
                <span className={styles.count}><Building2 size={14} /> {a.listing_count} verified listing{Number(a.listing_count) === 1 ? "" : "s"}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

