import { InfoPage } from "../components/InfoPage";

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Privacy policy"
      intro="This policy explains what personal information PrimeNest collects, why, who can see it, and the choices you have."
      updated="26 December 2026"
      sections={[
        {
          heading: "What we collect",
          items: [
            "Account details: your name, email address, phone number (optional), company (optional) and the role you choose (user, agent or owner).",
            "Listing details if you list a property: the description, price, address, map location, photos, contact name and phone number you provide, and the title document number.",
            "Photo file information: when you upload a photo, your browser reads the location, date, camera and any AI-tool or editing-app marker stored inside the original file before it is shrunk, and sends that result with the photo so our team can check the photos are genuine. We do not keep the original file.",
            "Business details for hotels and event halls: the registered business name and CAC number you provide. Only you and the PrimeNest team can see them.",
            "Documents: ownership or authorization documents you upload for verification.",
            "Your activity: favourites, inquiries, inspection requests, complaints and reports you send.",
            "Messages you send through our contact form.",
            "Property requests you send: your budget, preferred area and property needs, your name, and the phone number or email you give us. Only the PrimeNest team can see them.",
            "Basic technical data needed to run the site, such as how many times a listing was viewed.",
          ],
        },
        {
          heading: "Why we use it",
          items: [
            "To create and secure your account and let you sign in.",
            "To verify listings and prevent fraud and duplicate or fake listings.",
            "To pass your inquiries and inspection requests to the person who listed the property.",
            "To respond to your messages and reports and to keep the platform safe.",
            "To look for a property that fits a request you send and to contact you about it, using the consent you give when you send it.",
          ],
        },
        {
          heading: "Who can see it",
          items: [
            "Anyone: the details of a verified listing, including the contact name and phone number the lister chose to publish.",
            "The lister: when you send an inquiry or inspection request about their property, they see your name, email, phone (if you gave it) and your message.",
            "PrimeNest administrators: account details, listing documents, inquiries, reports and contact messages, only as needed to run and protect the platform.",
            "Ownership documents are private. Only you and administrators can open them, and administrators open them through short-lived links.",
            "Service providers that host our data and site. We do not sell your personal information.",
          ],
        },
        {
          heading: "Where your data is stored and how it is protected",
          paragraphs: [
            "Our data is stored with a managed database and storage provider. Access is restricted by database rules so that each person can reach only what they are allowed to see. Passwords are handled by the sign-in service and are not visible to us.",
            "No online service can promise perfect security. If we learn of a breach that affects you, we will tell you and the relevant authority as the law requires.",
          ],
        },
        {
          heading: "How long we keep it",
          paragraphs: [
            "We keep your account while it is open. Listing records and verification documents may be kept for a reasonable period after a listing closes, so that we can deal with disputes, fraud and legal requests.",
          ],
        },
        {
          heading: "Your rights",
          paragraphs: [
            "Under the Nigeria Data Protection Act 2023 you can ask to see the personal information we hold about you, ask us to correct it, ask us to delete it where we do not need to keep it, and object to certain uses. You can complain to the Nigeria Data Protection Commission if you are not satisfied with how we handle your data.",
            "To make a request, contact us using the contact page and tell us which right you want to use.",
          ],
        },
        {
          heading: "Cookies and local storage",
          paragraphs: [
            "We store your sign-in session in your browser so that you stay signed in. We do not use advertising cookies.",
          ],
        },
        {
          heading: "Changes",
          paragraphs: ["If we change this policy we will update the date at the top of this page."],
        },
      ]}
      action={{ label: "Contact us about your data", to: "/contact" }}
    />
  );
}

