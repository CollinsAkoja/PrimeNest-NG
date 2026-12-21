import { Link } from "react-router-dom";
import styles from "./InfoPage.module.css";

export type InfoSection = { heading: string; paragraphs?: string[]; items?: string[] };

type Props = {
  title: string;
  intro: string;
  updated?: string;
  sections: InfoSection[];
  action?: { label: string; to: string };
};

/** One consistent layout for the About, Privacy, Terms and Verification policy pages. */
export const InfoPage = ({ title, intro, updated, sections, action }: Props) => (
  <article className={styles.page}>
    <header className={styles.head}>
      <h1>{title}</h1>
      <p className={styles.intro}>{intro}</p>
      {updated && <small>Last updated {updated}</small>}
    </header>
    {sections.map((s) => (
      <section key={s.heading} className={styles.section}>
        <h2>{s.heading}</h2>
        {s.paragraphs?.map((p) => <p key={p}>{p}</p>)}
        {s.items && <ul>{s.items.map((i) => <li key={i}>{i}</li>)}</ul>}
      </section>
    ))}
    {action && (
      <p className={styles.action}>
        <Link to={action.to}>{action.label}</Link>
      </p>
    )}
  </article>
);

