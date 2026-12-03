import type { Metadata } from "next";
import type { ReactNode } from "react";
import { IBM_Plex_Sans, Newsreader, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import StoreProvider from "@/lib/StoreProvider";
import { UiProvider } from "@/lib/UiContext";
import SiteShell from "@/components/SiteShell";
import PwaRegister from "@/components/PwaRegister";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bn",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Rido | Rides in Dhaka", template: "%s | Rido" },
  description:
    "Book and manage your rides in Dhaka with upfront BDT fares, nearby GPS driver matching, live tracking, and two-way verified ratings.",
  openGraph: {
    title: "Rido | Rides in Dhaka",
    description:
      "Upfront BDT fares, nearby GPS driver matching, live trip tracking, and verified ratings across Dhaka.",
    siteName: "Rido",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${newsreader.variable} ${notoBengali.variable}`}
      suppressHydrationWarning
    >
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: "Rido",
              applicationCategory: "TravelApplication",
              operatingSystem: "Web",
              areaServed: "Dhaka, Bangladesh",
              offers: {
                "@type": "Offer",
                priceCurrency: "BDT",
              },
            }),
          }}
        />
        <PwaRegister />
        <UiProvider>
          <StoreProvider>
            <SiteShell>{children}</SiteShell>
          </StoreProvider>
        </UiProvider>
      </body>
    </html>
  );
}
