import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Anco",
    short_name: "Anco",
    description:
      "Para quem estuda inglês sozinho, desistiu do Anki por ser complicado e quer algo rápido no celular.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F4F0FF",
    theme_color: "#FF4F81",
    icons: [
      {
        src: "/pwa-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
