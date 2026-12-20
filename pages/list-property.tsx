import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BadgeCheck, Building2, CheckCircle2, ShieldAlert, UserRound } from "lucide-react";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { SignInPrompt } from "../components/SignInPrompt";
import { ListingForm, type SubmitResult } from "../components/ListingForm";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { useMyListings } from "../helpers/useMyListings";
import { supabaseRest } from "../helpers/supabaseRest";
import styles from "./list-property.module.css";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ListPropertyPage() {
  const [params] = useSearchParams();
  const editId = params.get("edit");
  const { user, profile, loading, getToken, refreshProfile } = useAuth();
  const listings = useMyListings();
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [upgrading, setUpgrading] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const role = profile?.role;
  const canList = role === "agent" || role === "owner" || role === "admin";

  const upgrade = async (as: "agent" | "owner") => {
    setUpgrading(true);
    try {
      const token = await getToken();
      await supabaseRest("/rest/v1/rpc/become_lister", { method: "POST", token, body: { p_role: as } });
      await refreshProfile();
      toast.success(`Your account is now an ${as} account.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't update your account.");
    } finally {
      setUpgrading(false);
    }
  };

  const editing = editId && UUID.test(editId) ? listings.data?.find((l) => l.id === editId) ?? null : null;

  let body;
  if (loading || (user && !profile)) {
    body = <Skeleton style={{ height: 320, borderRadius: 16 }} />;
  } else if (!user) {
    body = (
      <div className={styles.gate}>
        <SignInPrompt reason="Log in or create a free account to list a property. Agents and owners both start here." />
      </div>
    );
  } else if (!canList) {
    body = (
      <div className={styles.gate}>
        <h2>How will you list?</h2>
        <p>Choose the account type that fits you. You can then submit properties for verification.</p>
        <div className={styles.choices}>
          <button type="button" disabled={upgrading} onClick={() => upgrade("owner")}>
            <UserRound size={22} />
            <strong>I own the property</strong>
            <small>Selling or letting my own home or land</small>
          </button>
          <button type="button" disabled={upgrading} onClick={() => upgrade("agent")}>
            <Building2 size={22} />
            <strong>I'm an agent</strong>
            <small>Listing properties for clients</small>
          </button>
        </div>
      </div>
    );
  } else if (result) {
    const flagged = result.verification_status === "flagged_duplicate";
    body = (
      <div className={styles.done}>
        {flagged ? <ShieldAlert size={44} className={styles.warn} /> : <CheckCircle2 size={44} />}
        <h2>
          {result.mode === "created"
            ? flagged ? "Submitted, but flagged for review" : "Submitted for verification"
            : "Changes saved"}
        </h2>
        <p className={styles.reg}>
          Registration ID <strong>{result.registration_id}</strong>
        </p>
        <p>
          {flagged
            ? "This property looks similar to one already on PrimeNest, so an administrator will compare the two before anything goes public."
            : result.mode === "updated" && result.needsReverification
              ? "You changed the address or map pin, so the listing is back in review and hidden until it is approved again."
              : "Our team will check the details and documents. You can follow the status on your dashboard."}
        </p>
        {result.docsFailed && <p className={styles.warn}>Some documents didn't upload. Open the listing from your dashboard to attach them again.</p>}
        <div className={styles.doneActions}>
          <Button asChild shape="pill"><Link to="/dashboard">Go to dashboard</Link></Button>
          {result.mode === "created" && (
            <Button variant="outline" shape="pill" onClick={() => { setResult(null); setFormKey((k) => k + 1); }}>List another property</Button>
          )}
        </div>
      </div>
    );
  } else if (editId && (listings.isLoading || (!editing && listings.isFetching))) {
    body = <Skeleton style={{ height: 320, borderRadius: 16 }} />;
  } else if (editId && !editing) {
    body = (
      <div className={styles.gate}>
        <h2>Listing not found</h2>
        <p>That listing doesn't exist or belongs to another account.</p>
        <Button asChild shape="pill"><Link to="/dashboard">Back to dashboard</Link></Button>
      </div>
    );
  } else {
    body = <ListingForm key={`${editId ?? "new"}-${formKey}`} editing={editing} onDone={setResult} />;
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>{editId ? "Edit listing" : "List a property"}</h1>
        {!editId && (
          <p>
            <BadgeCheck size={16} /> Every listing is verified against its documents, GPS location and address before it goes public.
          </p>
        )}
      </header>
      {body}
    </div>
  );
}

