import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { passwordProblem } from "../helpers/passwordProblem";
import styles from "./login.module.css";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { loading, recovering, linkError, setNewPassword } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password);
    if (problem) return toast.error(problem);
    if (password !== confirm) return toast.error("The two passwords don't match.");
    setBusy(true);
    try {
      await setNewPassword(password);
      toast.success("Password updated. You are signed in.");
      navigate("/account", { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't update your password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1>Choose a new password</h1>
        {loading ? (
          <p className={styles.lead}>Checking your link...</p>
        ) : recovering ? (
          <>
            <p className={styles.lead}>Pick something you haven't used elsewhere.</p>
            <form onSubmit={submit} className={styles.form} noValidate>
              <label className={styles.field}>
                <span>New password</span>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={72} autoComplete="new-password" required />
                <small className={styles.hint}>At least 10 characters, with a letter and a number.</small>
              </label>
              <label className={styles.field}>
                <span>Confirm password</span>
                <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} maxLength={72} autoComplete="new-password" required />
              </label>
              <Button type="submit" size="lg" className={styles.submit} disabled={busy}>
                {busy ? "Saving..." : "Save new password"}
              </Button>
            </form>
          </>
        ) : (
          <>
            <p className={styles.error}>{linkError ?? "This reset link is missing, expired or was already used."}</p>
            <Button asChild shape="pill">
              <Link to="/login?mode=forgot">Request a new link</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

