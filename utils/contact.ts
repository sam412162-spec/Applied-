// Turns contact details copied from a job ad into links the phone can open.

/** South African mobile number to the form wa.me needs: "072 2777 004" -> "27722777004". */
export function toWhatsAppNumber(phone: string): string | null {
  const d = phone.replace(/\D/g, '');
  if (/^0[6-8]\d{8}$/.test(d)) return '27' + d.slice(1);
  if (/^27[6-8]\d{8}$/.test(d)) return d;
  return null;
}

export function telHref(phone: string): string {
  return 'tel:' + phone.replace(/[^\d+]/g, '');
}

export function whatsAppHref(phone: string, text: string): string | null {
  const n = toWhatsAppNumber(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}

export function mailtoHref(email: string, subject: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

/** "https://www.statusstaffing.com/jobs" -> "statusstaffing.com/jobs" */
export function displayHost(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
}

/** True when the link points at a page on the site, not just its home page. */
export function isDeepLink(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.pathname.replace(/\/+$/, '').split('/').filter(Boolean).length >= 2;
  } catch {
    return false;
  }
}
