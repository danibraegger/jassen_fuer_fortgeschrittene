import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jassen für Fortgeschrittene",
    short_name: "Jassen",
    description:
      "Coiffeur-Terminfindung zu viert & Jahresrangliste im Schweizer Jasstafel-Stil.",
    start_url: "/",
    display: "standalone",
    background_color: "#173c28",
    theme_color: "#173c28",
    orientation: "portrait",
    lang: "de-CH",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
