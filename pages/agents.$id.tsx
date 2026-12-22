import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Building2, UserRound } from "lucide-react";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { PropertyCard } from "../components/PropertyCard";
import { supabaseRest } from "../helpers/supabaseRest";
import { toSummary, type PropertyRow } from "../helpers/propertyMapper";
import { UUID_PATTERN, safeAvatar, usePublicAgents } from "../helpers/usePublicAgents";
import styles from "./agents.$id.module.css";

export default function AgentPage() {
  const { id } = useParams();
  const validId = id && UUID_PATTERN.test(id) ? id : null;

  const agents = usePublicAgents();
  const agent = validId ? (agents.data ?? []).find((a) => a.id === validId) ?? null : null;

  // The database only returns listings the public may see (verified and available).
  const listings = useQuery({
    queryKey: ["agent-listings", validId],
    enabled: Boolean(agent),
    queryFn: () =>
      supabaseRest<PropertyRow[]>(
        `/rest/v1/properties?owner_id=eq.${validId}&verification_status=eq.verified&status=eq.available&select=*&order=created_at.desc&limit=60`,
      ),
  });

  const back = (
    <Link to="/agents" className={styles.back}><ArrowLeft size={16} /> All agents</Link>
  );

  if (!validId || (!agents.isLoading && !agents.isError && !agent)) {
    return (
      <div className={styles.page}>
        {back}
        <div className={styles.empty}>
          <UserRound size={32} />
          <h1>Agent not found</h1>
          <p>This agent has no available verified listings right now, or the link is not valid.</p>
          <Button asChild shape="pill"><Link to="/agents">See available agents</Link></Button>
        </div>
      </div>
    );
  }

  if (agents.isLoading) {
    return <div className={styles.page}>{back}<Skeleton style={{ height: 120, borderRadius: 16 }} /></div>;
  }

  if (agents.isError || !agent) {
    return <div className={styles.page}>{back}<p className={styles.error}>Couldn't load this agent. Please refresh the page.</p></div>;
  }

  const photo = safeAvatar(agent.avatar_url);
  const rows = listings.data ?? [];

  return (
    <div className={styles.page}>
      <title>{`${agent.full_name} | Agents | PrimeNest`}</title>
      {back}
      <header className={styles.head}>
        {photo ? <img src={photo} alt="" className={styles.avatar} referrerPolicy="no-referrer" /> : <span className={styles.avatar}>{agent.full_name.slice(0, 1).toUpperCase()}</span>}
        <div>
          <h1>{agent.full_name}</h1>
          {agent.company && <p className={styles.company}>{agent.company}</p>}
          <span className={styles.count}><Building2 size={14} /> {agent.listing_count} available listing{Number(agent.listing_count) === 1 ? "" : "s"}</span>
        </div>
      </header>
      <p className={styles.note}>To reach this agent, open a listing and use its contact buttons or send an inquiry.</p>

      {listings.isLoading ? (
        <div className={styles.grid}>{[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 320, borderRadius: 16 }} />)}</div>
      ) : listings.isError ? (
        <p className={styles.error}>Couldn't load the listings. Please refresh the page.</p>
      ) : rows.length === 0 ? (
        <p className={styles.note}>No available listings right now.</p>
      ) : (
        <div className={styles.grid}>
          {rows.map((r) => <PropertyCard key={r.id} property={toSummary(r)} layout="grid" />)}
        </div>
      )}
    </div>
  );
}

