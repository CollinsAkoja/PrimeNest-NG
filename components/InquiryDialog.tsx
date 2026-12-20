import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Mail } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./Dialog";
import { Input } from "./Input";
import { Textarea } from "./Textarea";
import { Button } from "./Button";
import { SignInPrompt } from "./SignInPrompt";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { supabaseRest } from "../helpers/supabaseRest";
import styles from "./InquiryDialog.module.css";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyId: string;
  propertyTitle: string;
  registrationId: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const InquiryDialog = ({ open, onOpenChange, propertyId, propertyTitle, registrationId }: Props) => {
  const { user, profile, getToken } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) {
      setSent(false);
      return;
    }
    if (profile) {
      setName((n) => n || profile.full_name);
      setPhone((p) => p || profile.phone || "");
    }
    if (user) setEmail((m) => m || user.email);
    setMessage((m) => m || `Hello, I'm interested in "${propertyTitle}" (ID ${registrationId}). Is it still available?`);
  }, [open, profile, user, propertyTitle, registrationId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return toast.error("Please enter your name.");
    if (!EMAIL.test(email.trim())) return toast.error("Please enter a valid email address.");
    if (message.trim().length < 10) return toast.error("Please write a short message (at least 10 characters).");

    setSending(true);
    try {
      const token = await getToken();
      if (!token || !user) throw new Error("Please sign in again.");
      await supabaseRest("/rest/v1/inquiries", {
        method: "POST",
        token,
        body: {
          property_id: propertyId,
          user_id: user.id,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          message: message.trim().slice(0, 1000),
        },
        prefer: "return=minimal",
      });
      void queryClient.invalidateQueries({ queryKey: ["my-activity"] });
      setSent(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send your inquiry. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.content}>
        <DialogHeader>
          <DialogTitle className={styles.title}>
            <Mail size={20} /> Send an inquiry
          </DialogTitle>
          <DialogDescription>
            {sent ? "Your inquiry is saved to your account." : "The listing agent receives your message and replies to your email."}
          </DialogDescription>
        </DialogHeader>

        {!user ? (
          <SignInPrompt reason="Log in to send an inquiry. We keep your messages in your account so you can follow up." />
        ) : sent ? (
          <div className={styles.done}>
            <CheckCircle2 size={36} />
            <p>Inquiry sent. You can see it under My account.</p>
            <Button variant="outline" shape="pill" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        ) : (
          <form className={styles.form} onSubmit={submit}>
            <label className={styles.field}>
              <span>Your name</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoComplete="name" />
            </label>
            <div className={styles.row}>
              <label className={styles.field}>
                <span>Email</span>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} required autoComplete="email" />
              </label>
              <label className={styles.field}>
                <span>Phone (optional)</span>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} inputMode="tel" autoComplete="tel" />
              </label>
            </div>
            <label className={styles.field}>
              <span>Message</span>
              <Textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={5} required />
            </label>
            <Button type="submit" size="lg" className={styles.submit} disabled={sending}>
              {sending ? "Sending..." : "Send inquiry"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

