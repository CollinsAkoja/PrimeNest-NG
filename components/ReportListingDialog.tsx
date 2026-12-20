import { useEffect, useState } from "react";
import { CheckCircle2, Flag } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./Dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import { Textarea } from "./Textarea";
import { Button } from "./Button";
import { SignInPrompt } from "./SignInPrompt";
import { toast } from "../helpers/toast";
import { useAuth } from "../helpers/useAuth";
import { supabaseRest } from "../helpers/supabaseRest";
import styles from "./ReportListingDialog.module.css";

const REASONS: Record<string, string> = {
  not_a_real_property: "This is not a real property",
  already_sold_or_rented: "Already sold or rented",
  wrong_details: "Wrong price or details",
  duplicate: "Duplicate of another listing",
  scam_or_suspicious: "Looks like a scam",
  other: "Something else",
};

type Props = { open: boolean; onOpenChange: (open: boolean) => void; propertyId: string };

export const ReportListingDialog = ({ open, onOpenChange, propertyId }: Props) => {
  const { user, getToken } = useAuth();
  const [reason, setReason] = useState("scam_or_suspicious");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) setSent(false);
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const token = await getToken();
      if (!token || !user) throw new Error("Please sign in again.");
      await supabaseRest("/rest/v1/listing_reports", {
        method: "POST",
        token,
        prefer: "return=minimal",
        body: { property_id: propertyId, reporter_id: user.id, reason, details: details.trim() || null },
      });
      setSent(true);
      setDetails("");
    } catch (err) {
      const m = err instanceof Error ? err.message : "";
      if (/duplicate key|unique/i.test(m)) {
        setSent(true);
      } else {
        toast.error("Couldn't send your report. Please try again.");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.content}>
        <DialogHeader>
          <DialogTitle className={styles.title}>
            <Flag size={20} /> Report this listing
          </DialogTitle>
          <DialogDescription>
            {sent ? "Thank you. Our team will review it." : "Tell us what looks wrong. Only PrimeNest administrators see your report, and the agent is not told who sent it."}
          </DialogDescription>
        </DialogHeader>

        {!user ? (
          <SignInPrompt reason="Log in to report a listing. This helps us stop spam and false reports." />
        ) : sent ? (
          <div className={styles.done}>
            <CheckCircle2 size={36} />
            <p>Your report has been received.</p>
            <Button variant="outline" shape="pill" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        ) : (
          <form className={styles.form} onSubmit={submit}>
            <div className={styles.field}>
              <span>What is the problem?</span>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(REASONS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <label className={styles.field}>
              <span>Details (optional)</span>
              <Textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={4} placeholder="Anything that helps us check it, such as where you saw the same photos." />
            </label>
            <Button type="submit" size="lg" className={styles.submit} disabled={sending}>
              {sending ? "Sending..." : "Send report"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

