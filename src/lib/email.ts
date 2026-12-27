import {
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  generateIcsContent,
  type CalendarEventInput,
} from "@/lib/calendar";
import { getEnv } from "@/lib/env";

export interface EmailSendResult {
  sent: boolean;
  provider: "brevo" | "resend" | "smtp" | "none";
  recipients: string[];
  message: string;
}

function parseSender(fromRaw: string): { name: string; email: string } {
  const match = fromRaw.match(/^(.*)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^"|"$/g, "") || "Jassen für Fortgeschrittene",
      email: match[2].trim(),
    };
  }
  return {
    name: "Jassen für Fortgeschrittene",
    email: fromRaw.trim(),
  };
}

function formatGermanDateTime(iso: string): string {
  return new Intl.DateTimeFormat("de-CH", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Zurich",
  }).format(new Date(iso));
}

export async function sendCalendarInviteEmail(
  event: CalendarEventInput
): Promise<EmailSendResult> {
  const recipients = event.attendees
    .map((a) => a.email)
    .filter((email): email is string => Boolean(email && email.includes("@")));

  if (recipients.length === 0) {
    return {
      sent: false,
      provider: "none",
      recipients: [],
      message: "Keine gültigen E-Mail-Adressen für die Einladung gefunden.",
    };
  }

  const fromAddress =
    getEnv("EMAIL_FROM") ||
    getEnv("SMTP_USER") ||
    "Jassen für Fortgeschrittene <onboarding@resend.dev>";
  const parsedFrom = parseSender(fromAddress);

  // Für Gmail-Kalender-Erkennung muss ORGANIZER mit dem E-Mail-Absender übereinstimmen
  const icsEvent: CalendarEventInput = {
    ...event,
    organizer: parsedFrom,
  };
  const icsContent = generateIcsContent(icsEvent, "REQUEST");
  const googleCalUrl = buildGoogleCalendarUrl(icsEvent);
  const outlookCalUrl = buildOutlookCalendarUrl(icsEvent);
  const formattedDate = formatGermanDateTime(event.startsAt);
  const participantList = event.attendees.map((a) => a.name).join(", ");

  const subject = `Termin bestätigt: ${event.title} (${formattedDate})`;
  const textBody = [
    `Hoi zäme!`,
    ``,
    `Euer Coiffeur-Termin ist komplett (4/4 Zusagen) und findet statt:`,
    ``,
    `Termin: ${event.title}`,
    `Wann: ${formattedDate} (${event.durationMinutes} Min.)`,
    event.location ? `Wo: ${event.location}` : null,
    `Dabei: ${participantList}`,
    event.notes ? `Notiz: ${event.notes}` : null,
    ``,
    `Im Anhang findet ihr die Kalendereinladung (invite.ics).`,
    `Direkt in Google Kalender eintragen: ${googleCalUrl}`,
    ``,
    `Guet Jass!`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1c1917;">
      <div style="background: #14532d; color: #fefce8; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <p style="margin: 0; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.85;">Jassen für Fortgeschrittene</p>
        <h1 style="margin: 6px 0 0; font-size: 22px;">Termin bestätigt (4/4)</h1>
      </div>
      <div style="border: 1px solid #e7e5e4; border-top: none; padding: 24px; border-radius: 0 0 12px 12px; background: #ffffff;">
        <p style="margin-top: 0;">Hoi zäme! Vier Spieler haben zugesagt – euer Coiffeur-Termin ist fixiert:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
          <tr>
            <td style="padding: 8px 0; color: #78716c; width: 110px;">Anlass</td>
            <td style="padding: 8px 0; font-weight: 600;">${escapeHtml(event.title)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #78716c;">Wann</td>
            <td style="padding: 8px 0; font-weight: 600;">${escapeHtml(formattedDate)} (${event.durationMinutes} Min.)</td>
          </tr>
          ${
            event.location
              ? `<tr><td style="padding: 8px 0; color: #78716c;">Wo</td><td style="padding: 8px 0;">${escapeHtml(event.location)}</td></tr>`
              : ""
          }
          <tr>
            <td style="padding: 8px 0; color: #78716c;">Runde (4/4)</td>
            <td style="padding: 8px 0;">${escapeHtml(participantList)}</td>
          </tr>
          ${
            event.notes
              ? `<tr><td style="padding: 8px 0; color: #78716c;">Notiz</td><td style="padding: 8px 0;">${escapeHtml(event.notes)}</td></tr>`
              : ""
          }
        </table>
        <div style="margin: 22px 0 18px;">
          <a href="${escapeHtml(googleCalUrl)}" style="display: inline-block; background: #173c28; color: #fef7e4; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-weight: 600; font-size: 14px; margin-right: 10px;">
            + In Google Kalender eintragen
          </a>
          <a href="${escapeHtml(outlookCalUrl)}" style="display: inline-block; background: #f5ebd6; color: #231b12; text-decoration: none; padding: 12px 16px; border-radius: 10px; font-weight: 600; font-size: 13px; border: 1px solid #d5c39e;">
            Outlook Kalender
          </a>
        </div>
        <p style="font-size: 13px; color: #5c4c38; margin-bottom: 0;">
          Zusätzlich hängt die Kalendereinladung (<strong>invite.ics</strong>) für Apple Kalender &amp; Co. direkt an dieser E-Mail.
        </p>
      </div>
    </div>
  `;

  // Variante A: Brevo API (300 Mails/Tag gratis, ohne eigene Domain nutzbar)
  if (getEnv("BREVO_API_KEY")) {
    const sender = parseSender(fromAddress);
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": getEnv("BREVO_API_KEY")!,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender,
        to: event.attendees
          .filter((a) => Boolean(a.email && a.email.includes("@")))
          .map((a) => ({ email: a.email, name: a.name })),
        subject,
        textContent: textBody,
        htmlContent: htmlBody,
        attachment: [
          {
            name: "invite.ics",
            content: Buffer.from(icsContent, "utf-8").toString("base64"),
          },
        ],
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Brevo Fehler (${res.status}): ${errorText}`);
    }

    return {
      sent: true,
      provider: "brevo",
      recipients,
      message: `Kalendereinladung per Brevo an ${recipients.length} Personen verschickt.`,
    };
  }

  // Variante B: Resend API
  if (getEnv("RESEND_API_KEY")) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getEnv("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: recipients,
        subject,
        text: textBody,
        html: htmlBody,
        attachments: [
          {
            filename: "invite.ics",
            content: Buffer.from(icsContent, "utf-8").toString("base64"),
            content_type: "text/calendar; method=REQUEST; charset=utf-8",
          },
        ],
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Resend Fehler (${res.status}): ${errorText}`);
    }

    return {
      sent: true,
      provider: "resend",
      recipients,
      message: `Kalendereinladung per Resend an ${recipients.length} Personen verschickt.`,
    };
  }

  // Variante B: SMTP via Nodemailer (lazy import für Cloudflare-Workers-Kompatibilität)
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const nodemailer = (await import("nodemailer")).default;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: fromAddress,
      to: recipients.join(", "),
      subject,
      text: textBody,
      html: htmlBody,
      icalEvent: {
        filename: "coiffeur-termin.ics",
        method: "REQUEST",
        content: icsContent,
      },
    });

    return {
      sent: true,
      provider: "smtp",
      recipients,
      message: `Kalendereinladung per SMTP an ${recipients.length} Personen verschickt.`,
    };
  }

  // Kein E-Mail-Provider konfiguriert -> Hinweis zurückgeben (Download/.ics in UI funktioniert trotzdem)
  return {
    sent: false,
    provider: "none",
    recipients,
    message:
      "Kein E-Mail-Provider (BREVO_API_KEY, RESEND_API_KEY oder SMTP_*) konfiguriert. Die .ics-Einladung und Kalender-Links stehen direkt in der App bereit.",
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendPasswordResetEmail(input: {
  to: string;
  displayName: string;
  resetUrl: string;
}): Promise<EmailSendResult> {
  const fromAddress =
    getEnv("EMAIL_FROM") ||
    getEnv("SMTP_USER") ||
    "Jassen für Fortgeschrittene <onboarding@resend.dev>";

  const subject = "Passwort zurücksetzen · Jassen für Fortgeschrittene";
  const textBody = [
    `Hoi ${input.displayName},`,
    ``,
    `du hast angefragt, dein Passwort für «Jassen für Fortgeschrittene» zurückzusetzen.`,
    `Über den folgenden Link kannst du ein neues Passwort vergeben (gültig für 1 Stunde):`,
    ``,
    input.resetUrl,
    ``,
    `Falls du das nicht warst, kannst du diese E-Mail einfach ignorieren.`,
  ].join("\n");

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; color: #231b12;">
      <div style="background: #173c28; color: #fef7e4; padding: 20px 24px; border-radius: 12px 12px 0 0; border-bottom: 3px solid #c8962e;">
        <h1 style="margin: 0; font-size: 20px; font-family: Georgia, serif;">Jassen für Fortgeschrittene</h1>
      </div>
      <div style="border: 1px solid #d5c39e; border-top: none; padding: 24px; border-radius: 0 0 12px 12px; background: #fcf8ee;">
        <p style="margin-top: 0;">Hoi ${escapeHtml(input.displayName)},</p>
        <p>über den folgenden Button kannst du ein neues Passwort festlegen (der Link ist <strong>1 Stunde</strong> gültig):</p>
        <p style="margin: 24px 0;">
          <a href="${escapeHtml(input.resetUrl)}" style="display: inline-block; background: #173c28; color: #fef7e4; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-weight: 600;">
            Neues Passwort festlegen
          </a>
        </p>
        <p style="font-size: 12px; color: #756248; margin-bottom: 0;">
          Falls du kein neues Passwort angefordert hast, kannst du diese E-Mail einfach ignorieren.
        </p>
      </div>
    </div>
  `;

  if (getEnv("BREVO_API_KEY")) {
    const sender = parseSender(fromAddress);
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": getEnv("BREVO_API_KEY")!,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender,
        to: [{ email: input.to, name: input.displayName }],
        subject,
        textContent: textBody,
        htmlContent: htmlBody,
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Brevo Fehler (${res.status}): ${errorText}`);
    }

    return {
      sent: true,
      provider: "brevo",
      recipients: [input.to],
      message: "Reset-Link wurde per Brevo verschickt.",
    };
  }

  if (getEnv("RESEND_API_KEY")) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getEnv("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [input.to],
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Resend Fehler (${res.status}): ${errorText}`);
    }

    return {
      sent: true,
      provider: "resend",
      recipients: [input.to],
      message: "Reset-Link wurde per E-Mail verschickt.",
    };
  }

  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const nodemailer = (await import("nodemailer")).default;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: fromAddress,
      to: input.to,
      subject,
      text: textBody,
      html: htmlBody,
    });

    return {
      sent: true,
      provider: "smtp",
      recipients: [input.to],
      message: "Reset-Link wurde per E-Mail verschickt.",
    };
  }

  return {
    sent: false,
    provider: "none",
    recipients: [input.to],
    message:
      "Kein E-Mail-Versand (RESEND_API_KEY oder SMTP) konfiguriert. Bitte zuerst E-Mail-Versand einrichten.",
  };
}

