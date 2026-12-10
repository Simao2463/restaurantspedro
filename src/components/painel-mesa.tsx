"use client"

import { Check, Pencil, Plus, Undo2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { DadosServico } from "@/hooks/use-servico"
import { horaLisboa } from "@/lib/datas"
import { supabaseBrowser } from "@/lib/supabase/client"
import type { Mesa, Reserva } from "@/lib/tipos"

// Ao tocar numa mesa com reservas: ver quem vem, marcar que chegou, editar ou reservar outra hora.
// Sem marcação, o tempo conta sozinho à hora da reserva (RF40).
export function PainelMesa({
  mesa, dados, hoje, onFechar, onEditar, onNova, onMudou,
}: {
  mesa: Mesa | null
  dados: DadosServico
  hoje: boolean
  onFechar: () => void
  onEditar: (r: Reserva) => void
  onNova: (mesaId: number) => void
  onMudou: () => void
}) {
  const [aGravar, setAGravar] = useState<number | null>(null)
  const reservas = mesa ? dados.reservas.filter((r) => r.mesas.includes(mesa.id)) : []
  const outras = (r: Reserva) => r.mesas.filter((id) => id !== mesa?.id)
    .map((id) => dados.mesas.find((m) => m.id === id)?.numero).sort((a, b) => a! - b!)

  async function marcar(r: Reserva, chegou: boolean) {
    setAGravar(r.id)
    const { error } = await supabaseBrowser().from("reservas")
      .update({ chegou_em: chegou ? new Date().toISOString() : null }).eq("id", r.id)
    setAGravar(null)
    if (error) return toast.error(`Não foi possível gravar: ${error.message}`)
    toast.success(chegou ? `${r.nome ?? "Mesa"} chegou` : "Chegada desfeita")
    onMudou()
    if (chegou) onFechar()
  }

  return (
    <Dialog open={!!mesa} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="gap-3 p-4 sm:max-w-md">
        <DialogHeader className="pr-10">
          <DialogTitle className="text-lg">Mesa {mesa?.numero}</DialogTitle>
          <DialogDescription>{mesa?.lugares} lugares</DialogDescription>
        </DialogHeader>

        <ul className="divide-y rounded-xl border">
          {reservas.map((r) => {
            const juntas = outras(r)
            return (
              <li key={r.id} className="space-y-2 p-3">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono font-semibold">{r.hora.slice(0, 5)}</span>
                  <span className="flex-1 truncate font-medium">{r.nome ?? "Sem reserva"}</span>
                  <span className="text-sm text-muted-foreground">{r.n_pessoas ?? "?"}p</span>
                </div>
                {juntas.length > 0 && <p className="text-xs text-muted-foreground">Junta com mesa {juntas.join("+")}</p>}
                {r.chegou_em && (
                  <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                    Chegou às {horaLisboa(r.chegou_em)}
                  </p>
                )}
                <div className="flex gap-2">
                  {hoje && r.tipo === "reserva" && !r.fim && (r.chegou_em
                    ? <Button variant="outline" className="h-11 flex-1" disabled={aGravar === r.id} onClick={() => marcar(r, false)}>
                        <Undo2 /> Desfazer chegada
                      </Button>
                    : <Button className="h-11 flex-1 text-base" disabled={aGravar === r.id} onClick={() => marcar(r, true)}>
                        <Check /> Chegou
                      </Button>)}
                  <Button variant="outline" className="h-11" onClick={() => onEditar(r)} aria-label={`Editar reserva de ${r.nome ?? "sem nome"}`}>
                    <Pencil /> Editar
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>

        <Button variant="secondary" className="h-12 text-base" onClick={() => mesa && onNova(mesa.id)}>
          <Plus /> Nova reserva nesta mesa
        </Button>
      </DialogContent>
    </Dialog>
  )
}
