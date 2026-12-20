import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, CheckCircle2, MessageCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./Dialog";
import { Input } from "./Input";
import { Textarea } from "./Textarea";
import { Button } from "./Button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { SignInPrompt } from "./SignInPrompt";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { supabaseRest } from "../helpers/supabaseRest";
import styles from "./InspectionDialog.module.css";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyId: string;
  propertyTitle: string;
  registrationId: string;
  agentName: string;
  agentWhatsapp: string;
};

const TIMES = ["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00"];

const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

export const InspectionDialog = ({ open, onOpenChange, propertyId, propertyTitle, registrationId, agentName, agentWhatsapp }: Props) => {
  const { user, profile, getToken } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(tomorrow());
  const [time, setTime] = useState("10:00");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sentFor, setSentFor] = useState<string | null>(null);

  useEffect(() => {
    if (open && profile) {
      setName((n) => n || profile.full_name);
      setPhone((p) => p || profile.phone || "");
    }
    if (!open) setSentFor(null);
  }, [open, profile]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return toast.error("Please enter your name.");
    if (date < tomorrow()) return toast.error("Please choose a date from tomorrow onwards.");
    const when = new Date(`${date}T${time}:00`);
    if (Number.isNaN(when.getTime())) return toast.error("Please choose a valid date.");

    setSending(true);
    try {
      const token = await getToken();
      if (!token || !user) throw new Error("Please sign in again.");
      const details = `Name: ${name.trim()}${phone.trim() ? ` | Phone: ${phone.trim()}` : ""}${note.trim() ? ` | ${note.trim()}` : ""}`;
      await supabaseRest("/rest/v1/inspection_requests", {
        method: "POST",
        token,
        body: { property_id: propertyId, user_id: user.id, preferred_at: when.toISOString(), note: details.slice(0, 500) },
        prefer: "return=minimal",
      });
      void queryClient.invalidateQueries({ queryKey: ["my-activity"] });
      setSentFor(`${date} at ${time}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send your request. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const whatsappHref = () => {
    const message =
      `Hello ${agentName}, I have requested an inspection of "${propertyTitle}" (ID ${registrationId}) for ${sentFor}. ` +
      `Please confirm the slot. Name: ${name.trim()}${phone.trim() ? `, phone: ${phone.trim()}` : ""}.`;
    return `https://wa.me/${agentWhatsapp}?text=${encodeURIComponent(message)}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.content}>
        <DialogHeader>
          <DialogTitle className={styles.title}>
            <CalendarCheck size={20} /> Schedule an inspection
          </DialogTitle>
          <DialogDescription>
            {sentFor ? "Your request is saved to your account." : "Pick a time that suits you. The agent confirms the slot."}
          </DialogDescription>
        </DialogHeader>

        {!user ? (
          <SignInPrompt reason="Log in to request an inspection. We save it to your account so you can track the agent's reply." />
        ) : sentFor ? (
          <div className={styles.done}>
            <CheckCircle2 size={36} />
            <p>Request sent for {sentFor}. You can follow its status in your account.</p>
            <Button asChild variant="outline" shape="pill">
              <a href={whatsappHref()} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={16} /> Also message the agent on WhatsApp
              </a>
            </Button>
          </div>
        ) : (
          <form className={styles.form} onSubmit={submit}>
            <label className={styles.field}>
              <span>Your name</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoComplete="name" />
            </label>
            <label className={styles.field}>
              <span>Phone (optional)</span>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} inputMode="tel" autoComplete="tel" />
            </label>
            <div className={styles.row}>
              <label className={styles.field}>
                <span>Date</span>
                <Input type="date" min={tomorrow()} value={date} onChange={(e) => setDate(e.target.value)} required />
              </label>
              <div className={styles.field}>
                <span>Time</span>
                <Select value={time} onValueChange={setTime}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIMES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <label className={styles.field}>
              <span>Note (optional)</span>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={3} />
            </label>
            <Button type="submit" size="lg" className={styles.submit} disabled={sending}>
              {sending ? "Sending..." : "Request inspection"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

