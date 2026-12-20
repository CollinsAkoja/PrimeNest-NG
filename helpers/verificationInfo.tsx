export type VerificationTone = "good" | "wait" | "bad";

const INFO: Record<string, { label: string; tone: VerificationTone; hint: string }> = {
  pending: { label: "Awaiting review", tone: "wait", hint: "Submitted. An administrator will review your documents and location." },
  under_review: { label: "Under review", tone: "wait", hint: "An administrator is checking this listing now." },
  verified: { label: "Verified", tone: "good", hint: "Approved and visible to the public while the property is available." },
  rejected: { label: "Rejected", tone: "bad", hint: "Not approved. Fix the issue below and save to resubmit." },
  flagged_duplicate: { label: "Possible duplicate", tone: "bad", hint: "Looks like a property already on PrimeNest. An administrator will compare the two." },
};

export function verificationInfo(status: string) {
  return INFO[status] ?? { label: status, tone: "wait" as VerificationTone, hint: "" };
}

