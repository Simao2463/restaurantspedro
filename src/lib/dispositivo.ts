// Cookie de telemóvel ativado (RF44): "<id>.<assinatura HMAC>".
// Funciona no middleware (Edge) e no servidor (Web Crypto).
export const COOKIE_DISPOSITIVO = "dispositivo"

async function assinar(texto: string) {
  const segredo = process.env.SEGREDO_COOKIE
  if (!segredo) throw new Error("Falta SEGREDO_COOKIE")
  const chave = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(segredo),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  )
  const assinatura = await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode(texto))
  return btoa(String.fromCharCode(...new Uint8Array(assinatura)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

export async function criarValorDispositivo() {
  const id = crypto.randomUUID()
  return `${id}.${await assinar(id)}`
}

export async function dispositivoValido(valor: string | undefined) {
  if (!valor || !process.env.SEGREDO_COOKIE) return false
  const [id, assinatura] = valor.split(".")
  if (!id || !assinatura) return false
  return iguais(assinatura, await assinar(id))
}

/** Comparação em tempo constante (códigos, PIN, assinaturas). */
export function iguais(a: string, b: string) {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  let diferenca = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diferenca |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diferenca === 0
}
