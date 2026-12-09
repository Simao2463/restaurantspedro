import { redirect } from "next/navigation"
import { hojeISO } from "@/lib/datas"

// Calcula "hoje" a cada pedido, não na compilação
export const dynamic = "force-dynamic"

// O middleware já garantiu telemóvel ativado e sessão iniciada.
export default function Inicio() {
  redirect(`/dia/${hojeISO()}`)
}
