import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { COOKIE_DISPOSITIVO, dispositivoValido } from "@/lib/dispositivo"

// 1. Telemóvel não ativado -> /ativar (RF44)
// 2. Sem sessão -> /entrar (RF42)
// 3. Renova a sessão do Supabase (fica sempre iniciada, RNF6)
export async function middleware(pedido: NextRequest) {
  const caminho = pedido.nextUrl.pathname
  const ativado = await dispositivoValido(pedido.cookies.get(COOKIE_DISPOSITIVO)?.value)

  if (!ativado) {
    return caminho === "/ativar" ? NextResponse.next() : redirecionar(pedido, "/ativar")
  }
  if (caminho === "/ativar") return redirecionar(pedido, "/")

  let resposta = NextResponse.next({ request: pedido })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => pedido.cookies.getAll(),
        setAll: (lista) => {
          lista.forEach(({ name, value }) => pedido.cookies.set(name, value))
          resposta = NextResponse.next({ request: pedido })
          lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options))
        },
      },
    },
  )
  const { data } = await supabase.auth.getUser()

  if (!data.user && caminho !== "/entrar") return redirecionar(pedido, "/entrar")
  return resposta
}

function redirecionar(pedido: NextRequest, para: string) {
  const url = pedido.nextUrl.clone()
  url.pathname = para
  url.search = ""
  return NextResponse.redirect(url)
}

export const config = {
  // Tudo menos ficheiros estáticos, ícones, manifest e service worker
  matcher: ["/((?!_next/static|_next/image|icon|apple-icon|icones/|manifest.webmanifest|sw.js|swe-worker).*)"],
}
