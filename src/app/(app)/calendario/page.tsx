import { hojeISO } from "@/lib/datas"
import { Calendario } from "./calendario"

export default async function PaginaCalendario({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams
  return <Calendario mes={mes && /^\d{4}-\d{2}$/.test(mes) ? mes : hojeISO().slice(0, 7)} />
}
