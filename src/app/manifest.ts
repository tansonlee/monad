import type { MetadataRoute } from "next";
import { appName } from "@/lib/staging";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: appName,
    short_name: appName,
    start_url: "/",
    display: "standalone",
    background_color: "#0f1b33",
    theme_color: "#0f1b33",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
