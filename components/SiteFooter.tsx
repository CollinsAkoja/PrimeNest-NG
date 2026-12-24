import { useState } from "react";
import { Link } from "react-router-dom";
import { Home, Mail, MapPin, Phone } from "lucide-react";
import { Input } from "./Input";
import { Button } from "./Button";
import { toast } from "../helpers/toast";
import { SITE_PHONE_DISPLAY, whatsappLink } from "../helpers/siteContact";
import styles from "./SiteFooter.module.css";

export const SiteFooter = () => {
  const [email, setEmail] = useState("");

  const subscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    toast("Thanks for subscribing. Watch your inbox for new listings.");
    setEmail("");
  };

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Link to="/" className={styles.logo}>
            <span className={styles.logoMark}>
              <Home size={18} />
            </span>
            <span className={styles.logoText}>
              Prime<span className={styles.logoAccent}>Nest</span>
            </span>
          </Link>
          <p className={styles.blurb}>
            Nigeria's verified property marketplace. Every listing is checked
            for ownership, location and availability before it goes live.
          </p>
          <div className={styles.contactList}>
            <span>
              <MapPin size={15} /> 12 Adetokunbo Ademola Cres, Wuse II, Abuja
            </span>
            <span>
              <Phone size={15} />{" "}
              <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>
                {SITE_PHONE_DISPLAY} (WhatsApp)
              </a>
            </span>
            <span>
              <Mail size={15} /> hello@primenest.ng
            </span>
          </div>
        </div>

        <div className={styles.column}>
          <h4>Explore</h4>
          <Link to="/properties?listing=buy">Buy Property</Link>
          <Link to="/properties?listing=rent">Rent Property</Link>
          <Link to="/properties?listing=shortlet">Shortlets</Link>
          <Link to="/agents">Find an Agent</Link>
        </div>

        <div className={styles.column}>
          <h4>Company</h4>
          <Link to="/about">About Us</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/list-property">List a Property</Link>
          <Link to="/login">Login / Register</Link>
        </div>

        <div className={styles.newsletter}>
          <h4>Property alerts</h4>
          <p>New verified listings in your inbox, once a week.</p>
          <form onSubmit={subscribe} className={styles.form}>
            <Input
              type="email"
              placeholder="Your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-label="Email address"
              required
            />
            <Button type="submit" className={styles.subscribe}>
              Subscribe
            </Button>
          </form>
          <div className={styles.socials}>
            <a href="#" aria-label="Instagram">Instagram</a>
            <a href="#" aria-label="Facebook">Facebook</a>
            <a href="#" aria-label="X">X</a>
            <a href="#" aria-label="LinkedIn">LinkedIn</a>
          </div>
        </div>
      </div>

      <div className={styles.legal}>
        <span>© {new Date().getFullYear()} PrimeNest. All rights reserved.</span>
        <div className={styles.legalLinks}>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms of Service</Link>
          <Link to="/verification-policy">Verification Policy</Link>
        </div>
      </div>
    </footer>
  );
};

