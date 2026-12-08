import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "YOW Realty — Da Nang real estate",
    short_name: "YOW Realty",
    description:
      "Buy and rent houses, apartments and villas in Da Nang, Vietnam.",
    start_url: "/en",
    display: "standalone",
    background_color: "#F8F5EF",
    theme_color: "#10263C",
    lang: "en",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
