"use client"

import { AlertTriangle } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { NomeCliente, type ValorNome } from "@/components/nome-cliente"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import type { DadosServico } from "@/hooks/use-servico"
import { formatarData, instanteLisboa, intervaloEmMinutos, paraHora, paraMinutos } from "@/lib/datas"
import { blocosDaMesa, sobreposicoes } from "@/lib/ocupacao"
import { supabaseBrowser } from "@/lib/supabase/client"
import { NOME_SERVICO, type Reserva, type TipoServico } from "@/lib/tipos"
import { cn } from "@/lib/utils"

type Conflito = { reserva_id: number; nome: string | null; hora: string }

export type PedidoForm = { reserva?: Reserva; mesaId?: number; hora?: string }

// Nova reserva / editar reserva (RF3, RF7, RF12, RF33, RF37).
// Caminho mais curto: mesa no mapa -> nome -> pessoas -> hora -> Gravar.
export function FormReserva({
  pedido, onFechar, data, tipo, dados, onGravado,
}: {
  pedido: PedidoForm | null
  onFechar: () => void
  data: string
  tipo: TipoServico
  dados: DadosServico
  onGravado: () => void
}) {
  const editar = pedido?.reserva
  const [nome, setNome] = useState<ValorNome>({ nome: "", cliente: null })
  const [pessoas, setPessoas] = useState<number | null>(null)
  const [hora, setHora] = useState("")
  const [mesas, setMesas] = useState<number[]>([])
  const [duracao, setDuracao] = useState(dados.duracaoOmissao)
  const [aGravar, setAGravar] = useState(false)
  const [conflitos, setConflitos] = useState<Conflito[] | null>(null)

  // Preencher ao abrir
  useEffect(() => {
    if (!pedido) return
    const r = pedido.reserva
    setNome(r ? { nome: r.nome ?? "", cliente: r.cliente_id ? { id: r.cliente_id, nome: r.nome ?? "", telefone: "" } : null } : { nome: "", cliente: null })
    setPessoas(r?.n_pessoas ?? null)
    setHora(r ? r.hora.slice(0, 5) : pedido.hora ?? "")
    setMesas(r ? r.mesas : pedido.mesaId ? [pedido.mesaId] : [])
    setConflitos(null)
    // Ao editar, buscar o telefone do cliente para mostrar
    if (r?.cliente_id) {
      supabaseBrowser().from("clientes").select("id, nome, telefone").eq("id", r.cliente_id).maybeSingle()
        .then(({ data: c }) => c && setNome((n) => (n.cliente?.id === c.id ? { ...n, cliente: c } : n)))
    }
  }, [pedido])

  // Duração prevista desta reserva (média do cliente, RF1/RF30)
  useEffect(() => {
    if (!pedido) return
    supabaseBrowser().rpc("duracao_prevista", {
      p_tipo: "reserva", p_cliente_id: nome.cliente?.id ?? null, p_n_pessoas: pessoas,
    }).then(({ data: d }) => setDuracao(intervaloEmMinutos(d as string) || dados.duracaoOmissao))
  }, [pedido, nome.cliente?.id, pessoas, dados.duracaoOmissao])

  // Horas rápidas de 15 em 15 min, do início à última entrada (RF2); qualquer outra no campo (RF33)
  const horasRapidas = useMemo(() => {
    if (!dados.horario) return []
    const lista: string[] = []
    for (let m = paraMinutos(dados.horario.abre); m <= paraMinutos(dados.horario.ultima_entrada); m += 15) lista.push(paraHora(m))
    return lista
  }, [dados.horario])

  // Mesas ocupadas à hora escolhida (pré-aviso; a verificação final é na base de dados)
  const ocupadas = useMemo(() => {
    if (!hora) return new Map<number, string>()
    const mapa = new Map<number, string>()
    for (const m of dados.mesas) {
      const s = sobreposicoes(blocosDaMesa(dados.reservas, m.id), paraMinutos(hora), duracao, dados.margemChegada, editar?.id)
      if (s.length) mapa.set(m.id, s.map((b) => `${b.reserva.nome ?? "Sem nome"} ${paraHora(b.hora)}`).join(", "))
    }
    return mapa
  }, [hora, duracao, dados, editar?.id])

  const lugares = dados.mesas.filter((m) => mesas.includes(m.id)).reduce((t, m) => t + m.lugares, 0)
  const pronto = nome.nome.trim() && pessoas && pessoas > 0 && hora && mesas.length > 0

  function alternarMesa(id: number) {
    setMesas((ms) => ms.includes(id) ? ms.filter((x) => x !== id) : ms.length >= 3 ? ms : [...ms, id])
  }

  async function gravar(apagar: number[] = []) {
    if (!pronto) return
    setAGravar(true)
    try {
      const sb = supabaseBrowser()

      // 1. Serviço (almoço/jantar desse dia): a base de dados recusa dias fechados e > 2 meses (RF21, RF22, RF39)
      let servicoId = dados.servico?.id
      if (!servicoId) {
        const novo = await sb.from("servicos").insert({ data, tipo }).select("id").single()
        if (novo.error) {
          const existente = await sb.from("servicos").select("id").eq("data", data).eq("tipo", tipo).maybeSingle()
          if (!existente.data) throw novo.error
          servicoId = existente.data.id as number
        } else servicoId = novo.data.id as number
      }

      // 2. Conflitos (RF14): mesma mesa, horas sobrepostas -> perguntar qual manter
      if (!apagar.length) {
        const inicio = new Date(instanteLisboa(data, hora).getTime() + dados.margemChegada * 60000)
        const fim = new Date(inicio.getTime() + duracao * 60000)
        const encontrados = new Map<number, Conflito>()
        for (const mesaId of mesas) {
          const { data: c, error } = await sb.rpc("conflitos_mesa", {
            p_mesa_id: mesaId, p_servico_id: servicoId, p_inicio: inicio.toISOString(),
            p_fim: fim.toISOString(), p_ignorar_reserva: editar?.id ?? null,
          })
          if (error) throw error
          for (const x of c as Conflito[]) encontrados.set(x.reserva_id, x)
        }
        if (encontrados.size) {
          setConflitos([...encontrados.values()])
          return
        }
      } else {
        const { error } = await sb.from("reservas").delete().in("id", apagar)
        if (error) throw error
      }

      // 3. Gravar a reserva e as mesas
      const campos = { nome: nome.nome.trim(), cliente_id: nome.cliente?.id ?? null, n_pessoas: pessoas, hora }
      let reservaId = editar?.id
      if (editar) {
        const { error } = await sb.from("reservas").update(campos).eq("id", editar.id)
        if (error) throw error
        const { error: e2 } = await sb.from("reserva_mesas").delete().eq("reserva_id", editar.id)
        if (e2) throw e2
      } else {
        const { data: r, error } = await sb.from("reservas")
          .insert({ ...campos, servico_id: servicoId, tipo: "reserva" }).select("id").single()
        if (error) throw error
        reservaId = r.id as number
      }
      const { error: e3 } = await sb.from("reserva_mesas").insert(mesas.map((mesa_id) => ({ reserva_id: reservaId, mesa_id })))
      if (e3) throw e3

      toast.success(editar ? "Reserva alterada" : "Reserva gravada")
      setConflitos(null)
      onGravado()
      onFechar()
    } catch (e) {
      toast.error(mensagemErro(e))
    } finally {
      setAGravar(false)
    }
  }

  async function cancelarReserva() {
    if (!editar || !confirm(`Cancelar a reserva de ${editar.nome}?`)) return
    const { error } = await supabaseBrowser().from("reservas").update({ estado: "cancelada" }).eq("id", editar.id)
    if (error) return toast.error(mensagemErro(error))
    toast.success("Reserva cancelada")
    onGravado()
    onFechar()
  }

  return (
    <>
      <Dialog open={!!pedido} onOpenChange={(aberto) => !aberto && onFechar()}>
        <DialogContent className="flex max-h-[92dvh] flex-col gap-0 p-0 sm:max-w-lg">
          <DialogHeader className="border-b p-4 pr-12">
            <DialogTitle className="text-lg">{editar ? "Editar reserva" : "Nova reserva"}</DialogTitle>
            <DialogDescription>{NOME_SERVICO[tipo]} · {formatarData(data)}</DialogDescription>
          </DialogHeader>

          <form id="form-reserva" className="flex-1 space-y-5 overflow-y-auto p-4"
            onSubmit={(e) => { e.preventDefault(); gravar() }}>
            <Campo titulo="Nome">
              <NomeCliente valor={nome} onChange={setNome} />
            </Campo>

            <Campo titulo="Pessoas">
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <Escolha key={n} ativo={pessoas === n} onClick={() => setPessoas(n)}>{n}</Escolha>
                ))}
              </div>
              <Input type="number" inputMode="numeric" min={1} placeholder="Mais de 10? Escreve aqui"
                className="mt-2 h-11" value={pessoas && pessoas > 10 ? pessoas : ""}
                onChange={(e) => setPessoas(Number(e.target.value) || null)} />
            </Campo>

            <Campo titulo="Hora">
              <div className="grid grid-cols-4 gap-2">
                {horasRapidas.map((h) => (
                  <Escolha key={h} ativo={hora === h} onClick={() => setHora(h)}>{h}</Escolha>
                ))}
              </div>
              <Input type="time" className="mt-2 h-11" value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Outra hora" />
            </Campo>

            <Campo titulo={`Mesas${mesas.length ? ` · ${lugares} lugares` : ""}`}>
              <div className="grid grid-cols-6 gap-2">
                {dados.mesas.map((m) => (
                  <Escolha key={m.id} ativo={mesas.includes(m.id)} onClick={() => alternarMesa(m.id)}
                    aviso={ocupadas.has(m.id)}>
                    <span className="text-base font-bold">{m.numero}</span>
                    <span className="block text-[10px] font-normal opacity-70">{m.lugares}p</span>
                  </Escolha>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Até 3 mesas. Contorno vermelho = ocupada a essa hora.</p>
            </Campo>

            {mesas.filter((id) => ocupadas.has(id)).map((id) => (
              <Aviso key={id}>Mesa {dados.mesas.find((m) => m.id === id)?.numero} ocupada a essa hora: {ocupadas.get(id)}</Aviso>
            ))}
            {pessoas && mesas.length > 0 && pessoas > lugares && (
              <Aviso>{pessoas} pessoas para {lugares} lugares. Podes gravar na mesma.</Aviso>
            )}
          </form>

          <DialogFooter className="m-0 flex-row gap-2 rounded-b-xl p-4">
            {editar && (
              <Button type="button" variant="destructive" className="h-12 flex-1" onClick={cancelarReserva}>
                Cancelar reserva
              </Button>
            )}
            <Button type="submit" form="form-reserva" className="h-12 flex-1 text-base" disabled={!pronto || aGravar}>
              {aGravar ? "A gravar…" : "Gravar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* RF14: conflito -> escolher qual reserva fica; a outra é apagada */}
      <Dialog open={!!conflitos} onOpenChange={(a) => !a && setConflitos(null)}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Mesa já reservada a essa hora</DialogTitle>
            <DialogDescription>
              Conflito com {conflitos?.map((c) => `${c.nome ?? "sem nome"} às ${c.hora.slice(0, 5)}`).join(", ")}.
              Qual queres manter? A outra é apagada.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Button className="h-12" variant="destructive" disabled={aGravar}
              onClick={() => gravar(conflitos!.map((c) => c.reserva_id))}>
              Manter a nova ({nome.nome}, {hora})
            </Button>
            <Button className="h-12" variant="outline" onClick={() => setConflitos(null)}>
              Manter {conflitos?.length === 1 ? `a de ${conflitos[0].nome ?? "sem nome"}` : "as existentes"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function Campo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-muted-foreground">{titulo}</legend>
      {children}
    </fieldset>
  )
}

function Escolha({ ativo, aviso, onClick, children }: { ativo: boolean; aviso?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo}
      className={cn(
        "min-h-11 rounded-lg border-2 px-1 py-1.5 text-sm font-medium transition active:scale-95",
        ativo ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background",
        aviso && "border-red-500 dark:border-red-400",
      )}>
      {children}
    </button>
  )
}

function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-amber-100 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {children}
    </p>
  )
}

function mensagemErro(e: unknown) {
  const m = (e as { message?: string })?.message ?? String(e)
  if (m.includes("Failed to fetch")) return "Sem internet. Tenta de novo."
  return m
}
