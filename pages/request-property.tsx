import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckCircle2, MessageCircle, Send } from "lucide-react";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Textarea } from "../components/Textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/Select";
import { toast } from "../helpers/toast";
import { supabaseRest } from "../helpers/supabaseRest";
import { formatNaira } from "../helpers/formatNaira";
import { CATEGORY_LABEL } from "../helpers/propertyMapper";
import { SITE_PHONE_DISPLAY, whatsappLink } from "../helpers/siteContact";
import styles from "./request-property.module.css";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[0-9][0-9\s-]{8,15}$/;

const WANT_LABEL: Record<string, string> = { buy: "Buy", rent: "Rent", shortlet: "Shortlet", event: "Hire an event hall" };
const BUDGET_LABEL: Record<string, string> = { buy: "Budget (₦)", rent: "Budget per year (₦)", shortlet: "Budget per night (₦)", event: "Budget per event (₦)" };

const digits = (s: string) => s.replace(/\D/g, "").slice(0, 13);
const money = (s: string) => (s ? Number(s).toLocaleString("en-NG") : "");

export default function RequestPropertyPage() {
  const [sp] = useSearchParams();
  const pick = (k: string, allowed: string[], fallback: string) => (allowed.includes(sp.get(k) ?? "") ? (sp.get(k) as string) : fallback);

  const [want, setWant] = useState(pick("listing", Object.keys(WANT_LABEL), "buy"));
  const [category, setCategory] = useState(pick("category", Object.keys(CATEGORY_LABEL), "any"));
  const [location, setLocation] = useState((sp.get("q") ?? "").slice(0, 120));
  const [budgetMin, setBudgetMin] = useState(digits(sp.get("minPrice") ?? ""));
  const [budgetMax, setBudgetMax] = useState(digits(sp.get("maxPrice") ?? ""));
  const [beds, setBeds] = useState(pick("beds", ["1", "2", "3", "4", "5"], "any"));
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const summary = `${WANT_LABEL[want]} in ${location.trim() || "Nigeria"}, budget up to ${budgetMax ? formatNaira(Number(budgetMax)) : "not set"}`;

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (location.trim().length < 2) return toast.error("Tell us the area or city you want.");
    const max = Number(budgetMax);
    const min = budgetMin ? Number(budgetMin) : null;
    if (!Number.isFinite(max) || max <= 0) return toast.error("Enter the most you can spend, in naira.");
    if (min !== null && min > max) return toast.error("The lowest budget cannot be more than the highest.");
    if (name.trim().length < 2) return toast.error("Enter your name.");
    if (!phone.trim() && !email.trim()) return toast.error("Give a phone number or an email so we can reach you.");
    if (phone.trim() && !PHONE.test(phone.trim())) return toast.error("Enter a valid phone number, for example +234 803 000 0000.");
    if (email.trim() && !EMAIL.test(email.trim())) return toast.error("Enter a valid email address.");
    if (!consent) return toast.error("Please tick the box so we can use your details to find a match.");
    // Hidden field only bots fill in. Pretend it worked so they learn nothing.
    if (trap) return setSent(true);

    setSending(true);
    try {
      await supabaseRest("/rest/v1/property_requests", {
        method: "POST",
        prefer: "return=minimal",
        body: {
          want,
          category: category === "any" ? null : category,
          location: location.trim().slice(0, 120),
          budget_min: min,
          budget_max: max,
          bedrooms: beds === "any" ? null : Number(beds),
          note: note.trim() ? note.trim().slice(0, 1000) : null,
          name: name.trim().slice(0, 80),
          phone: phone.trim() || null,
          email: email.trim() || null,
          consent: true,
        },
      });
      setSent(true);
    } catch (err) {
      const m = err instanceof Error ? err.message : "";
      toast.error(/RATE_LIMITED/.test(m) ? m.replace(/^.*RATE_LIMITED:\s*/, "") : "Couldn't send your request. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={styles.page}>
      <title>Tell us what you're looking for | PrimeNest</title>
      <header className={styles.head}>
        <h1>Tell us what you're looking for</h1>
        <p>Can't find the right property? Tell us your budget and what you need. The PrimeNest team will look for a match and contact you.</p>
      </header>

      <a className={styles.whatsapp} href={whatsappLink(`Hello PrimeNest, I'm looking for a property. ${summary}.`)} target="_blank" rel="noopener noreferrer">
        <MessageCircle size={20} />
        <span><strong>Prefer WhatsApp?</strong> Chat with us on {SITE_PHONE_DISPLAY}</span>
      </a>

      {sent ? (
        <div className={styles.done}>
          <CheckCircle2 size={40} />
          <h2>Request received</h2>
          <p>Thank you. We will contact you using the details you gave when we find a property that fits.</p>
          <div className={styles.doneActions}>
            <Button asChild shape="pill">
              <a href={whatsappLink(`Hello PrimeNest, I just sent a property request. ${summary}.`)} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={16} /> Message us on WhatsApp
              </a>
            </Button>
            <Button asChild variant="outline" shape="pill"><Link to="/properties">Browse properties</Link></Button>
          </div>
        </div>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          <div className={styles.row}>
            <div className={styles.field}>
              <span>I want to</span>
              <Select value={want} onValueChange={setWant}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(WANT_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className={styles.field}>
              <span>Property type</span>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any type</SelectItem>
                  {Object.entries(CATEGORY_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <label className={styles.field}>
            <span>Area or city</span>
            <Input value={location} onChange={(ev) => setLocation(ev.target.value)} maxLength={120} placeholder="For example Wuse 2, Abuja or Lekki, Lagos" />
          </label>

          <div className={styles.row}>
            <label className={styles.field}>
              <span>Lowest budget (optional)</span>
              <Input value={money(budgetMin)} onChange={(ev) => setBudgetMin(digits(ev.target.value))} inputMode="numeric" placeholder="₦" />
            </label>
            <label className={styles.field}>
              <span>{BUDGET_LABEL[want]} · most you can spend</span>
              <Input value={money(budgetMax)} onChange={(ev) => setBudgetMax(digits(ev.target.value))} inputMode="numeric" placeholder="₦" />
            </label>
          </div>

          <div className={styles.field}>
            <span>Bedrooms</span>
            <Select value={beds} onValueChange={setBeds}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                {["1", "2", "3", "4", "5"].map((n) => <SelectItem key={n} value={n}>{n}+</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <label className={styles.field}>
            <span>Anything else we should know (optional)</span>
            <Textarea value={note} onChange={(ev) => setNote(ev.target.value)} rows={4} maxLength={1000} placeholder="Near a school, with parking, ready to move in this month..." />
            <small>{note.trim().length}/1000</small>
          </label>

          <div className={styles.row}>
            <label className={styles.field}>
              <span>Your name</span>
              <Input value={name} onChange={(ev) => setName(ev.target.value)} maxLength={80} autoComplete="name" />
            </label>
            <label className={styles.field}>
              <span>Phone or WhatsApp</span>
              <Input value={phone} onChange={(ev) => setPhone(ev.target.value)} maxLength={20} inputMode="tel" autoComplete="tel" placeholder="+234 803 000 0000" />
            </label>
          </div>
          <label className={styles.field}>
            <span>Email (optional if you gave a phone)</span>
            <Input type="email" value={email} onChange={(ev) => setEmail(ev.target.value)} maxLength={120} autoComplete="email" />
          </label>

          <div className={styles.trap} aria-hidden="true">
            <label>Leave this field empty<input tabIndex={-1} autoComplete="off" value={trap} onChange={(ev) => setTrap(ev.target.value)} /></label>
          </div>

          <label className={styles.consent}>
            <input type="checkbox" checked={consent} onChange={(ev) => setConsent(ev.target.checked)} />
            <span>I agree that PrimeNest may use these details to look for a property and contact me. Only the PrimeNest team can see them. See the <Link to="/privacy">privacy policy</Link>.</span>
          </label>
          <p className={styles.note}>Please do not include passwords, card numbers or ID numbers.</p>
          <Button type="submit" size="lg" className={styles.submit} disabled={sending}>
            <Send size={16} /> {sending ? "Sending..." : "Send my request"}
          </Button>
        </form>
      )}
    </div>
  );
}