export async function sendNewAppointmentEmail(input: {
  recipients: { name: string; email: string }[];
  creatorName: string;
  title: string;
  startsAt: string;
  appUrl: string;
}): Promise<EmailSendResult> {
  const validRecipients = input.recipients.filter((r) =>
    Boolean(r.email && r.email.includes("@"))
  );
  if (validRecipients.length === 0) {
    return {
      sent: false,
      provider: "none",
      recipients: [],
      message: "Keine Empfänger mit aktivierter E-Mail-Benachrichtigung.",
    };
  }

  const fromAddress =
    getEnv("EMAIL_FROM") ||
    getEnv("SMTP_USER") ||
    "Jassen für Fortgeschrittene <onboarding@resend.dev>";

  const formattedDate = formatGermanDateTime(input.startsAt);
  const subject = `Neuer Jass-Termin vorgeschlagen: ${formattedDate}`;
  const textBody = [
    `Hoi zäme!`,
    ``,
    `${input.creatorName} hat einen neuen Termin für «${input.title}» vorgeschlagen:`,
    `Wann: ${formattedDate} Uhr`,
    ``,
    `Jetzt in der App zusagen oder ablehnen:`,
    input.appUrl,
    ``,
    `Guet Jass!`,
  ].join("\n");

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; color: #231b12;">
      <div style="background: #173c28; color: #fef7e4; padding: 20px 24px; border-radius: 12px 12px 0 0; border-bottom: 3px solid #c8962e;">
        <h1 style="margin: 0; font-size: 20px; font-family: Georgia, serif;">Jassen für Fortgeschrittene</h1>
      </div>
      <div style="border: 1px solid #d5c39e; border-top: none; padding: 24px; border-radius: 0 0 12px 12px; background: #fcf8ee;">
        <p style="margin-top: 0;">Hoi zäme!</p>
        <p><strong>${escapeHtml(input.creatorName)}</strong> hat einen neuen Termin vorgeschlagen:</p>
        <div style="background: #202528; color: #f6f1e4; border: 3px solid #7d5228; border-radius: 10px; padding: 14px 18px; margin: 16px 0;">
          <div style="font-weight: 700; font-size: 16px; color: #f7e7ae;">${escapeHtml(input.title)}</div>
          <div style="margin-top: 4px; font-size: 14px;">${escapeHtml(formattedDate)} Uhr</div>
        </div>
        <p style="margin: 22px 0 0;">
          <a href="${escapeHtml(input.appUrl)}" style="display: inline-block; background: #173c28; color: #fef7e4; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-weight: 600; font-size: 14px;">
            Jetzt abstimmen
          </a>
        </p>
      </div>
    </div>
  `;

  if (getEnv("BREVO_API_KEY")) {
    const sender = parseSender(fromAddress);
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": getEnv("BREVO_API_KEY")!,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender,
        to: validRecipients.map((r) => ({ email: r.email, name: r.name })),
        subject,
        textContent: textBody,
        htmlContent: htmlBody,
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Brevo Fehler (${res.status}): ${errorText}`);
    }

    return {
      sent: true,
      provider: "brevo",
      recipients: validRecipients.map((r) => r.email),
      message: `Termin-Benachrichtigung an ${validRecipients.length} Personen verschickt.`,
    };
  }

  if (getEnv("RESEND_API_KEY")) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getEnv("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: validRecipients.map((r) => r.email),
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Resend Fehler (${res.status}): ${errorText}`);
    }

    return {
      sent: true,
      provider: "resend",
      recipients: validRecipients.map((r) => r.email),
      message: `Termin-Benachrichtigung an ${validRecipients.length} Personen verschickt.`,
    };
  }

  return {
    sent: false,
    provider: "none",
    recipients: validRecipients.map((r) => r.email),
    message: "Kein E-Mail-Provider konfiguriert.",
  };
}
