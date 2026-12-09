"use client"

import { useActionState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ativar } from "./acoes"

export default function Ativar() {
  const [erro, acao, aEnviar] = useActionState(ativar, null)
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Ativar este telemóvel</h1>
        <p className="mt-2 text-muted-foreground">
          Escreve o código de ativação que o administrador te deu. Só é preciso fazer isto uma vez.
        </p>
      </div>
      <form action={acao} className="flex flex-col gap-3">
        <Input
          name="codigo"
          type="password"
          autoComplete="off"
          placeholder="Código de ativação"
          className="h-12 text-lg"
          required
          autoFocus
        />
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <Button type="submit" className="h-12 text-base" disabled={aEnviar}>
          {aEnviar ? "A verificar…" : "Ativar"}
        </Button>
      </form>
    </main>
  )
}
