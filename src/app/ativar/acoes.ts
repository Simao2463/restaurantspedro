"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { COOKIE_DISPOSITIVO, criarValorDispositivo, iguais } from "@/lib/dispositivo"

// RF44: o admin ativa cada telemóvel uma vez com um código.
export async function ativar(_: string | null, form: FormData) {
  const codigo = String(form.get("codigo") ?? "").trim()
  const certo = process.env.CODIGO_ATIVACAO
  if (!certo || !process.env.SEGREDO_COOKIE) return "A aplicação ainda não está configurada (faltam variáveis)."
  if (!iguais(codigo, certo)) {
    await new Promise((r) => setTimeout(r, 1000)) // trava tentativas seguidas
    return "Código errado."
  }
  const loja = await cookies()
  loja.set(COOKIE_DISPOSITIVO, await criarValorDispositivo(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400, // máximo que os browsers aceitam
  })
  redirect("/entrar")
}
