import { Link } from "react-router-dom";
import { usePublicAgents } from "../helpers/usePublicAgents";
import styles from "./AgentLink.module.css";

/** Links a listing to its agent's page. It renders nothing when the lister is an owner, not an agent. */
export const AgentLink = ({ ownerId }: { ownerId?: string | null }) => {
  const agents = usePublicAgents();
  const agent = ownerId ? (agents.data ?? []).find((a) => a.id === ownerId) : undefined;
  if (!agent) return null;
  return (
    <Link to={`/agents/${agent.id}`} className={styles.link}>
      Listed by {agent.full_name}{agent.company ? `, ${agent.company}` : ""}. See their {agent.listing_count} available listing{Number(agent.listing_count) === 1 ? "" : "s"}
    </Link>
  );
};

