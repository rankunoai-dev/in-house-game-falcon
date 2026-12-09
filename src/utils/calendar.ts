import { CARNIVAL_CONFIG } from '../config/gameConfig';

/** Configurable ISO date for the calendar invite (all-day; no invented time). */
export const EVENT_ISO_DATE = '2026-12-12';

function icsEscape(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function buildIcs(): string {
  const d = EVENT_ISO_DATE.replace(/-/g, '');
  const next = new Date(`${EVENT_ISO_DATE}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const end = next.toISOString().slice(0, 10).replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const details = [CARNIVAL_CONFIG.liveGameDescription, CARNIVAL_CONFIG.stallLocation && `Stall: ${CARNIVAL_CONFIG.stallLocation}`, CARNIVAL_CONFIG.eventTimings && `Timings: ${CARNIVAL_CONFIG.eventTimings}`, CARNIVAL_CONFIG.shareUrl]
    .filter(Boolean)
    .join('\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Team Falconrise//Bhad-Ass//EN',
    'BEGIN:VEVENT',
    `UID:bhad-ass-${d}@falconrise`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${d}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${icsEscape(`BHAD-ASS! live at ${CARNIVAL_CONFIG.eventName} (${CARNIVAL_CONFIG.presentedBy})`)}`,
    `DESCRIPTION:${icsEscape(details)}`,
    CARNIVAL_CONFIG.stallLocation ? `LOCATION:${icsEscape(CARNIVAL_CONFIG.stallLocation)}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}

export function downloadIcs() {
  const blob = new Blob([buildIcs()], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'bhad-ass-ru-carnival.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
