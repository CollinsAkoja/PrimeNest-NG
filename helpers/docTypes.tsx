/** Document types the database accepts (property_documents_doc_type_check), with the labels people see. */
export const DOC_TYPES = [
  { value: "certificate_of_occupancy", label: "Certificate of Occupancy (C of O)" },
  { value: "title_deed", label: "Deed of assignment or title deed" },
  { value: "survey_plan", label: "Survey plan" },
  { value: "authorization_letter", label: "Letter of authorization from the owner" },
  { value: "power_of_attorney", label: "Power of attorney" },
  { value: "id_document", label: "Owner's ID document" },
  { value: "business_licence", label: "Business licence or hotel / event permit" },
  { value: "cac_certificate", label: "CAC certificate (business registration)" },
  { value: "other", label: "Other (Governor's consent, utility bill...)" },
] as const;

const BUSINESS_ONLY: string[] = ["business_licence", "cac_certificate"];

/** Document choices for a category: business papers only for hotel rooms and event halls, listed first there. */
export const docTypesFor = (category: string) => {
  const business = category === "hotel_room" || category === "event_hall";
  const list = DOC_TYPES.filter((d) => business || !BUSINESS_ONLY.includes(d.value));
  return business ? [...list].sort((a, b) => Number(BUSINESS_ONLY.includes(b.value)) - Number(BUSINESS_ONLY.includes(a.value))) : [...list];
};

export const docLabel = (value: string): string => DOC_TYPES.find((d) => d.value === value)?.label ?? value;
