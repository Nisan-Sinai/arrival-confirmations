/** The links a host can put behind a button a guest will tap, by form field name. */
const LINK_FIELDS = {
  waze_url: 'wazeUrl',
  google_maps_url: 'googleMapsUrl',
  gift_url: 'giftUrl',
} as const;

/**
 * Reads the event form's links, and refuses out loud the ones the site will not publish.
 *
 * Dropping an unusable link and saving the rest told the host that everything was saved,
 * and the missing Waze button was then found by a guest. The text comes back as typed, so
 * the caller must not write the values while `errors` holds anything.
 *
 * Only https: a javascript: or data: URL here would be an XSS delivered by the host's own
 * invitation, and the database CHECK enforces the same rule.
 */
export function readEventLinks(
  formData: FormData,
  errors: Record<string, string>,
): Record<keyof typeof LINK_FIELDS, string | null> {
  const read = (column: keyof typeof LINK_FIELDS): string | null => {
    const field = LINK_FIELDS[column];
    const value = formData.get(field);
    const text = typeof value === 'string' ? value.trim() : '';
    if (text === '') return null;
    if (!/^https:\/\//.test(text)) {
      errors[field] = 'הקישור צריך להתחיל ב-https://. כדאי להעתיק אותו שוב במלואו.';
    }
    return text;
  };

  return {
    waze_url: read('waze_url'),
    google_maps_url: read('google_maps_url'),
    gift_url: read('gift_url'),
  };
}
