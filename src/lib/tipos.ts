export type Perfil = "admin" | "chefe" | "colaborador"
export type TipoServico = "almoco" | "jantar"

export type Mesa = {
  id: number
  numero: number
  lugares: number
  forma: "retangular" | "quadrada"
  pos_x: number
  pos_y: number
  largura: number
  altura: number
}

export type ElementoMapa = {
  id: number
  tipo: "porta" | "pilar"
  pos_x: number
  pos_y: number
  largura: number
  altura: number
}

export type Horario = {
  dia_semana: number
  tipo: TipoServico
  aberto: boolean
  abre: string
  ultima_entrada: string
}

export type Servico = {
  id: number
  data: string
  tipo: TipoServico
  terminado_em: string | null
}

/** Linha da vista reservas_previstas (migração 0003). */
export type Reserva = {
  id: number
  servico_id: number
  tipo: "reserva" | "sem_reserva"
  hora: string
  nome: string | null
  cliente_id: number | null
  n_pessoas: number | null
  estado: "marcada" | "terminada" | "cancelada"
  inicio: string
  fim: string | null
  fim_previsto: string
  chegou_em: string | null // marcada à mão; sem isto conta à hora da reserva (RF40)
  mesas: number[] // ids das mesas (preenchido na app)
}

export type Cliente = { id: number; nome: string; telefone: string }

export const NOME_SERVICO: Record<TipoServico, string> = {
  almoco: "Almoço",
  jantar: "Jantar",
}
