import { LogOut } from "lucide-react"
import { BotaoTema } from "@/components/tema"
import { Navegacao } from "@/components/navegacao"
import { Button } from "@/components/ui/button"
import { EMAIL_CONTA } from "@/lib/contas"
import { supabaseServidor } from "@/lib/supabase/server"
import { sair } from "../entrar/acoes"

const NOME_PERFIL = { admin: "Admin", chefe: "Chefe", colaborador: "Colaborador" } as const

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  // Perfil a partir do email da sessão (verificado localmente, sem ida à base de dados)
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  const perfil = (Object.keys(EMAIL_CONTA) as (keyof typeof EMAIL_CONTA)[])
    .find((p) => EMAIL_CONTA[p] === data?.claims?.email)

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/95 px-3 py-1 backdrop-blur print:hidden">
        <span className="font-semibold">
          S. Pedro
          {perfil && <span className="ml-2 text-sm font-normal text-muted-foreground">· {NOME_PERFIL[perfil]}</span>}
        </span>
        <div className="flex items-center">
          <BotaoTema />
          <form action={sair}>
            <Button type="submit" variant="ghost" size="icon-lg" aria-label="Trocar de perfil">
              <LogOut className="size-5" />
            </Button>
          </form>
        </div>
      </header>
      <main className="flex-1 px-3 py-3">{children}</main>
      <Navegacao />
    </div>
  )
}
