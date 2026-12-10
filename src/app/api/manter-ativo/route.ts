import { createClient } from "@supabase/supabase-js"
import { EMAIL_CONTA } from "@/lib/contas"
import { hojeISO, somarDias } from "@/lib/datas"
import { iguais } from "@/lib/dispositivo"

// RNF7: o plano gratuito do Supabase pausa o projeto ao fim de ~1 semana sem atividade.
// O Vercel Cron (vercel.json) chama esta rota todos os dias com
// "Authorization: Bearer <CRON_SECRET>" e ela faz uma consulta real à base de dados.
export const dynamic = "force-dynamic"

export async function GET(pedido: Request) {
  const segredo = process.env.CRON_SECRET
  const senha = process.env.SENHA_CONTA_COLABORADOR
  if (!segredo || !senha) return Response.json({ erro: "Faltam variáveis no servidor." }, { status: 500 })
  if (!iguais(pedido.headers.get("authorization") ?? "", `Bearer ${segredo}`)) {
    return Response.json({ erro: "Não autorizado." }, { status: 401 })
  }

  // Sem sessão o RLS não deixa ler nada: entra como colaborador, só para esta consulta
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error: erroLogin } = await sb.auth.signInWithPassword({ email: EMAIL_CONTA.colaborador, password: senha })
  if (erroLogin) return Response.json({ erro: `Login: ${erroLogin.message}` }, { status: 502 })

  // Reservas de amanhã (a consulta indicada no CLAUDE.md)
  const amanha = somarDias(hojeISO(), 1)
  const { count, error } = await sb.from("reservas")
    .select("id, servicos!inner(data)", { count: "exact", head: true })
    .eq("servicos.data", amanha)
  await sb.auth.signOut()
  if (error) return Response.json({ erro: error.message }, { status: 502 })

  return Response.json({ ok: true, amanha, reservas: count })
}
