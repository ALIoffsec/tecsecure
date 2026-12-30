// Shown only until an administrator saves real values in Admin → Company information.
export const defaultContact = {
  email: "itstars1234567890@gmail.com",
  phone: "+998200141455",
  telegram: "@abdiazizov_m_ali",
  instagram: "@abdiazizov_m_ali"
};

/** The main phone: the first number saved in admin (one per line), otherwise the default one. */
export function primaryPhone(raw: string | null | undefined): string {
  return (raw ?? "").split(/[\n,;|]+/).map(phone => phone.trim()).find(Boolean) ?? defaultContact.phone;
}

/** A phone number as a tel: link (digits and the plus only). */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
