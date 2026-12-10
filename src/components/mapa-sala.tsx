"use client"

import type { DadosServico } from "@/hooks/use-servico"
import { paraHora } from "@/lib/datas"
import { blocosDaMesa } from "@/lib/ocupacao"
import type { Mesa } from "@/lib/tipos"
import { cn } from "@/lib/utils"

// Mapa da sala interior (RF4, RF27): cada mesa mostra sempre o seu número.
// Por baixo do número, as horas das reservas desse serviço.
export function MapaSala({
  dados, agora, onMesa,
}: {
  dados: DadosServico
  agora: number | null // minutos agora, só se o serviço for hoje
  onMesa: (mesa: Mesa) => void
}) {
  const { largura, altura } = dados.sala
  const pct = (v: number, total: number) => `${(v / total) * 100}%`

  return (
    <div className="space-y-2">
      <div
        className="relative w-full overflow-hidden rounded-xl border-2 border-foreground/25 bg-muted/30"
        style={{ aspectRatio: `${largura} / ${altura}` }}
      >
        {dados.elementos.map((e) => (
          <div key={e.id}
            className={cn("absolute flex items-center justify-center text-[10px] font-medium text-muted-foreground",
              e.tipo === "porta" ? "rounded-b-lg border-2 border-t-0 border-dashed border-foreground/30" : "rounded bg-foreground/20")}
            style={{ left: pct(e.pos_x, largura), top: pct(e.pos_y, altura), width: pct(e.largura, largura), height: pct(e.altura, altura) }}>
            {e.tipo === "porta" ? "Porta" : "Pilar"}
          </div>
        ))}

        {dados.mesas.map((m) => {
          const blocos = blocosDaMesa(dados.reservas, m.id)
          // A comer: chegada marcada à mão, ou já passou a hora da reserva (RF40)
          const aComer = agora !== null && blocos.some((b) => !b.reserva.fim && b.fim > agora && (!!b.reserva.chegou_em || b.inicio <= agora))
          return (
            <button key={m.id} type="button" onClick={() => onMesa(m)}
              aria-label={`Mesa ${m.numero}, ${m.lugares} lugares, ${blocos.length} reservas`}
              className={cn(
                "absolute flex flex-wrap content-center items-center justify-center gap-x-1 gap-y-0.5 overflow-hidden rounded-md border-2 leading-none transition active:scale-95",
                aComer ? "border-amber-500 bg-amber-100 text-amber-950 dark:bg-amber-900/60 dark:text-amber-50"
                  : blocos.length ? "border-sky-600 bg-sky-100 text-sky-950 dark:border-sky-400 dark:bg-sky-900/50 dark:text-sky-50"
                    : "border-emerald-600/70 bg-background text-foreground dark:border-emerald-400/60",
              )}
              style={{ left: pct(m.pos_x, largura), top: pct(m.pos_y, altura), width: pct(m.largura, largura), height: pct(m.altura, altura) }}
            >
              <span className={cn("font-bold", blocos.length ? "text-sm" : "text-lg")}>{m.numero}</span>
              {blocos.length > 0 && (
                <span className="max-w-full truncate px-0.5 text-[9px] font-medium">
                  {blocos.map((b) => paraHora(b.hora)).join(" ")}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <Legenda cor="border-emerald-600/70 bg-background" texto="Sem reservas" />
        <Legenda cor="border-sky-600 bg-sky-100 dark:bg-sky-900/50" texto="Com reservas" />
        {agora !== null && <Legenda cor="border-amber-500 bg-amber-100 dark:bg-amber-900/60" texto="A comer agora" />}
      </div>
    </div>
  )
}

function Legenda({ cor, texto }: { cor: string; texto: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("inline-block size-3 rounded-sm border-2", cor)} /> {texto}
    </span>
  )
}
