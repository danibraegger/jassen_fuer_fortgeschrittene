export interface CalendarAttendee {
  name: string;
  email: string;
}

export interface CalendarEventInput {
  id: string;
  title: string;
  startsAt: string; // ISO string
  durationMinutes: number;
  location?: string;
  notes?: string;
  organizer?: CalendarAttendee;
  attendees: CalendarAttendee[];
  appUrl?: string;
}

function formatIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    date.getUTCFullYear().toString() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    "T" +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    "Z"
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function foldLine(line: string): string {
  const maxBytes = 75;
  if (line.length <= maxBytes) return line;
  const parts: string[] = [];
  let remaining = line;
  while (remaining.length > maxBytes) {
    parts.push(remaining.slice(0, maxBytes));
    remaining = " " + remaining.slice(maxBytes);
  }
  parts.push(remaining);
  return parts.join("\r\n");
}

export function generateIcsContent(
  event: CalendarEventInput,
  method: "REQUEST" | "PUBLISH" = "REQUEST"
): string {
  const start = new Date(event.startsAt);
  const end = new Date(start.getTime() + event.durationMinutes * 60_000);
  const now = new Date();

  const participantNames = event.attendees.map((a) => a.name).join(", ");
  const descriptionParts = [
    `Coiffeur-Jass zu viert!`,
    participantNames ? `Dabei (4/4): ${participantNames}` : "",
    event.notes ? `Notiz: ${event.notes}` : "",
    event.appUrl ? `Terminübersicht: ${event.appUrl}` : "",
  ].filter(Boolean);

  const organizerEmail =
    event.organizer?.email || "noreply@coiffeur-jass.local";
  const organizerName = event.organizer?.name || "Coiffeur-Jass";

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jassen fuer Fortgeschrittene//Coiffeur-Terminfindung//DE",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:coiffeur-${event.id}@jassen-fuer-fortgeschrittene.ch`,
    `DTSTAMP:${formatIcsUtc(now)}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join("\n"))}`,
    `STATUS:CONFIRMED`,
    `SEQUENCE:0`,
    `ORGANIZER;CN=${escapeIcsText(organizerName)}:mailto:${organizerEmail}`,
  ];

  if (event.location?.trim()) {
    lines.push(`LOCATION:${escapeIcsText(event.location.trim())}`);
  }

  for (const attendee of event.attendees) {
    if (!attendee.email) continue;
    lines.push(
      `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN=${escapeIcsText(
        attendee.name
      )}:mailto:${attendee.email}`
    );
  }

  lines.push("END:VEVENT", "END:VCALENDAR");

  return lines.map(foldLine).join("\r\n") + "\r\n";
}

export function buildGoogleCalendarUrl(event: CalendarEventInput): string {
  const start = new Date(event.startsAt);
  const end = new Date(start.getTime() + event.durationMinutes * 60_000);
  const participants = event.attendees.map((a) => a.name).join(", ");
  const details = [
    "Coiffeur-Jass zu viert!",
    participants ? `Teilnehmer: ${participants}` : "",
    event.notes ? `Notiz: ${event.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${formatIcsUtc(start)}/${formatIcsUtc(end)}`,
    details,
  });

  if (event.location?.trim()) {
    params.set("location", event.location.trim());
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOutlookCalendarUrl(event: CalendarEventInput): string {
  const start = new Date(event.startsAt);
  const end = new Date(start.getTime() + event.durationMinutes * 60_000);
  const participants = event.attendees.map((a) => a.name).join(", ");
  const body = [
    "Coiffeur-Jass zu viert!",
    participants ? `Teilnehmer: ${participants}` : "",
    event.notes ? `Notiz: ${event.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: event.title,
    startdt: start.toISOString(),
    enddt: end.toISOString(),
    body,
  });

  if (event.location?.trim()) {
    params.set("location", event.location.trim());
  }

  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}
