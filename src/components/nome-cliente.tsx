"use client"

import { UserCheck } from "lucide-react"
import { useEffect, useState } from "react"
import { Input } from "@/components/ui/input"
import { supabaseBrowser } from "@/lib/supabase/client"
import type { Cliente } from "@/lib/tipos"

export type ValorNome = { nome: string; cliente: Cliente | null }

// RF7: escreve-se só o nome; vão aparecendo os clientes registados que
// correspondem (também pelo telefone). Escolher um liga a reserva à ficha.
export function NomeCliente({ valor, onChange }: { valor: ValorNome; onChange: (v: ValorNome) => void }) {
  const [opcoes, setOpcoes] = useState<Cliente[]>([])
  const [aberto, setAberto] = useState(false)
  const [ativo, setAtivo] = useState(0)

  const texto = valor.nome.trim().replace(/[,()*%\\]/g, " ")
  // Sem acentos: "jose" encontra "José". Na pesquisa, vogais e "c" valem
  // qualquer letra; depois filtra-se aqui com o texto sem acentos.
  const padrao = semAcentos(texto).replace(/[aeiouc]/gi, "_")
  useEffect(() => {
    if (!aberto || valor.cliente || texto.length < 1) {
      setOpcoes([])
      return
    }
    const t = setTimeout(async () => {
      const { data } = await supabaseBrowser()
        .from("clientes").select("id, nome, telefone")
        .or(`nome.ilike.%${padrao}%,telefone.ilike.%${texto}%`)
        .order("nome").limit(40)
      const procura = semAcentos(texto).toLowerCase()
      setOpcoes(((data ?? []) as Cliente[])
        .filter((c) => semAcentos(c.nome).toLowerCase().includes(procura) || c.telefone.includes(texto))
        .slice(0, 8))
      setAtivo(0)
    }, 150)
    return () => clearTimeout(t)
  }, [texto, padrao, aberto, valor.cliente])

  function escolher(c: Cliente) {
    onChange({ nome: c.nome, cliente: c })
    setAberto(false)
  }

  return (
    <div className="relative">
      <Input
        role="combobox"
        aria-expanded={opcoes.length > 0}
        aria-controls="lista-clientes"
        aria-autocomplete="list"
        placeholder="Nome (ou telefone) de quem reserva"
        autoComplete="off"
        className="h-12 text-lg"
        value={valor.nome}
        onFocus={() => setAberto(true)}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
        onChange={(e) => { onChange({ nome: e.target.value, cliente: null }); setAberto(true) }}
        onKeyDown={(e) => {
          if (!opcoes.length) return
          if (e.key === "ArrowDown") { e.preventDefault(); setAtivo((a) => (a + 1) % opcoes.length) }
          if (e.key === "ArrowUp") { e.preventDefault(); setAtivo((a) => (a - 1 + opcoes.length) % opcoes.length) }
          if (e.key === "Enter") { e.preventDefault(); escolher(opcoes[ativo]) }
        }}
      />
      {valor.cliente && (
        <p className="mt-1 flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
          <UserCheck className="size-4" /> Cliente registado · {valor.cliente.telefone}
        </p>
      )}
      {opcoes.length > 0 && (
        <ul id="lista-clientes" role="listbox"
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-72 overflow-auto rounded-lg border bg-popover shadow-lg">
          {opcoes.map((c, i) => (
            <li key={c.id} role="option" aria-selected={i === ativo}>
              <button type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => escolher(c)}
                className={`flex w-full items-center justify-between px-3 py-3 text-left ${i === ativo ? "bg-muted" : ""}`}>
                <span className="font-medium">{c.nome}</span>
                <span className="text-sm text-muted-foreground">{c.telefone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function semAcentos(t: string) {
  return t.normalize("NFD").replace(/\p{Diacritic}/gu, "")
}
