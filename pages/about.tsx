import { InfoPage } from "../components/InfoPage";

export default function AboutPage() {
  return (
    <InfoPage
      title="About PrimeNest"
      intro="PrimeNest is a Nigerian property marketplace built around one idea: you should be able to trust the listing before you travel to see it."
      sections={[
        {
          heading: "Why we exist",
          paragraphs: [
            "Finding a home or a plot in Nigeria often means wading through listings that are out of date, listed by people who do not own the property, or posted several times by different agents. Buyers and tenants lose time, and sometimes money.",
            "PrimeNest puts verification first. Before a listing is public, our team checks the ownership or authorization documents, the exact location on the map, and whether the property is already on the platform.",
          ],
        },
        {
          heading: "What you can do here",
          items: [
            "Browse properties to buy, rent or book as shortlets across Nigeria, on a list or a map.",
            "See which listings carry the Verified badge and when they were verified.",
            "Send inquiries and request inspections from your own account, and keep a record of them.",
            "List a property as an agent or owner and track inquiries from your dashboard.",
          ],
        },
        {
          heading: "How we keep listings honest",
          items: [
            "Every new listing is reviewed by a person before it appears publicly.",
            "A title document number is required, and the same number cannot be used on two active listings.",
            "Addresses, map pins and photos are compared against existing listings to catch duplicates.",
            "Properties marked sold or rented cannot be put back on the market without administrator approval.",
            "Anyone signed in can report a listing that looks wrong.",
          ],
        },
        {
          heading: "Our limits",
          paragraphs: [
            "Verification lowers the risk, it does not remove it. Please read our verification policy, inspect every property in person, and have a lawyer check the title before you pay for anything.",
          ],
        },
      ]}
      action={{ label: "Read the verification policy", to: "/verification-policy" }}
    />
  );
}

