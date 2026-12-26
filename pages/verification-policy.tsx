import { InfoPage } from "../components/InfoPage";

export default function VerificationPolicyPage() {
  return (
    <InfoPage
      title="Verification policy"
      intro="This page explains what the Verified badge means, what we check before we award it, and what it does not promise."
      updated="26 December 2026"
      sections={[
        {
          heading: "What we check",
          items: [
            "Ownership or authorization: a title document number (for example a Certificate of Occupancy number) and at least one supporting document, such as a C of O, deed of assignment, survey plan, Governor's consent, or a letter of authorization from the owner.",
            "Location: the pin on the map must match the address and be inside Nigeria.",
            "Hotel rooms and event halls: instead of a title deed we check the registered business name, the CAC registration number and a business licence or permit. The business name and CAC number are private to you and our administrators.",
            "Duplicates: the address, map pin, title document number and photos are compared with listings already on the platform.",
            "Photos: they must be of the property and large enough to be useful. We reject listings that use photos taken from other listings. When you upload a photo, your browser reads the information stored inside the original file, such as its location and date and any mark left by an AI image tool or an editing app, and sends the result to us so a reviewer can look more closely. A flag is never an automatic rejection: normal touch-ups such as brightening are fine, but AI-generated or materially altered photos that misrepresent the property are rejected. This check cannot catch photos whose information was removed, so reviewers also compare photos with the map location.",
            "Contact details: the contact name and phone number must be provided.",
          ],
        },
        {
          heading: "What each status means",
          items: [
            "Pending: submitted and waiting for review. Not visible to the public.",
            "Under review: a reviewer has started checking it. Not visible to the public.",
            "Flagged duplicate: the system found a possible match with another listing. A reviewer compares the two before anything is published.",
            "Verified: a reviewer checked the documents and the listing passed. The date is shown on the listing.",
            "Rejected: it did not pass. The owner is told the reason and can correct and resubmit.",
          ],
        },
        {
          heading: "After a listing is verified",
          items: [
            "Changing the address, map pin, unit, property type or title document number sends the listing back to review.",
            "A property marked sold or rented cannot be made available again without administrator approval, so a closed deal is not advertised again by mistake or on purpose.",
            "Anyone with an account can report a listing. Reports are read by our team. A report does not remove a listing automatically, because we check before acting.",
            "We can withdraw or reject a listing at any time if we find it is inaccurate or misleading.",
          ],
        },
        {
          heading: "How we handle your documents",
          paragraphs: [
            "Ownership documents are stored privately. Only you and PrimeNest administrators can open them, and administrators open them through links that expire after a few minutes. Documents are never shown on a listing page.",
          ],
        },
        {
          heading: "What verification does not mean",
          paragraphs: [
            "The Verified badge means our team reviewed the documents and details submitted to us and found no problem. It is not a legal opinion on title, and it is not a guarantee that the property, price or seller is free of dispute.",
            "Before you pay any money, inspect the property in person, ask for the original title documents, have a lawyer confirm the title at the relevant land registry, and pay only by traceable means to the verified owner or their lawyer. Never pay anyone who refuses an inspection.",
          ],
        },
        {
          heading: "Report a problem",
          paragraphs: ["If a listing looks wrong, use the Report this listing button on the listing page, or contact us."],
        },
      ]}
      action={{ label: "Contact us", to: "/contact" }}
    />
  );
}

