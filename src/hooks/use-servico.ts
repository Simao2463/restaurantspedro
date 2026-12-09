"use client"

import { useCallback, useEffect, useState } from "react"
import { diaSemana, intervaloEmMinutos } from "@/lib/datas"
import { supabaseBrowser } from "@/lib/supabase/client"
import type { ElementoMapa, Horario, Mesa, Reserva, Servico, TipoServico } from "@/lib/tipos"

export type DadosServico = {
  mesas: Mesa[]
  elementos: ElementoMapa[]
  horario: Horario | null
  fechadoMotivo: string | null // dia de fecho (RF21, RF22)
  servico: Servico | null // null = ainda sem reservas neste serviço
  reservas: Reserva[] // sem as canceladas
  duracaoOmissao: number // minutos, média geral das reservas (RF30)
  sala: { largura: number; altura: number }
}

// Tudo o que o mapa, a lista de livres e o formulário precisam para um serviço.
// Atualiza sozinho quando outro telemóvel muda reservas (RNF6).
export function useServico(data: string, tipo: TipoServico) {
  const [dados, setDados] = useState<DadosServico | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const sb = supabaseBrowser()
    const [mesas, elementos, horario, fecho, servico, duracao, definicoes] = await Promise.all([
      sb.from("mesas").select("id, numero, lugares, forma, pos_x, pos_y, largura, altura")
        .eq("zona", "interior").eq("ativa", true).order("numero"),
      sb.from("elementos_mapa").select("id, tipo, pos_x, pos_y, largura, altura").eq("zona", "interior"),
      sb.from("horario_semanal").select("dia_semana, tipo, aberto, abre, ultima_entrada")
        .eq("dia_semana", diaSemana(data)).eq("tipo", tipo).maybeSingle(),
      sb.from("dias_fecho").select("servico, motivo").eq("data", data).in("servico", ["dia", tipo]),
      sb.from("servicos").select("id, data, tipo, terminado_em").eq("data", data).eq("tipo", tipo).maybeSingle(),
      sb.rpc("duracao_prevista", { p_tipo: "reserva" }),
      sb.from("definicoes").select("chave, valor").in("chave", ["sala_largura", "sala_altura"]),
    ])
    const falhou = [mesas, elementos, horario, fecho, servico, duracao, definicoes].find((r) => r.error)
    if (falhou?.error) {
      setErro(falhou.error.message)
      return
    }

    let reservas: Reserva[] = []
    if (servico.data) {
      const [rs, rm] = await Promise.all([
        sb.from("reservas_previstas").select("*").eq("servico_id", servico.data.id)
          .neq("estado", "cancelada").order("hora"),
        sb.from("reserva_mesas").select("reserva_id, mesa_id").eq("servico_id", servico.data.id),
      ])
      if (rs.error || rm.error) {
        setErro((rs.error ?? rm.error)!.message)
        return
      }
      reservas = (rs.data as Omit<Reserva, "mesas">[]).map((r) => ({
        ...r,
        mesas: rm.data.filter((x: { reserva_id: number }) => x.reserva_id === r.id).map((x: { mesa_id: number }) => x.mesa_id),
      }))
    }

    const def = Object.fromEntries((definicoes.data ?? []).map((d: { chave: string; valor: string }) => [d.chave, Number(d.valor)]))
    const h = horario.data as Horario | null
    const fechos = (fecho.data ?? []) as { motivo: string | null }[]
    setErro(null)
    setDados({
      mesas: mesas.data as Mesa[],
      elementos: elementos.data as ElementoMapa[],
      horario: h,
      fechadoMotivo: !h?.aberto ? "O restaurante está fechado neste serviço."
        : fechos.length ? `Fechado${fechos[0].motivo ? `: ${fechos[0].motivo}` : "."}` : null,
      servico: servico.data as Servico | null,
      reservas,
      duracaoOmissao: intervaloEmMinutos(duracao.data as string) || 45,
      sala: { largura: def.sala_largura || 113, altura: def.sala_altura || 95 },
    })
  }, [data, tipo])

  useEffect(() => {
    setDados(null)
    carregar()
    const sb = supabaseBrowser()
    const canal = sb.channel(`servico-${data}-${tipo}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "reservas" }, () => carregar())
      .on("postgres_changes", { event: "*", schema: "public", table: "reserva_mesas" }, () => carregar())
      .on("postgres_changes", { event: "*", schema: "public", table: "servicos" }, () => carregar())
      .subscribe()
    return () => { sb.removeChannel(canal) }
  }, [data, tipo, carregar])

  return { dados, erro, recarregar: carregar }
}
