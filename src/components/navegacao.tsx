"use client"

import { CalendarDays, LayoutGrid, ListOrdered } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { hojeISO } from "@/lib/datas"
import { cn } from "@/lib/utils"

// Barra de baixo: à mão do polegar durante o serviço
export function Navegacao() {
  const caminho = usePathname()
  const itens = [
    { href: `/dia/${hojeISO()}`, ativo: caminho.startsWith("/dia"), icone: LayoutGrid, texto: "Sala" },
    { href: "/calendario", ativo: caminho === "/calendario", icone: CalendarDays, texto: "Calendário" },
    { href: "/hoje", ativo: caminho === "/hoje", icone: ListOrdered, texto: "Lista de hoje" },
  ]
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden">
      <div className="mx-auto grid max-w-2xl grid-cols-3">
        {itens.map(({ href, ativo, icone: Icone, texto }) => (
          <Link key={texto} href={href}
            className={cn("flex h-16 flex-col items-center justify-center gap-1 text-xs",
              ativo ? "font-semibold text-primary" : "text-muted-foreground")}>
            <Icone className="size-6" />
            {texto}
          </Link>
        ))}
      </div>
    </nav>
  )
}
