import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Hoya, stationnement à Douala",
    short_name: "Hoya",
    description: "Trouvez et réservez votre place de stationnement.",
    lang: "fr",
    start_url: "/home/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#facc15",
    icons: [
      { src: "/logof.png", sizes: "192x192", type: "image/png" },
      { src: "/logof.png", sizes: "512x512", type: "image/png" },
      { src: "/logof.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
