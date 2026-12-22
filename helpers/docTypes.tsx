/** Document types the database accepts (property_documents_doc_type_check), with the labels people see. */
export const DOC_TYPES = [
  { value: "certificate_of_occupancy", label: "Certificate of Occupancy (C of O)" },
  { value: "title_deed", label: "Deed of assignment or title deed" },
  { value: "survey_plan", label: "Survey plan" },
  { value: "authorization_letter", label: "Letter of authorization from the owner" },
  { value: "power_of_attorney", label: "Power of attorney" },
  { value: "id_document", label: "Owner's ID document" },
  { value: "other", label: "Other (Governor's consent, utility bill...)" },
] as const;

export const docLabel = (value: string): string => DOC_TYPES.find((d) => d.value === value)?.label ?? value;

