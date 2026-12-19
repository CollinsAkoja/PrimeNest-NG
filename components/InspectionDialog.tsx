import { useState } from "react";
import { CalendarCheck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./Dialog";
import { Input } from "./Input";
import { Textarea } from "./Textarea";
import { Button } from "./Button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { toast } from "../helpers/toast";
import styles from "./InspectionDialog.module.css";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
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

export const InspectionDialog = ({ open, onOpenChange, propertyTitle, registrationId, agentName, agentWhatsapp }: Props) => {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(tomorrow());
  const [time, setTime] = useState("10:00");
  const [note, setNote] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error("Please enter your name.");
      return;
    }
    if (date < tomorrow()) {
      toast.error("Please choose a date from tomorrow onwards.");
      return;
    }
    const message =
      `Hello ${agentName}, I would like to inspect "${propertyTitle}" (ID ${registrationId}).\n` +
      `Preferred time: ${date} at ${time}.\n` +
      `Name: ${name.trim()}${phone.trim() ? `\nPhone: ${phone.trim()}` : ""}` +
      (note.trim() ? `\nNote: ${note.trim()}` : "");
    window.open(`https://wa.me/${agentWhatsapp}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    toast("Opening WhatsApp so you can send your inspection request.");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.content}>
        <DialogHeader>
          <DialogTitle className={styles.title}>
            <CalendarCheck size={20} /> Schedule an inspection
          </DialogTitle>
          <DialogDescription>
            Pick a time that suits you. Your request goes to the agent on WhatsApp, who confirms the slot.
          </DialogDescription>
        </DialogHeader>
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
          <Button type="submit" size="lg" className={styles.submit}>
            Send request on WhatsApp
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

