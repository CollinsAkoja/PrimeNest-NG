import { Link } from "react-router-dom";
import { Building2, UserRound } from "lucide-react";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { safeAvatar, usePublicAgents } from "../helpers/usePublicAgents";
import styles from "./agents.module.css";

export default function AgentsPage() {
  const agents = usePublicAgents();

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>Available agents</h1>
        <p>Agents with verified, available listings on PrimeNest. Open an agent to see their listings, then send an inquiry from the listing.</p>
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
                <Link to={`/agents/${a.id}`} className={styles.cardLink} aria-label={`See listings by ${a.full_name}`}>
                  {photo ? <img src={photo} alt="" className={styles.avatar} referrerPolicy="no-referrer" /> : <span className={styles.avatar}>{a.full_name.slice(0, 1).toUpperCase()}</span>}
                  <strong>{a.full_name}</strong>
                  {a.company && <span className={styles.company}>{a.company}</span>}
                  <span className={styles.count}><Building2 size={14} /> {a.listing_count} available listing{Number(a.listing_count) === 1 ? "" : "s"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

