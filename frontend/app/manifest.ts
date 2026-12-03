import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rido — Rides in Dhaka",
    short_name: "Rido",
    description:
      "Book and manage rides in Dhaka with upfront BDT fares, nearby GPS driver matching, live tracking, and verified ratings.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#113b30",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
