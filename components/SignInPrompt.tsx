import { Link, useLocation } from "react-router-dom";
import { LockKeyhole } from "lucide-react";
import { Button } from "./Button";
import styles from "./SignInPrompt.module.css";

export const SignInPrompt = ({ reason }: { reason: string }) => {
  const location = useLocation();
  const next = encodeURIComponent(location.pathname + location.search);
  return (
    <div className={styles.box}>
      <span className={styles.icon}>
        <LockKeyhole size={22} />
      </span>
      <p>{reason}</p>
      <div className={styles.actions}>
        <Button asChild shape="pill">
          <Link to={`/login?next=${next}`}>Log in</Link>
        </Button>
        <Button asChild variant="outline" shape="pill">
          <Link to={`/login?mode=register&next=${next}`}>Create account</Link>
        </Button>
      </div>
    </div>
  );
};

