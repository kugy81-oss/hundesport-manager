function escapeIcs(s: string): string {
  return String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function toIcsDate(iso: string): string {
  return iso.replace(/-/g, '');
}

function toIcsDateTime(iso: string, time: string): string {
  const t = (time || '09:00').replace(':', '');
  return `${toIcsDate(iso)}T${t.padEnd(4, '0')}00`;
}

export function downloadIcsEvent(opts: {
  title: string;
  datum: string;
  datumBis?: string;
  uhrzeit?: string;
  ende?: string;
  ort?: string;
  beschreibung?: string;
  filename: string;
}): void {
  const uid = `hm-${Date.now()}@hundesport-manager`;
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const hasTime = Boolean(opts.uhrzeit);

  const dtStart = hasTime
    ? `DTSTART;TZID=Europe/Berlin:${toIcsDateTime(opts.datum, opts.uhrzeit!)}`
    : `DTSTART;VALUE=DATE:${toIcsDate(opts.datum)}`;

  let dtEnd = '';
  if (hasTime) {
    dtEnd = `DTEND;TZID=Europe/Berlin:${toIcsDateTime(opts.datum, opts.ende || opts.uhrzeit!)}`;
  } else {
    const endIso = opts.datumBis || opts.datum;
    const d = new Date(endIso + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    const nextDay = d.toISOString().slice(0, 10);
    dtEnd = `DTEND;VALUE=DATE:${toIcsDate(nextDay)}`;
  }

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hundesport Manager//DE',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${now}`,
    dtStart,
    dtEnd,
    `SUMMARY:${escapeIcs(opts.title)}`,
    opts.ort ? `LOCATION:${escapeIcs(opts.ort)}` : '',
    opts.beschreibung ? `DESCRIPTION:${escapeIcs(opts.beschreibung)}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = opts.filename.endsWith('.ics') ? opts.filename : `${opts.filename}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
