"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { diaSemana, hojeISO, somarMeses } from "@/lib/datas"
import { supabaseBrowser } from "@/lib/supabase/client"
import type { TipoServico } from "@/lib/tipos"
import { cn } from "@/lib/utils"

type Info = {
  aberto: Record<string, boolean> // `${dia_semana}-${tipo}`
  fechos: { data: string; servico: string }[]
  contagens: Record<string, number> // `${data}-${tipo}`
}

const SEMANA = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]

// RF20: calendário dos dias; tocar num dia abre o mapa desse dia
export function Calendario({ mes }: { mes: string }) {
  const [info, setInfo] = useState<Info | null>(null)
  const hoje = hojeISO()
  const limite = somarMeses(hoje, 2) // RF39
  const primeiro = `${mes}-01`
  const ultimo = somarMeses(primeiro, 1)

  useEffect(() => {
    const sb = supabaseBrowser()
    Promise.all([
      sb.from("horario_semanal").select("dia_semana, tipo, aberto"),
      sb.from("dias_fecho").select("data, servico").gte("data", primeiro).lt("data", ultimo),
      sb.from("servicos").select("data, tipo, reservas(count)")
        .neq("reservas.estado", "cancelada").gte("data", primeiro).lt("data", ultimo),
    ]).then(([h, f, s]) => {
      setInfo({
        aberto: Object.fromEntries((h.data ?? []).map((x: { dia_semana: number; tipo: string; aberto: boolean }) => [`${x.dia_semana}-${x.tipo}`, x.aberto])),
        fechos: (f.data ?? []) as Info["fechos"],
        contagens: Object.fromEntries((s.data ?? []).map((x: { data: string; tipo: string; reservas: { count: number }[] }) =>
          [`${x.data}-${x.tipo}`, x.reservas[0]?.count ?? 0])),
      })
    })
  }, [primeiro, ultimo])

  const nDias = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate()
  const vazios = diaSemana(primeiro) - 1
  const dias = Array.from({ length: nDias }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`)
  const nomeMes = new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(primeiro + "T12:00:00Z"))

  const fechado = (d: string, t: TipoServico) =>
    info ? info.aberto[`${diaSemana(d)}-${t}`] === false || info.fechos.some((f) => f.data === d && (f.servico === "dia" || f.servico === t)) : false

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon-lg" nativeButton={false} render={<Link href={`/calendario?mes=${somarMeses(primeiro, -1).slice(0, 7)}`} replace />} aria-label="Mês anterior">
          <ChevronLeft className="size-6" />
        </Button>
        <h1 className="text-lg font-semibold first-letter:uppercase">{nomeMes}</h1>
        <Button variant="ghost" size="icon-lg" nativeButton={false} render={<Link href={`/calendario?mes=${ultimo.slice(0, 7)}`} replace />} aria-label="Mês seguinte">
          <ChevronRight className="size-6" />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
        {SEMANA.map((s) => <div key={s}>{s}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: vazios }, (_, i) => <div key={`v${i}`} />)}
        {dias.map((d) => {
          const passado = d < hoje
          const longe = d > limite
          const fA = fechado(d, "almoco")
          const fJ = fechado(d, "jantar")
          const tudoFechado = fA && fJ
          const cA = info?.contagens[`${d}-almoco`] ?? 0
          const cJ = info?.contagens[`${d}-jantar`] ?? 0
          const desativado = longe || tudoFechado
          return (
            <Link key={d} href={desativado ? "#" : `/dia/${d}?s=${fA ? "jantar" : "almoco"}`}
              aria-disabled={desativado}
              className={cn(
                "flex aspect-square flex-col items-center justify-center rounded-lg border text-sm active:scale-95",
                d === hoje && "border-2 border-primary",
                passado && "opacity-50",
                desativado && "pointer-events-none border-dashed bg-muted/40 text-muted-foreground",
              )}>
              <span className="text-base font-semibold">{Number(d.slice(8))}</span>
              {tudoFechado ? <span className="text-[9px]">fechado</span> : (
                <span className="flex gap-1 text-[10px] leading-none">
                  <span className={cn(fA && "line-through opacity-40", cA && "font-bold text-sky-600 dark:text-sky-400")}>A{cA || ""}</span>
                  <span className={cn(fJ && "line-through opacity-40", cJ && "font-bold text-sky-600 dark:text-sky-400")}>J{cJ || ""}</span>
                </span>
              )}
            </Link>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        A = almoço, J = jantar, com o número de reservas. Só se reserva até {limite.split("-").reverse().join("/")}.
      </p>
    </div>
  )
}
