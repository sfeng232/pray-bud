import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PrayBud",
    short_name: "PrayBud",
    description: "Your prayer list: people, requests, scripture and a daily reminder.",
    start_url: "/",
    display: "standalone",
    background_color: "#4a2b6b",
    theme_color: "#4a2b6b",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
