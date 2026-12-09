import { ImageResponse } from "next/og"

// Ícone da app gerado (192 / 512 / 180 para iPhone)
export async function GET(_: Request, { params }: { params: Promise<{ tamanho: string }> }) {
  const lado = Math.min(Math.max(Number((await params).tamanho) || 192, 32), 1024)
  return new ImageResponse(
    (
      <div style={{
        width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
        background: "#0a0a0a", color: "#fafafa", fontSize: lado * 0.42, fontWeight: 700, letterSpacing: -lado * 0.02,
      }}>
        SP
      </div>
    ),
    { width: lado, height: lado },
  )
}

export function generateStaticParams() {
  return [{ tamanho: "180" }, { tamanho: "192" }, { tamanho: "512" }]
}
