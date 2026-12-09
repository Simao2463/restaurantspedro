"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { EMAIL_CONTA } from "@/lib/contas"
import { COOKIE_DISPOSITIVO, dispositivoValido, iguais } from "@/lib/dispositivo"
import { supabaseServidor } from "@/lib/supabase/server"
import type { Perfil } from "@/lib/tipos"

// RF42, RF45: uma conta por perfil. As palavras-passe do chefe e do
// colaborador ficam só no servidor; o admin escreve a sua.
export async function entrar(perfil: Perfil, segredo: string): Promise<string | null> {
  const loja = await cookies()
  if (!(await dispositivoValido(loja.get(COOKIE_DISPOSITIVO)?.value))) {
    return "Este telemóvel não está ativado."
  }

  let senha: string | undefined
  if (perfil === "colaborador") {
    senha = process.env.SENHA_CONTA_COLABORADOR
  } else if (perfil === "chefe") {
    const pin = process.env.PIN_CHEFE
    if (!pin || !iguais(segredo, pin)) {
      await new Promise((r) => setTimeout(r, 1000))
      return "PIN errado."
    }
    senha = process.env.SENHA_CONTA_CHEFE
  } else {
    senha = segredo
  }
  if (!senha) return "A aplicação ainda não está configurada (faltam variáveis)."

  const supabase = await supabaseServidor()
  const { data, error } = await supabase.auth.signInWithPassword({ email: EMAIL_CONTA[perfil], password: senha })
  if (error) {
    await new Promise((r) => setTimeout(r, 1000))
    return perfil === "admin" ? "Palavra-passe errada." : "Não foi possível entrar. Avisa o administrador."
  }

  // A conta tem de existir em utilizadores, ativa e com este perfil (RF15a)
  const { data: conta, error: erroConta } = await supabase
    .from("utilizadores").select("perfil, ativo").eq("id", data.user.id).maybeSingle()
  const problema = erroConta ? `Erro a ler a conta: ${erroConta.message}`
    : !conta ? "Esta conta não está ligada na tabela utilizadores. Avisa o administrador."
      : !conta.ativo ? "Esta conta está desativada."
        : conta.perfil !== perfil ? `Esta conta está registada como ${conta.perfil}, não ${perfil}.`
          : null
  if (problema) {
    await supabase.auth.signOut()
    return problema
  }
  redirect("/")
}

export async function sair() {
  const supabase = await supabaseServidor()
  await supabase.auth.signOut()
  redirect("/entrar")
}
