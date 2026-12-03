import type {Metadata} from "next";
import type {ReactNode} from "react";
import "./globals.css";
import StoreProvider from "@/lib/StoreProvider";
import SiteShell from "@/components/SiteShell";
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
export default function RootLayout({children}:{children:ReactNode}) {
  return <html lang="en"><body><StoreProvider><SiteShell>{children}</SiteShell></StoreProvider></body></html>;
}
