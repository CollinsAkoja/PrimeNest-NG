import { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { SmoothScroll } from "./SmoothScroll";
import styles from "./SiteLayout.module.css";

export const SiteLayout = ({ children }: { children: ReactNode }) => {
  return (
    <div className={styles.shell}>
      <SmoothScroll />
      <SiteHeader />
      <main className={styles.main}>{children}</main>
      <SiteFooter />
    </div>
  );
};

