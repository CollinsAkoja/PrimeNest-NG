import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { MailCheck } from "lucide-react";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { safeNextPath } from "../helpers/safeNextPath";
import { passwordProblem } from "../helpers/passwordProblem";
import styles from "./login.module.css";

type Mode = "login" | "register" | "forgot";
type RegisterRole = "user" | "agent" | "owner";

const ROLES: { value: RegisterRole; label: string; hint: string }[] = [
  { value: "user", label: "Property seeker", hint: "Browse, save and enquire" },
  { value: "agent", label: "Agent", hint: "List for clients" },
  { value: "owner", label: "Owner", hint: "List my own property" },
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function LoginPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading, linkError, signIn, signUp, sendPasswordReset } = useAuth();
  const next = safeNextPath(params.get("next"));
  const mode: Mode = params.get("mode") === "register" ? "register" : params.get("mode") === "forgot" ? "forgot" : "login";

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RegisterRole>("user");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) navigate(next, { replace: true });
  }, [loading, user, next, navigate]);

  const switchMode = (m: Mode) => {
    const p = new URLSearchParams(params);
    if (m === "login") p.delete("mode");
    else p.set("mode", m);
    setNotice(null);
    setParams(p, { replace: true });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) return toast.error("Please enter a valid email address.");
    setBusy(true);
    try {
      if (mode === "login") {
        await signIn(email, password);
        toast.success("Welcome back.");
      } else if (mode === "register") {
        if (fullName.trim().length < 2) throw new Error("Please enter your full name.");
        const problem = passwordProblem(password);
        if (problem) throw new Error(problem);
        const { needsConfirmation } = await signUp({ email, password, fullName, phone, role });
        if (needsConfirmation) setNotice("We sent a confirmation link to " + email.trim() + ". Open it to activate your account, then log in.");
        else toast.success("Your account is ready.");
      } else {
        await sendPasswordReset(email);
        setNotice("If an account exists for " + email.trim() + ", a reset link is on its way. Check your inbox and spam folder.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "login" ? "Welcome back" : mode === "register" ? "Create your account" : "Reset your password";
  const lead =
    mode === "login"
      ? "Log in to save properties, send inquiries and book inspections."
      : mode === "register"
        ? "Free for everyone. Agents and owners can list properties once their account is verified."
        : "Enter your email and we'll send you a link to choose a new one.";

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1>{title}</h1>
        <p className={styles.lead}>{lead}</p>

        {linkError && <p className={styles.error}>{linkError}</p>}

        {notice ? (
          <div className={styles.notice}>
            <MailCheck size={28} />
            <p>{notice}</p>
            <Button variant="outline" shape="pill" onClick={() => switchMode("login")}>
              Back to log in
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className={styles.form} noValidate>
            {mode === "register" && (
              <>
                <div className={styles.roles} role="radiogroup" aria-label="Account type">
                  {ROLES.map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      role="radio"
                      aria-checked={role === r.value}
                      className={`${styles.role} ${role === r.value ? styles.roleActive : ""}`}
                      onClick={() => setRole(r.value)}
                    >
                      <strong>{r.label}</strong>
                      <small>{r.hint}</small>
                    </button>
                  ))}
                </div>
                <label className={styles.field}>
                  <span>Full name</span>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={80} autoComplete="name" required />
                </label>
                <label className={styles.field}>
                  <span>Phone (optional)</span>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} inputMode="tel" autoComplete="tel" placeholder="+234 ..." />
                </label>
              </>
            )}
            <label className={styles.field}>
              <span>Email</span>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} autoComplete="email" required />
            </label>
            {mode !== "forgot" && (
              <label className={styles.field}>
                <span>Password</span>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  maxLength={72}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                />
                {mode === "register" && <small className={styles.hint}>At least 10 characters, with a letter and a number.</small>}
              </label>
            )}
            <Button type="submit" size="lg" className={styles.submit} disabled={busy}>
              {busy ? "Please wait..." : mode === "login" ? "Log in" : mode === "register" ? "Create account" : "Send reset link"}
            </Button>
          </form>
        )}

        {!notice && (
          <div className={styles.links}>
            {mode === "login" && (
              <>
                <button type="button" onClick={() => switchMode("forgot")}>Forgot password?</button>
                <span>
                  New here? <button type="button" onClick={() => switchMode("register")}>Create an account</button>
                </span>
              </>
            )}
            {mode === "register" && (
              <span>
                Already have an account? <button type="button" onClick={() => switchMode("login")}>Log in</button>
              </span>
            )}
            {mode === "forgot" && (
              <button type="button" onClick={() => switchMode("login")}>Back to log in</button>
            )}
          </div>
        )}
        <p className={styles.legal}>
          By continuing you agree to our <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
}

