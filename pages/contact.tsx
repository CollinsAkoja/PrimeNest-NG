import { useState } from "react";
import { CheckCircle2, MessageCircle, Send } from "lucide-react";
import { SITE_PHONE_DISPLAY, whatsappLink } from "../helpers/siteContact";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { Textarea } from "../components/Textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/Select";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { supabaseRest } from "../helpers/supabaseRest";
import styles from "./contact.module.css";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const TOPICS: Record<string, string> = {
  buying_or_renting: "Buying or renting",
  listing_a_property: "Listing a property",
  verification: "Verification or my documents",
  report_a_problem: "Report a problem",
  partnership: "Partnership",
  other: "Something else",
};

export default function ContactPage() {
  const { user, profile } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("buying_or_renting");
  const [message, setMessage] = useState("");
  const [trap, setTrap] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const nameValue = name || profile?.full_name || "";
  const emailValue = email || user?.email || "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameValue.trim().length < 2) return toast.error("Please enter your name.");
    if (!EMAIL.test(emailValue.trim())) return toast.error("Please enter a valid email address.");
    if (message.trim().length < 10) return toast.error("Please write a message of at least 10 characters.");
    // Hidden field only bots fill in. Pretend it worked so they learn nothing.
    if (trap) return setSent(true);

    setSending(true);
    try {
      await supabaseRest("/rest/v1/contact_messages", {
        method: "POST",
        prefer: "return=minimal",
        body: {
          name: nameValue.trim(),
          email: emailValue.trim(),
          phone: phone.trim() || null,
          topic,
          message: message.trim().slice(0, 2000),
        },
      });
      setSent(true);
      setMessage("");
    } catch (err) {
      const m = err instanceof Error ? err.message : "";
      toast.error(/RATE_LIMITED/.test(m) ? m.replace(/^.*RATE_LIMITED:\s*/, "") : "Couldn't send your message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>Contact us</h1>
        <p>Questions about a listing, your verification, or your data? Send us a message and the team will read it.</p>
      </header>

      <a className={styles.whatsapp} href={whatsappLink("Hello PrimeNest, I have a question.")} target="_blank" rel="noopener noreferrer">
        <MessageCircle size={20} />
        <span><strong>Prefer WhatsApp?</strong> Chat with us on {SITE_PHONE_DISPLAY}</span>
      </a>

      {sent ? (
        <div className={styles.done}>
          <CheckCircle2 size={40} />
          <h2>Message sent</h2>
          <p>Thank you. We will reply to the email address you gave us.</p>
          <Button variant="outline" shape="pill" onClick={() => setSent(false)}>Send another message</Button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          <div className={styles.row}>
            <label className={styles.field}>
              <span>Your name</span>
              <Input value={nameValue} onChange={(ev) => setName(ev.target.value)} maxLength={80} autoComplete="name" />
            </label>
            <label className={styles.field}>
              <span>Email</span>
              <Input type="email" value={emailValue} onChange={(ev) => setEmail(ev.target.value)} maxLength={120} autoComplete="email" />
            </label>
          </div>
          <div className={styles.row}>
            <label className={styles.field}>
              <span>Phone (optional)</span>
              <Input value={phone} onChange={(ev) => setPhone(ev.target.value)} maxLength={25} inputMode="tel" autoComplete="tel" />
            </label>
            <div className={styles.field}>
              <span>Topic</span>
              <Select value={topic} onValueChange={setTopic}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(TOPICS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <label className={styles.field}>
            <span>Message</span>
            <Textarea value={message} onChange={(ev) => setMessage(ev.target.value)} rows={7} maxLength={2000} />
            <small>{message.trim().length}/2000</small>
          </label>
          <div className={styles.trap} aria-hidden="true">
            <label>Leave this field empty<input tabIndex={-1} autoComplete="off" value={trap} onChange={(ev) => setTrap(ev.target.value)} /></label>
          </div>
          <p className={styles.note}>Please do not send passwords, card numbers or full ID numbers through this form.</p>
          <Button type="submit" size="lg" className={styles.submit} disabled={sending}>
            <Send size={16} /> {sending ? "Sending..." : "Send message"}
          </Button>
        </form>
      )}
    </div>
  );
}

