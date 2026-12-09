import type { MetadataRoute } from "next"

// RNF1: instala-se com "Adicionar ao ecrã principal"
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Reservas S. Pedro",
    short_name: "Reservas",
    description: "Reservas do Restaurante S. Pedro",
    lang: "pt-PT",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#0a0a0a",
    icons: [
      { src: "/icones/192", sizes: "192x192", type: "image/png" },
      { src: "/icones/512", sizes: "512x512", type: "image/png" },
      { src: "/icones/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
