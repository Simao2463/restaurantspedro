import { horaLisboa, paraMinutos } from "./datas"
import type { Reserva } from "./tipos"

// Tudo em minutos desde a meia-noite (hora de Lisboa) do dia do serviço.
// Como na base de dados: a mesa conta como ocupada de `inicio` (hora + margem, RF40)
// até `fim_previsto` (hora de saída ou média, RF1/RF30).
// `margem` = definicoes.margem_chegada_min (hoje 0: conta logo à hora marcada).

export type Bloco = { hora: number; inicio: number; fim: number; reserva: Reserva }

function minutosDe(instante: string, base: number) {
  // Depois da meia-noite (jantar longo) continua a contar a partir do mesmo dia
  const m = paraMinutos(horaLisboa(instante))
  return m < base - 12 * 60 ? m + 1440 : m
}

export function blocosDaMesa(reservas: Reserva[], mesaId: number): Bloco[] {
  return reservas
    .filter((r) => r.mesas.includes(mesaId) && r.estado !== "cancelada")
    .map((r) => {
      const hora = paraMinutos(r.hora)
      const inicio = minutosDe(r.inicio, hora)
      return { hora, inicio, fim: minutosDe(r.fim_previsto, hora), reserva: r }
    })
    .sort((a, b) => a.inicio - b.inicio)
}

/** Reservas da mesa que se sobrepõem a uma nova reserva às `hora` com `duracao` (RF14, RF34). */
export function sobreposicoes(blocos: Bloco[], hora: number, duracao: number, margem: number, ignorar?: number) {
  const inicio = hora + margem
  const fim = inicio + duracao
  return blocos.filter((b) => b.reserva.id !== ignorar && b.inicio < fim && b.fim > inicio)
}

/**
 * Janelas de horas a que se pode marcar uma nova reserva na mesa (RF5):
 * [primeira hora, última hora] em que uma reserva de `duracao` ainda cabe.
 */
export function horasLivres(blocos: Bloco[], abre: number, ultima: number, duracao: number, margem: number, desde = 0) {
  const janelas: [number, number][] = []
  let cursor = Math.max(abre, desde)
  for (const b of blocos) {
    const ultimaAntes = Math.min(b.inicio - margem - duracao, ultima)
    if (ultimaAntes >= cursor) janelas.push([cursor, ultimaAntes])
    cursor = Math.max(cursor, b.fim - margem)
  }
  if (cursor <= ultima) janelas.push([cursor, ultima])
  return janelas
}
