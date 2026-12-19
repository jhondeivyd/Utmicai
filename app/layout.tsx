import "./globals.css";
import type { Viewport } from "next";

export const metadata = {
  title: "UtmCai",
  description: "Rastreamento de vendas por UTM",
  manifest: "/manifest.webmanifest",
  applicationName: "UtmCai",
  appleWebApp: { capable: true, title: "UtmCai", statusBarStyle: "black-translucent" as const },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" }
};

export const viewport: Viewport = {
  themeColor: "#0a0c13",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="pt-BR"><body>{children}</body></html>);
}
