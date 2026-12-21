import { InfoPage } from "../components/InfoPage";

export default function TermsPage() {
  return (
    <InfoPage
      title="Terms of service"
      intro="By using PrimeNest you agree to these terms. Please read them, especially the parts about listings and about transactions between buyers, tenants and sellers."
      updated="21 December 2026"
      sections={[
        {
          heading: "What PrimeNest is",
          paragraphs: [
            "PrimeNest is a platform that lets agents and owners advertise properties and lets people find them. We are not the seller, landlord or agent of any property, and we are not a party to any sale, lease or payment between users.",
          ],
        },
        {
          heading: "Your account",
          items: [
            "Give accurate information and keep your password private. You are responsible for what happens under your account.",
            "You must be at least 18 years old to create an account.",
            "We may suspend or close accounts that break these terms or put other users at risk.",
          ],
        },
        {
          heading: "Rules for listing a property",
          items: [
            "List only properties you own or are authorized in writing to advertise.",
            "Give true details: price, size, address, map location, photos and the title document number.",
            "Use only photos of the property you are listing. Do not use another listing's photos.",
            "Do not list the same property more than once, and do not list a property that is already sold or rented.",
            "Do not ask for payment before the person has inspected the property and been shown the title documents.",
            "We may review, reject, edit the status of, or withdraw any listing, and ask for further documents.",
          ],
        },
        {
          heading: "Verification is not a guarantee",
          paragraphs: [
            "The Verified badge reflects the checks described in our verification policy. It is not legal advice, a legal opinion on title, or a guarantee about the property or the seller. You are responsible for doing your own checks before you pay, including an in-person inspection and a title search by a lawyer.",
          ],
        },
        {
          heading: "Not allowed",
          items: [
            "Fake, misleading or fraudulent listings, or impersonating another person or company.",
            "Harassing other users, or sending spam through inquiries or the contact form.",
            "Trying to break, probe or overload the site, or to access data that is not yours.",
            "Using the platform for anything unlawful.",
          ],
        },
        {
          heading: "Reports and our decisions",
          paragraphs: [
            "You can report a listing that looks wrong. Knowingly false reports may lead to account action. Our decision on a report, a verification or a suspension is made in good faith, and you can ask us to review it through the contact page.",
          ],
        },
        {
          heading: "Fees",
          paragraphs: [
            "Browsing and sending inquiries are free. If we introduce paid features, such as subscriptions for agents, we will show the price before you pay and update these terms.",
          ],
        },
        {
          heading: "Our responsibility",
          paragraphs: [
            "We work to keep the platform accurate and available, but we provide it as it is. To the extent the law allows, PrimeNest is not liable for losses from dealings between users, for incorrect information supplied by listers, or for interruptions to the service. Nothing in these terms limits liability that cannot be limited by law.",
          ],
        },
        {
          heading: "Privacy",
          paragraphs: ["How we handle your information is explained in our privacy policy."],
        },
        {
          heading: "Governing law and changes",
          paragraphs: [
            "These terms are governed by the laws of the Federal Republic of Nigeria. We may update them, and the date at the top shows the latest version. Continuing to use PrimeNest after a change means you accept it.",
          ],
        },
      ]}
      action={{ label: "Read the privacy policy", to: "/privacy" }}
    />
  );
}

