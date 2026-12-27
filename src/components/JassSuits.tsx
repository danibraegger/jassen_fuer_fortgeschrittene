import type { SVGProps } from "react";

export function EichelIcon({ className = "h-5 w-5", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-label="Eichel" {...props}>
      {/* Stiel */}
      <path
        d="M16 3.5C16.2 5.2 16.8 6.5 18 7.4"
        stroke="#5c3a18"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Eichel-Kappe */}
      <path
        d="M7.5 13C7.5 8.8 11.2 6.8 16 6.8C20.8 6.8 24.5 8.8 24.5 13C24.5 14.3 23.4 15.2 22 15.2H10C8.6 15.2 7.5 14.3 7.5 13Z"
        fill="#7c4a1d"
        stroke="#4a2b0f"
        strokeWidth="1.4"
      />
      {/* Kreuzmuster auf der Kappe */}
      <path
        d="M11 9.5L13.5 13.5M16 8.5L16 14M21 9.5L18.5 13.5"
        stroke="#d6a564"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      {/* Eichel-Frucht (klassisch Grün-Gold wie auf Deutschschweizer Karten) */}
      <path
        d="M9.6 15.2H22.4C22.4 22 19.6 26.8 16 28.5C12.4 26.8 9.6 22 9.6 15.2Z"
        fill="#1e5c34"
        stroke="#133d22"
        strokeWidth="1.4"
      />
      {/* Glanzlicht */}
      <path
        d="M13 17.5C13 21 14 23.8 15.5 25.5"
        stroke="#86c79c"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}

export function SchellenIcon({ className = "h-5 w-5", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-label="Schellen" {...props}>
      {/* Öse oben */}
      <circle cx="16" cy="5.8" r="2.3" stroke="#7c4a1d" strokeWidth="1.8" fill="#f5c542" />
      {/* Obere goldene Hälfte */}
      <path
        d="M6.5 16.5C6.5 11.2 10.7 7.5 16 7.5C21.3 7.5 25.5 11.2 25.5 16.5H6.5Z"
        fill="#eab308"
        stroke="#78350f"
        strokeWidth="1.4"
      />
      {/* Untere Hälfte mit Schlitz */}
      <path
        d="M6.5 16.5H25.5C25.5 22.3 21.3 26.8 16 26.8C10.7 26.8 6.5 22.3 6.5 16.5Z"
        fill="#d97706"
        stroke="#78350f"
        strokeWidth="1.4"
      />
      {/* Mittelband */}
      <rect x="5.8" y="15.2" width="20.4" height="2.6" rx="1.3" fill="#fef08a" stroke="#78350f" strokeWidth="1.2" />
      {/* Schellen-Schlitz & Löcher */}
      <path d="M10.5 21.8H21.5" stroke="#451a03" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="10.5" cy="21.8" r="1.7" fill="#451a03" />
      <circle cx="21.5" cy="21.8" r="1.7" fill="#451a03" />
    </svg>
  );
}

export function RoseIcon({ className = "h-5 w-5", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-label="Rose" {...props}>
      {/* Grüne Kelchblätter */}
      <path
        d="M16 4L18.5 10.5L25.5 7.5L21.5 14L28 16L21.5 18L25.5 24.5L18.5 21.5L16 28L13.5 21.5L6.5 24.5L10.5 18L4 16L10.5 14L6.5 7.5L13.5 10.5L16 4Z"
        fill="#166534"
      />
      {/* 5 rote Blütenblätter */}
      <circle cx="16" cy="9.5" r="4.5" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.1" />
      <circle cx="22.2" cy="14" r="4.5" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.1" />
      <circle cx="19.8" cy="21.2" r="4.5" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.1" />
      <circle cx="12.2" cy="21.2" r="4.5" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.1" />
      <circle cx="9.8" cy="14" r="4.5" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.1" />
      {/* Goldgelbes Blütenherz */}
      <circle cx="16" cy="16" r="4.2" fill="#f59e0b" stroke="#7f1d1d" strokeWidth="1.2" />
      <circle cx="16" cy="16" r="1.5" fill="#fef08a" />
    </svg>
  );
}

export function SchiltenIcon({ className = "h-5 w-5", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-label="Schilten" {...props}>
      {/* Klassischer Wappenschild */}
      <path
        d="M7 6.5C10.5 5.3 13.5 5 16 5C18.5 5 21.5 5.3 25 6.5V16.2C25 22.3 20.8 26.2 16 28.2C11.2 26.2 7 22.3 7 16.2V6.5Z"
        fill="#1e3a5f"
        stroke="#0f233d"
        strokeWidth="1.5"
      />
      {/* Goldener Innenrahmen */}
      <path
        d="M9.4 8.5C11.8 7.8 14 7.5 16 7.5C18 7.5 20.2 7.8 22.6 8.5V16C22.6 20.6 19.5 23.6 16 25.3C12.5 23.6 9.4 20.6 9.4 16V8.5Z"
        stroke="#eab308"
        strokeWidth="1.3"
        fill="none"
      />
      {/* Wappen-Kreuz / Band */}
      <path d="M16 9.5V22.5M11.5 15.2H20.5" stroke="#fef3c7" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export const JASS_SUITS = [
  { key: "eichel", label: "Eichel", Icon: EichelIcon },
  { key: "schellen", label: "Schellen", Icon: SchellenIcon },
  { key: "rose", label: "Rose", Icon: RoseIcon },
  { key: "schilten", label: "Schilten", Icon: SchiltenIcon },
] as const;

export function JassSuitEmblem({ size = "sm" }: { size?: "sm" | "md" }) {
  const iconCls = size === "md" ? "h-5 w-5" : "h-4 w-4";
  return (
    <div
      className={`grid shrink-0 grid-cols-2 gap-0.5 rounded-xl border border-[#d6b873]/70 bg-[#fbf5e6] shadow-xs ${
        size === "md" ? "p-2" : "p-1.5"
      }`}
      aria-hidden="true"
    >
      <EichelIcon className={iconCls} />
      <SchellenIcon className={iconCls} />
      <RoseIcon className={iconCls} />
      <SchiltenIcon className={iconCls} />
    </div>
  );
}
