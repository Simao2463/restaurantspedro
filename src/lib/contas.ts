import type { Perfil } from "./tipos"

// Uma conta Supabase Auth por perfil (RF42). Criar no painel do Supabase
// (Authentication > Users > Add user, com "Auto Confirm User") com estes emails.
export const EMAIL_CONTA: Record<Perfil, string> = {
  admin: "admin@restaurantspedro.app",
  chefe: "chefe@restaurantspedro.app",
  colaborador: "colaborador@restaurantspedro.app",
}
