export function getMapsUrl(location: string): string {
  const q = String(location || '').trim();
  if (!q) return '';
  if (/^https?:\/\//i.test(q)) return q;
  const lower = q.toLowerCase();
  if (
    lower.includes('vereinsgelände') ||
    lower.includes('schönsreuth') ||
    lower.includes('hangleite') ||
    lower === 'platz'
  ) {
    return (
      'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent('HSV Lichtenfels, Hangleite, 96215 Lichtenfels')
    );
  }
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
}

export function getLocationLabel(location: string): string {
  const q = String(location || '').trim();
  if (!q) return '';
  if (/^https?:\/\//i.test(q)) return 'Standort in Google Maps';
  return q;
}
