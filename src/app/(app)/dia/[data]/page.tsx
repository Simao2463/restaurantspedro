import { notFound } from "next/navigation"
import { hojeISO, minutosAgora } from "@/lib/datas"
import type { TipoServico } from "@/lib/tipos"
import { VistaDia } from "./vista-dia"

export default async function Dia({
  params, searchParams,
}: {
  params: Promise<{ data: string }>
  searchParams: Promise<{ s?: string }>
}) {
  const { data } = await params
  const { s } = await searchParams
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) notFound()
  // Sem escolha: hoje depois das 16:00 abre no jantar
  const tipo: TipoServico = s === "jantar" || s === "almoco" ? s
    : data === hojeISO() && minutosAgora() >= 16 * 60 ? "jantar" : "almoco"
  return <VistaDia key={`${data}-${tipo}`} data={data} tipo={tipo} />
}
