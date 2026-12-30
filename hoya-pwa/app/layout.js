import "leaflet/dist/leaflet.css";
import "./style.css";

export const metadata = { title: "Hoya, stationnement à Douala", manifest: "/manifest.webmanifest" };
export const viewport = { themeColor: "#1250a0", width: "device-width", initialScale: 1 };

export default function Layout({ children }) {
  return (
    <html lang="fr">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;700;900&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
