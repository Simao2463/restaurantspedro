"use client"

import { ChefHat, ShieldCheck, Users } from "lucide-react"
import { useState, useTransition } from "react"
import { BotaoTema } from "@/components/tema"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { Perfil } from "@/lib/tipos"
import { entrar } from "./acoes"

// Ecrã de boas-vindas (RF42): Chefe (PIN), Colaborador (um toque), Admin (palavra-passe)
export default function Entrar() {
  const [pedir, setPedir] = useState<"chefe" | "admin" | null>(null)
  const [segredo, setSegredo] = useState("")
  const [erro, setErro] = useState<string | null>(null)
  const [aEntrar, iniciar] = useTransition()

  function ir(perfil: Perfil, valor = "") {
    setErro(null)
    iniciar(async () => {
      const resposta = await entrar(perfil, valor)
      if (resposta) setErro(resposta)
    })
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 p-6">
      <div className="absolute top-3 right-3"><BotaoTema /></div>
      <div className="text-center">
        <h1 className="text-3xl font-semibold">Restaurante S. Pedro</h1>
        <p className="mt-2 text-muted-foreground">Quem vai usar a aplicação?</p>
      </div>

      {pedir ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => { e.preventDefault(); ir(pedir, segredo) }}
        >
          <label className="text-lg font-medium">
            {pedir === "chefe" ? "PIN do chefe" : "Palavra-passe de admin"}
          </label>
          <Input
            type="password"
            inputMode={pedir === "chefe" ? "numeric" : undefined}
            autoComplete={pedir === "admin" ? "current-password" : "off"}
            value={segredo}
            onChange={(e) => setSegredo(e.target.value)}
            className="h-14 text-center text-2xl tracking-widest"
            autoFocus
            required
          />
          {erro && <p className="text-sm text-destructive">{erro}</p>}
          <Button type="submit" className="h-14 text-lg" disabled={aEntrar}>
            {aEntrar ? "A entrar…" : "Entrar"}
          </Button>
          <Button type="button" variant="ghost" className="h-12"
            onClick={() => { setPedir(null); setSegredo(""); setErro(null) }}>
            Voltar
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <Button className="h-20 justify-start gap-4 px-6 text-xl" onClick={() => setPedir("chefe")}>
            <ChefHat className="size-7" /> Chefe
          </Button>
          <Button variant="secondary" className="h-20 justify-start gap-4 px-6 text-xl"
            disabled={aEntrar} onClick={() => ir("colaborador")}>
            <Users className="size-7" /> {aEntrar ? "A entrar…" : "Colaborador"}
          </Button>
          <Button variant="outline" className="h-14 justify-start gap-4 px-6 text-base" onClick={() => setPedir("admin")}>
            <ShieldCheck className="size-5" /> Admin
          </Button>
          {erro && <p className="text-center text-sm text-destructive">{erro}</p>}
        </div>
      )}
    </main>
  )
}
