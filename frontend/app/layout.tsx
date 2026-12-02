import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import HeaderScrollState from "@/components/HeaderScrollState";
import { LanguageProvider } from "@/components/LanguageProvider";
import "./globals.css";
import "./premium.css";

const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  variable: "--font-arabic",
  weight: ["400", "500", "600", "700"]
});

export const metadata: Metadata = {
  metadataBase: new URL("https://linkumrah.com"),
  title: "Umrah Link | Connecting you to what matters",
  description:
    "Pilgrimage support, personal learning and professional expertise — all in one trusted place",
  alternates: {
    canonical: "/"
  },
  icons: {
    icon: "/umrah-link-logo.png",
    shortcut: "/umrah-link-logo.png",
    apple: "/umrah-link-logo.png"
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr">
      <body className={arabic.variable}>
        <HeaderScrollState />
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
