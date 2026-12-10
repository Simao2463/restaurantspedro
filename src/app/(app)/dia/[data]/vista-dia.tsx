"use client"

import { ChevronLeft, ChevronRight, Plus } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { FormReserva, type PedidoForm } from "@/components/form-reserva"
import { MapaSala } from "@/components/mapa-sala"
import { MesasLivres } from "@/components/mesas-livres"
import { PainelMesa } from "@/components/painel-mesa"
import { Button } from "@/components/ui/button"
import { useServico } from "@/hooks/use-servico"
import { dataPorExtenso, hojeISO, minutosAgora, somarDias } from "@/lib/datas"
import { type Mesa, NOME_SERVICO, type TipoServico } from "@/lib/tipos"
import { cn } from "@/lib/utils"

// RF20: o dia escolhido no calendário, com o mapa (RF4) ou as horas livres (RF5)
export function VistaDia(inicial: { data: string; tipo: TipoServico }) {
  // Mudar de dia ou de serviço fica no telemóvel: só muda o endereço, sem pedir a página ao servidor
  const [{ data, tipo }, setDia] = useState(inicial)
  const ir = (novaData: string, novoTipo: TipoServico) => {
    setDia({ data: novaData, tipo: novoTipo })
    window.history.replaceState(null, "", `/dia/${novaData}?s=${novoTipo}`)
  }
  const { dados, erro, recarregar } = useServico(data, tipo)
  const [vista, setVista] = useState<"mapa" | "livres">("mapa")
  const [pedido, setPedido] = useState<PedidoForm | null>(null)
  const [mesaAberta, setMesaAberta] = useState<Mesa | null>(null)
  const [agora, setAgora] = useState<number | null>(null)

  // Hora atual só no próprio dia (para "a comer agora" e não sugerir horas passadas)
  useEffect(() => {
    const atualizar = () => setAgora(data === hojeISO() ? minutosAgora() : null)
    atualizar()
    const t = setInterval(atualizar, 60_000)
    return () => clearInterval(t)
  }, [data])

  const mesaNum = (id: number) => dados?.mesas.find((m) => m.id === id)?.numero
  const reservas = dados?.reservas ?? []

  return (
    <div className="space-y-3 pb-20">
      {/* Dia: setas e toque na data para abrir o calendário */}
      <div className="flex items-center justify-between gap-1">
        <Button variant="ghost" size="icon-lg" onClick={() => ir(somarDias(data, -1), tipo)} aria-label="Dia anterior">
          <ChevronLeft className="size-6" />
        </Button>
        <Link href={`/calendario?mes=${data.slice(0, 7)}`} className="flex-1 rounded-lg py-1 text-center active:bg-muted">
          <div className="text-lg font-semibold first-letter:uppercase">{dataPorExtenso(data)}</div>
          {data === hojeISO() && <div className="text-xs text-primary">Hoje</div>}
        </Link>
        <Button variant="ghost" size="icon-lg" onClick={() => ir(somarDias(data, 1), tipo)} aria-label="Dia seguinte">
          <ChevronRight className="size-6" />
        </Button>
      </div>

      {/* Almoço / Jantar */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {(["almoco", "jantar"] as const).map((t) => (
          <button key={t} type="button" onClick={() => ir(data, t)} aria-pressed={t === tipo}
            className={cn("rounded-lg py-2.5 text-center font-medium", t === tipo ? "bg-background shadow-sm" : "text-muted-foreground")}>
            {NOME_SERVICO[t]}
          </button>
        ))}
      </div>

      {erro && <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">Erro a carregar: {erro}</p>}
      {!dados && !erro && <p className="py-10 text-center text-muted-foreground">A carregar…</p>}

      {dados?.fechadoMotivo && (
        <p className="rounded-xl border p-6 text-center text-muted-foreground">{dados.fechadoMotivo}</p>
      )}

      {dados && !dados.fechadoMotivo && (
        <>
          <div className="flex gap-4 border-b">
            {(["mapa", "livres"] as const).map((v) => (
              <button key={v} type="button" onClick={() => setVista(v)}
                className={cn("-mb-px border-b-2 px-1 pb-2 text-sm font-medium",
                  v === vista ? "border-primary text-foreground" : "border-transparent text-muted-foreground")}>
                {v === "mapa" ? "Mapa" : "Horas livres"}
              </button>
            ))}
          </div>

          {vista === "mapa"
            ? <MapaSala dados={dados} agora={agora} onMesa={(m) =>
                // Mesa livre: vai direto ao formulário (caminho de 9 toques). Com reservas: painel da mesa.
                reservas.some((r) => r.mesas.includes(m.id)) ? setMesaAberta(m) : setPedido({ mesaId: m.id })} />
            : <MesasLivres dados={dados} agora={agora} onEscolher={(m, hora) => setPedido({ mesaId: m.id, hora })} />}

          <section>
            <h2 className="mb-2 font-semibold">Reservas ({reservas.length})</h2>
            {reservas.length === 0 && <p className="text-sm text-muted-foreground">Ainda não há reservas. Toca numa mesa para reservar.</p>}
            <ul className="divide-y rounded-xl border">
              {reservas.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setPedido({ reserva: r })}
                    className="flex w-full items-center gap-3 p-3 text-left active:bg-muted">
                    <span className="w-12 font-mono font-semibold">{r.hora.slice(0, 5)}</span>
                    <span className="flex-1 truncate font-medium">{r.nome ?? "Sem reserva"}</span>
                    <span className="text-sm text-muted-foreground">{r.n_pessoas ?? "?"}p</span>
                    <span className="w-16 text-right text-sm">Mesa {r.mesas.map(mesaNum).sort((a, b) => a! - b!).join("+")}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <Button className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 h-14 rounded-full px-5 text-base shadow-lg"
            onClick={() => setPedido({})}>
            <Plus className="size-5" /> Nova reserva
          </Button>

          <PainelMesa mesa={mesaAberta} dados={dados} hoje={data === hojeISO()} onFechar={() => setMesaAberta(null)}
            onEditar={(r) => { setMesaAberta(null); setPedido({ reserva: r }) }}
            onNova={(id) => { setMesaAberta(null); setPedido({ mesaId: id }) }}
            onMudou={recarregar} />

          <FormReserva pedido={pedido} onFechar={() => setPedido(null)} data={data} tipo={tipo} dados={dados} onGravado={recarregar} />
        </>
      )}
    </div>
  )
}
