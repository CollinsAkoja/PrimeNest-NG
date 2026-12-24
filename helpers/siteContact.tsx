/** PrimeNest's public WhatsApp and phone contact. It is shown on the site on purpose. */
export const SITE_WHATSAPP_DIGITS = "2348066064991";
export const SITE_PHONE_DISPLAY = "+234 806 606 4991";
export const SITE_PHONE_TEL = "+2348066064991";

export const whatsappLink = (text?: string): string =>
  `https://wa.me/${SITE_WHATSAPP_DIGITS}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

