"use client"

import { Printer, WifiOff } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { Suspense, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { dataPorExtenso, hojeISO } from "@/lib/datas"
import { supabaseBrowser } from "@/lib/supabase/client"
import { NOME_SERVICO, type TipoServico } from "@/lib/tipos"

type Linha = { hora: string; nome: string; pessoas: number | null; mesas: number[] }
type Lista = { data: string; guardadoEm: string; servicos: Record<TipoServico, Linha[]> }

const CHAVE = "lista-de-hoje"

// RF31: lista das reservas de hoje por hora, para passar para papel (sem telefone).
// RNF2: fica guardada no telemóvel e aparece mesmo sem internet.
export default function PaginaHoje() {
  return <Suspense><ListaHoje /></Suspense>
}

// ?data=aaaa-mm-dd mostra outro dia (por exemplo, imprimir a de amanhã)
function ListaHoje() {
  const pedida = useSearchParams().get("data")
  const dia = pedida && /^\d{4}-\d{2}-\d{2}$/.test(pedida) ? pedida : hojeISO()
  const [lista, setLista] = useState<Lista | null>(null)
  const [semRede, setSemRede] = useState(false)

  useEffect(() => {
    const hoje = dia
    try {
      const guardada = JSON.parse(localStorage.getItem(CHAVE) ?? "null") as Lista | null
      if (guardada?.data === hoje) setLista(guardada)
    } catch {}

    async function carregar() {
      const sb = supabaseBrowser()
      const { data, error } = await sb.from("servicos")
        .select("tipo, reservas(hora, nome, n_pessoas, estado, tipo, reserva_mesas(mesas(numero)))")
        .eq("data", hoje)
      if (error) {
        setSemRede(true)
        return
      }
      type Linhas = { tipo: TipoServico; reservas: { hora: string; nome: string | null; n_pessoas: number | null; estado: string; tipo: string; reserva_mesas: { mesas: { numero: number } }[] }[] }
      const nova: Lista = { data: hoje, guardadoEm: new Date().toISOString(), servicos: { almoco: [], jantar: [] } }
      for (const s of data as unknown as Linhas[]) {
        nova.servicos[s.tipo] = s.reservas
          .filter((r) => r.estado !== "cancelada" && r.tipo === "reserva")
          .map((r) => ({
            hora: r.hora.slice(0, 5), nome: r.nome ?? "", pessoas: r.n_pessoas,
            mesas: r.reserva_mesas.map((m) => m.mesas.numero).sort((a, b) => a - b),
          }))
          .sort((a, b) => a.hora.localeCompare(b.hora))
      }
      setLista(nova)
      setSemRede(false)
      // Só a lista de hoje fica guardada para usar sem internet
      if (hoje === hojeISO()) try { localStorage.setItem(CHAVE, JSON.stringify(nova)) } catch {}
    }
    carregar()
  }, [dia])

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{dia === hojeISO() ? "Reservas de hoje" : "Reservas do dia"}</h1>
          <p className="text-muted-foreground first-letter:uppercase">{dataPorExtenso(dia)}</p>
        </div>
        <Button variant="outline" className="h-11 print:hidden" onClick={() => window.print()}>
          <Printer className="size-4" /> Imprimir
        </Button>
      </div>

      {semRede && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-100 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100 print:hidden">
          <WifiOff className="size-4" />
          Sem internet.{lista ? ` A mostrar a lista guardada às ${new Date(lista.guardadoEm).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}.` : ""}
        </p>
      )}
      {!lista && !semRede && <p className="py-10 text-center text-muted-foreground">A carregar…</p>}

      {lista && (["almoco", "jantar"] as const).map((t) => (
        <section key={t}>
          <h2 className="mb-1 font-semibold">{NOME_SERVICO[t]} ({lista.servicos[t].length})</h2>
          {lista.servicos[t].length === 0 ? <p className="text-sm text-muted-foreground">Sem reservas.</p> : (
            <table className="w-full text-left">
              <thead className="text-xs text-muted-foreground">
                <tr><th className="py-1 font-normal">Hora</th><th className="font-normal">Nome</th><th className="text-right font-normal">Pessoas</th><th className="text-right font-normal">Mesa</th></tr>
              </thead>
              <tbody className="divide-y border-y">
                {lista.servicos[t].map((l, i) => (
                  <tr key={i}>
                    <td className="py-2.5 font-mono font-semibold">{l.hora}</td>
                    <td className="font-medium">{l.nome}</td>
                    <td className="text-right">{l.pessoas}</td>
                    <td className="text-right">{l.mesas.join("+")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ))}
    </div>
  )
}
