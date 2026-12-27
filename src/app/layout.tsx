import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jassen für Fortgeschrittene",
  description:
    "Terminfindung und Jahresrangliste für unsere Coiffeur-Jass-Runde zu viert.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <body className="min-h-screen text-[#231b12]">
        {children}
      </body>
    </html>
  );
}
