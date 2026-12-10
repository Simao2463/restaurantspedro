"use client"

import type { DadosServico } from "@/hooks/use-servico"
import { paraHora, paraMinutos } from "@/lib/datas"
import { blocosDaMesa, horasLivres } from "@/lib/ocupacao"
import type { Mesa } from "@/lib/tipos"

// Lista de mesas livres e das horas livres de cada mesa (RF5).
// Tocar numa hora livre abre a reserva já com a mesa e a hora.
export function MesasLivres({
  dados, agora, onEscolher,
}: {
  dados: DadosServico
  agora: number | null
  onEscolher: (mesa: Mesa, hora: string) => void
}) {
  const h = dados.horario!
  const abre = paraMinutos(h.abre)
  const ultima = paraMinutos(h.ultima_entrada)
  const desde = agora !== null ? Math.ceil(agora / 5) * 5 : 0

  const linhas = dados.mesas.map((m) => {
    const blocos = blocosDaMesa(dados.reservas, m.id)
    return { mesa: m, blocos, livres: horasLivres(blocos, abre, ultima, dados.duracaoOmissao, dados.margemChegada, desde) }
  })

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Conta com uma refeição de ~{dados.duracaoOmissao} min. Toca numa hora para reservar.
      </p>
      <ul className="divide-y rounded-xl border">
        {linhas.map(({ mesa, blocos, livres }) => (
          <li key={mesa.id} className="flex items-start gap-3 p-3">
            <div className="w-20 shrink-0">
              <div className="text-lg font-bold whitespace-nowrap">Mesa {mesa.numero}</div>
              <div className="text-xs text-muted-foreground">{mesa.lugares} lugares</div>
            </div>
            <div className="flex flex-1 flex-wrap gap-1.5">
              {livres.length === 0 && <span className="py-1.5 text-sm text-muted-foreground">Sem horas livres</span>}
              {livres.map(([de, ate]) => (
                <button key={de} type="button" onClick={() => onEscolher(mesa, paraHora(de))}
                  className="rounded-lg border border-emerald-600/50 bg-emerald-50 px-2.5 py-1.5 text-sm font-medium text-emerald-900 active:scale-95 dark:bg-emerald-950 dark:text-emerald-100">
                  {de === ate ? paraHora(de) : `${paraHora(de)}–${paraHora(ate)}`}
                </button>
              ))}
              {blocos.length === 0 && livres.length > 0 && (
                <span className="self-center text-xs text-muted-foreground">livre todo o serviço</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
