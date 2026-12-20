import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { CalendarCheck, Heart, LogOut, Mail, UserRound } from "lucide-react";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Badge } from "../components/Badge";
import { Skeleton } from "../components/Skeleton";
import { PropertyCard } from "../components/PropertyCard";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { useSavedProperties } from "../helpers/useSavedProperties";
import { useMyActivity } from "../helpers/useMyActivity";
import { toSummary } from "../helpers/propertyMapper";
import styles from "./account.module.css";

type Tab = "saved" | "activity" | "profile";

const ROLE_LABEL: Record<string, string> = { user: "Property seeker", agent: "Agent", owner: "Property owner", admin: "Administrator" };

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AccountPage() {
  const navigate = useNavigate();
  const { user, profile, loading, signOut, updateProfile } = useAuth();
  const [tab, setTab] = useState<Tab>("saved");
  const saved = useSavedProperties();
  const activity = useMyActivity();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setPhone(profile.phone ?? "");
      setCompany(profile.company ?? "");
    }
  }, [profile]);

  if (loading) return <div className={styles.page}><Skeleton style={{ height: 240, borderRadius: 16 }} /></div>;
  if (!user) return <Navigate to="/login?next=%2Faccount" replace />;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) return toast.error("Please enter your name.");
    setSaving(true);
    try {
      await updateProfile({ full_name: fullName.trim(), phone: phone.trim() || null, company: company.trim() || null });
      toast.success("Profile saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const role = profile?.role ?? "user";
  const isLister = role === "agent" || role === "owner";
  const inquiries = activity.data?.inquiries ?? [];
  const inspections = activity.data?.inspections ?? [];

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.avatar}>{(profile?.full_name || user.email).charAt(0).toUpperCase()}</div>
        <div className={styles.headText}>
          <h1>{profile?.full_name || "My account"}</h1>
          <p>
            {user.email} <Badge variant="outline">{ROLE_LABEL[role] ?? role}</Badge>
          </p>
        </div>
        <Button
          variant="outline"
          shape="pill"
          onClick={async () => {
            await signOut();
            toast("You have been signed out.");
            navigate("/");
          }}
        >
          <LogOut size={16} /> Sign out
        </Button>
      </header>

      <div className={styles.tabs} role="tablist">
        {(
          [
            ["saved", "Saved", Heart],
            ["activity", "Inquiries and inspections", Mail],
            ["profile", "Profile", UserRound],
          ] as const
        ).map(([id, label, Icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`${styles.tab} ${tab === id ? styles.tabActive : ""}`} onClick={() => setTab(id)}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {tab === "saved" && (
        <section>
          {saved.isLoading ? (
            <div className={styles.grid}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} style={{ height: 320, borderRadius: 16 }} />
              ))}
            </div>
          ) : saved.data && saved.data.length > 0 ? (
            <div className={styles.grid}>
              {saved.data.map((r) => (
                <PropertyCard key={r.id} property={toSummary(r)} />
              ))}
            </div>
          ) : (
            <div className={styles.empty}>
              <Heart size={28} />
              <p>You haven't saved any properties yet. Tap the heart on a listing to keep it here.</p>
              <Button asChild shape="pill">
                <Link to="/properties">Browse properties</Link>
              </Button>
            </div>
          )}
        </section>
      )}

      {tab === "activity" && (
        <section className={styles.lists}>
          {activity.isLoading ? (
            <Skeleton style={{ height: 160, borderRadius: 16 }} />
          ) : inquiries.length === 0 && inspections.length === 0 ? (
            <div className={styles.empty}>
              <CalendarCheck size={28} />
              <p>Inquiries and inspection requests you send will appear here with their status.</p>
              <Button asChild shape="pill">
                <Link to="/properties">Find a property</Link>
              </Button>
            </div>
          ) : (
            <>
              {inspections.length > 0 && (
                <div>
                  <h2>Inspection requests</h2>
                  <ul className={styles.list}>
                    {inspections.map((i) => (
                      <li key={i.id}>
                        <div>
                          {i.propertySlug ? <Link to={`/property/${i.propertySlug}`}>{i.propertyTitle}</Link> : <span>{i.propertyTitle}</span>}
                          <small>Requested for {fmtDateTime(i.preferred_at)}</small>
                        </div>
                        <Badge variant="outline">{i.status}</Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {inquiries.length > 0 && (
                <div>
                  <h2>Inquiries</h2>
                  <ul className={styles.list}>
                    {inquiries.map((i) => (
                      <li key={i.id}>
                        <div>
                          {i.propertySlug ? <Link to={`/property/${i.propertySlug}`}>{i.propertyTitle}</Link> : <span>{i.propertyTitle}</span>}
                          <small>{fmtDate(i.created_at)}: {i.message.length > 110 ? i.message.slice(0, 110) + "..." : i.message}</small>
                        </div>
                        <Badge variant="outline">{i.status}</Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {tab === "profile" && (
        <section className={styles.formCard}>
          <form onSubmit={saveProfile} className={styles.form}>
            <label className={styles.field}>
              <span>Full name</span>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={80} required />
            </label>
            <label className={styles.field}>
              <span>Phone</span>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} inputMode="tel" />
            </label>
            {isLister && (
              <label className={styles.field}>
                <span>Company or agency</span>
                <Input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={100} />
              </label>
            )}
            <label className={styles.field}>
              <span>Email</span>
              <Input value={user.email} disabled readOnly />
            </label>
            <Button type="submit" className={styles.save} disabled={saving}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </form>
        </section>
      )}
    </div>
  );
}

