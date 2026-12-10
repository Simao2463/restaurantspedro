"use client"

import { useCallback, useEffect, useState } from "react"
import { diaSemana, intervaloEmMinutos, somarDias } from "@/lib/datas"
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
  margemChegada: number // minutos entre a hora marcada e o início da contagem (RF40)
  sala: { largura: number; altura: number }
}

type Fixos = Pick<DadosServico, "mesas" | "elementos" | "duracaoOmissao" | "margemChegada" | "sala"> & { horarios: Horario[] }

// Dados que quase nunca mudam: lidos uma vez por abertura da app
let fixos: Promise<Fixos> | null = null
function carregarFixos() {
  fixos ??= (async () => {
    const sb = supabaseBrowser()
    const [mesas, elementos, horarios, duracao, definicoes] = await Promise.all([
      sb.from("mesas").select("id, numero, lugares, forma, pos_x, pos_y, largura, altura")
        .eq("zona", "interior").eq("ativa", true).order("numero"),
      sb.from("elementos_mapa").select("id, tipo, pos_x, pos_y, largura, altura").eq("zona", "interior"),
      sb.from("horario_semanal").select("dia_semana, tipo, aberto, abre, ultima_entrada"),
      sb.rpc("duracao_prevista", { p_tipo: "reserva" }),
      sb.from("definicoes").select("chave, valor").in("chave", ["sala_largura", "sala_altura", "margem_chegada_min"]),
    ])
    const falhou = [mesas, elementos, horarios, duracao, definicoes].find((r) => r.error)
    if (falhou?.error) throw falhou.error
    const def = Object.fromEntries((definicoes.data ?? []).map((d: { chave: string; valor: string }) => [d.chave, Number(d.valor)]))
    return {
      mesas: mesas.data as Mesa[],
      elementos: elementos.data as ElementoMapa[],
      horarios: horarios.data as Horario[],
      duracaoOmissao: intervaloEmMinutos(duracao.data as string) || 45,
      margemChegada: def.margem_chegada_min ?? 0,
      sala: { largura: def.sala_largura || 113, altura: def.sala_altura || 95 },
    }
  })().catch((e) => { fixos = null; throw e })
  return fixos
}

// Cada serviço já visto fica em memória: aparece logo e atualiza por trás
const cache = new Map<string, DadosServico>()
const chave = (data: string, tipo: TipoServico) => `${data}|${tipo}`

async function carregarServico(data: string, tipo: TipoServico): Promise<DadosServico> {
  const sb = supabaseBrowser()
  const [f, fecho, servico] = await Promise.all([
    carregarFixos(),
    sb.from("dias_fecho").select("servico, motivo").eq("data", data).in("servico", ["dia", tipo]),
    sb.from("servicos").select("id, data, tipo, terminado_em").eq("data", data).eq("tipo", tipo).maybeSingle(),
  ])
  if (fecho.error || servico.error) throw (fecho.error ?? servico.error)

  let reservas: Reserva[] = []
  if (servico.data) {
    const [rs, rm] = await Promise.all([
      sb.from("reservas_previstas").select("*").eq("servico_id", servico.data.id)
        .neq("estado", "cancelada").order("hora"),
      sb.from("reserva_mesas").select("reserva_id, mesa_id").eq("servico_id", servico.data.id),
    ])
    if (rs.error || rm.error) throw (rs.error ?? rm.error)
    reservas = (rs.data as Omit<Reserva, "mesas">[]).map((r) => ({
      ...r,
      mesas: rm.data.filter((x: { reserva_id: number }) => x.reserva_id === r.id).map((x: { mesa_id: number }) => x.mesa_id),
    }))
  }

  const h = f.horarios.find((x) => x.dia_semana === diaSemana(data) && x.tipo === tipo) ?? null
  const fechos = (fecho.data ?? []) as { motivo: string | null }[]
  const dados: DadosServico = {
    mesas: f.mesas,
    elementos: f.elementos,
    horario: h,
    fechadoMotivo: !h?.aberto ? "O restaurante está fechado neste serviço."
      : fechos.length ? `Fechado${fechos[0].motivo ? `: ${fechos[0].motivo}` : "."}` : null,
    servico: servico.data as Servico | null,
    reservas,
    duracaoOmissao: f.duracaoOmissao,
    margemChegada: f.margemChegada,
    sala: f.sala,
  }
  cache.set(chave(data, tipo), dados)
  return dados
}

/** Carrega em fundo os dias à volta, para as setas responderem logo. */
function preCarregar(data: string, tipo: TipoServico) {
  for (const d of [somarDias(data, 1), somarDias(data, -1)]) {
    if (!cache.has(chave(d, tipo))) carregarServico(d, tipo).catch(() => {})
  }
  const outro = tipo === "almoco" ? "jantar" : "almoco"
  if (!cache.has(chave(data, outro))) carregarServico(data, outro).catch(() => {})
}

// Tudo o que o mapa, a lista de livres e o formulário precisam para um serviço.
// Atualiza sozinho quando outro telemóvel muda reservas (RNF6).
export function useServico(data: string, tipo: TipoServico) {
  // Guarda também de que dia são os dados, para não mostrar o dia anterior como se fosse este
  const [estado, setEstado] = useState<{ chave: string; dados: DadosServico } | null>(() => {
    const g = cache.get(chave(data, tipo))
    return g ? { chave: chave(data, tipo), dados: g } : null
  })
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    try {
      const novos = await carregarServico(data, tipo)
      setEstado({ chave: chave(data, tipo), dados: novos })
      setErro(null)
    } catch (e) {
      setErro((e as { message?: string }).message ?? String(e))
    }
  }, [data, tipo])

  useEffect(() => {
    // Mostra já o que está em memória (ou mantém o dia anterior até chegar o novo)
    const guardado = cache.get(chave(data, tipo))
    if (guardado) setEstado({ chave: chave(data, tipo), dados: guardado })
    carregar().then(() => preCarregar(data, tipo))
  }, [data, tipo, carregar])

  // Tempo real: qualquer mudança noutro telemóvel invalida a memória e recarrega este serviço
  useEffect(() => {
    let espera: ReturnType<typeof setTimeout>
    const mudou = () => {
      clearTimeout(espera)
      espera = setTimeout(() => { cache.clear(); carregar() }, 250)
    }
    const sb = supabaseBrowser()
    const canal = sb.channel(`sala-${data}-${tipo}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "reservas" }, mudou)
      .on("postgres_changes", { event: "*", schema: "public", table: "reserva_mesas" }, mudou)
      .on("postgres_changes", { event: "*", schema: "public", table: "servicos" }, mudou)
      .subscribe()
    return () => { clearTimeout(espera); sb.removeChannel(canal) }
  }, [data, tipo, carregar])

  const recarregar = useCallback(() => { cache.clear(); return carregar() }, [carregar])
  const atual = estado?.chave === chave(data, tipo)
  // Enquanto o dia novo não chega, devolve null (sem mostrar dados de outro dia)
  return { dados: atual ? estado!.dados : cache.get(chave(data, tipo)) ?? null, erro, recarregar }
}
