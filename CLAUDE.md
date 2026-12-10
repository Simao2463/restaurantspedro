# Reservas – Restaurante S. Pedro

Aplicação web (PWA) para substituir o caderno de reservas do restaurante. Usada no telemóvel pelo dono (chefe), por colaboradores e por um admin.

**Fonte da verdade dos requisitos:** `docs/requisitos.md` (numerados RF1–RF45, RNF1–RNF8). Antes de implementar uma funcionalidade, lê os RF correspondentes. Mapa da sala: `docs/mapa-sala.jpg` e secção 4.8.

## Regras do projeto

- **Interface em português de Portugal** (textos, datas `dd/mm/aaaa`, hora 24h). Fuso horário: `Europe/Lisbon` em todo o lado.
- **Telemóvel primeiro** (iPhone e Android, ecrã ~390 px). Botões grandes, pensados para usar com uma mão durante o serviço.
- **No máximo 10 toques** para fazer uma reserva, a contar do toque no atalho da app (RF3). Se um ecrã ameaçar este limite, para e pergunta.
- **Código simples e legível.** Preferir a solução mais curta que funciona; nada de abstrações antecipadas.
- **Modo escuro e claro** (RNF4), com shadcn/ui.
- **Avisos só dentro da app** (RF43): sem notificações push.
- Fazer por fases (abaixo). Não começar a fase seguinte sem a anterior estar a funcionar no telemóvel.

## Stack

- Next.js (App Router, TypeScript) + Tailwind CSS + shadcn/ui
- Supabase: Postgres, Auth, Realtime (`@supabase/supabase-js` + `@supabase/ssr`)
- PWA: manifest + service worker (ex.: Serwist). Sem internet, a lista de reservas de hoje continua visível (RNF2)
- Alojamento: Vercel (projeto `restaurantspedro`, ligado a este repositório)

## Variáveis de ambiente

Já configuradas na Vercel:

| Nome | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://cueslkspevhrwygoyrsg.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | chave pública `sb_publishable_…` |

Variáveis **secretas, só no servidor** (pedir ao Simão para as criar na Vercel como *Secret* quando forem precisas; nunca com prefixo `NEXT_PUBLIC_`, nunca no repositório):

| Nome | Uso |
| --- | --- |
| `CODIGO_ATIVACAO` | código para ativar um telemóvel (RF44) |
| `PIN_CHEFE` | PIN do chefe (RF45) |
| `SENHA_CONTA_CHEFE`, `SENHA_CONTA_COLABORADOR` | palavras-passe longas das contas Supabase desses perfis |
| `SEGREDO_COOKIE` | assinar o cookie de dispositivo ativado |
| `CRON_SECRET` | o Vercel Cron envia-o à rota `/api/manter-ativo` (RNF7) |

Para desenvolvimento local, criar `.env.local` (já no `.gitignore`). **Nunca usar nem pedir a chave `service_role` / `sb_secret_`.**

## Acesso (RF42, RF44, RF45)

O ecrã inicial é de boas-vindas com três opções: **Chefe**, **Colaborador**, **Admin**. Não há conta por pessoa: há **uma conta Supabase Auth por perfil** (3 contas, criadas à mão no painel do Supabase e ligadas na tabela `utilizadores`).

1. **Ativar o telemóvel (uma vez):** sem ativação, a app só mostra um ecrã para escrever o código. Uma rota de servidor compara com `CODIGO_ATIVACAO` e grava um cookie `httpOnly`, assinado com `SEGREDO_COOKIE`, de longa duração.
2. **Colaborador:** um toque. A rota de servidor (só com cookie válido) faz login na conta colaborador com `SENHA_CONTA_COLABORADOR` e devolve a sessão.
3. **Chefe:** pede o PIN; a rota de servidor compara com `PIN_CHEFE` e faz login na conta chefe.
4. **Admin:** pede a palavra-passe, que é a da própria conta admin no Supabase (login direto).
5. A sessão fica sempre iniciada no telemóvel (RNF6). Deve haver forma de voltar ao ecrã de boas-vindas para trocar de perfil.

A segurança dos dados assenta no **RLS** (já na migração): a chave pública sozinha não dá acesso a nada sem sessão de um perfil ativo.

## Base de dados

Migrações em `supabase/migrations/` (testadas em Postgres 16):

- `0001_inicial.sql` — 14 tabelas, triggers, vistas das médias, `duracao_prevista()`, `conflitos_mesa()`, fecho automático (pg_cron) e **RLS em todas as tabelas**.
- `0004_permissoes.sql` — GRANT às tabelas, vistas e funções para `authenticated` (este projeto não dá acesso automático a tabelas novas; sem isto: "permission denied for table"). O RLS continua a decidir o resto.
- `0003_reservas_previstas.sql` — vista `reservas_previstas` (reservas + `fim_previsto`), usada pelo mapa e pelas horas livres.
- `0002_dados_iniciais.sql` — definições, horário semanal, 11 mesas da sala interior com coordenadas, pares que se juntam, porta e pilar, **15 clientes inventados** para testes.

Aplicar com a Supabase CLI (`supabase link --project-ref cueslkspevhrwygoyrsg` e `supabase db push`) ou colando os ficheiros no SQL Editor, por ordem. Se `create extension pg_cron` falhar, ativar a extensão **Cron** no painel do Supabase e voltar a correr.

Regras que já estão na base de dados (não duplicar na app sem necessidade):

- `reservas.inicio` = data do serviço + hora + `margem_chegada_min` (RF40, hoje 0 desde a migração `0005_chegada_a_hora.sql`), por trigger; a app lê a mesma margem de `definicoes`. "A comer" = `estado = 'marcada'` e `inicio <= now()` e `fim is null`.
- `servicos`: um por almoço/jantar de cada dia, criado pela app quando é preciso; o trigger recusa dias fechados (RF21, RF22) e mais de 2 meses à frente (RF39).
- Máximo de 3 mesas por reserva e por junção (RF28).
- Telefone de cliente único (RF41).
- Médias: vistas `media_cliente`, `media_registados`, `media_reservas`, `media_sem_reserva`; usar sempre `duracao_prevista(tipo, cliente_id, n_pessoas)` (RF1, RF26, RF30).
- `conflitos_mesa(mesa, servico, inicio, fim)` devolve as reservas que ocupam a mesa nesse intervalo: base para RF14 (bloquear e perguntar qual manter; a outra é apagada), RF25 e RF34 (avisos).
- Fecho automático às 17:00 (almoço) e 01:00 (jantar) se ninguém terminar o serviço; essas refeições ficam fora das médias (RF19).
- Registo de atividade automático (RF15f).

Regras que ficam **na app**:

- Juntar mesas só entre pares de `mesas_juntaveis` (RF11); grupo de 3 só 1+7+11. No mapa, mesas juntas com a mesma cor e um número (meio, ou o mais baixo se forem 2) (RF28).
- Aviso aos 30 min de atraso, cancelamento só após confirmação (RF35).
- Aviso de lugares a mais, sem bloquear (RF36).
- Ao marcar "a mesa já saiu", gravar `fim = now()` e `estado = 'terminada'` (RF10).
- Subscrever o Realtime de `reservas`, `reserva_mesas`, `juncoes`, `juncao_mesas` e `servicos` para atualizar todos os telemóveis (RNF6).

## Fases

**Fase 1 – substituir o caderno** (feita e publicada; falta usar no telemóvel durante um serviço real)
- [x] Projeto Next.js 15 + Tailwind 4 + shadcn/ui (estilo base-ui) + PWA (Serwist, `src/app/sw.ts`, manifest e ícones gerados)
- [x] Deploy na Vercel (push para `main`, funções em `lhr1`) e variáveis secretas definidas
- [x] Migrações 0001–0005 aplicadas; 3 contas e linhas em `utilizadores` criadas
- [x] Ativação do telemóvel (`/ativar`) e ecrã de boas-vindas (`/entrar`); `src/middleware.ts` protege o resto
- [x] Calendário (`/calendario`) → dia (`/dia/[data]?s=almoco|jantar`) com mapa da sala e número em cada mesa
- [x] Nova / editar reserva (`src/components/form-reserva.tsx`): combobox de clientes (RF7), pessoas, hora, até 3 mesas, conflito RF14, aviso RF36, cancelar
- [x] Horas livres por mesa (RF5), separador no dia
- [x] Lista de hoje (`/hoje`, RF31), guardada no telemóvel para funcionar sem internet
- [x] Painel da mesa (`src/components/painel-mesa.tsx`): ao tocar numa mesa com reservas, marcar "Chegou" (`chegou_em`), editar ou nova reserva; mesa livre vai direto ao formulário
- [x] Manter o Supabase ativo (RNF7): `src/app/api/manter-ativo/route.ts` + cron em `vercel.json` (todos os dias às 09:00 UTC)

Caminho de uma reserva: abrir app (1) → data (2) → dia (3) → almoço/jantar (4) → mesa no mapa (5) → escolher nome na combobox (6) → pessoas (7) → hora (8) → Gravar (9).

**Contas Supabase Auth** (emails em `src/lib/contas.ts`; criar com "Auto Confirm User"): `admin@restaurantspedro.app`, `chefe@restaurantspedro.app`, `colaborador@restaurantspedro.app`. Depois, para cada uma: `insert into utilizadores (id, nome, perfil) values ('<uuid da conta>', 'Chefe', 'chefe');` (idem admin e colaborador).

**Desenvolvimento local:** `.env.local` (ver `.env.example`); `npm run dev`. O service worker só é gerado em `npm run build`.

**Fase 2 – sala ao vivo:** nome sobre a mesa ocupada (RF24), sentar sem reserva (RF25), "a mesa já saiu" e correção da hora (RF10, RF38), médias e avisos (RF14, RF34–RF36), juntar mesas (RF11, RF28), terminar serviço (RF18).

**Fase 3 – gestão:** clientes (chefe), dias de fecho, funções de admin (RF15a–h), estatísticas.

**Depois:** esplanada (RF23).

## Manter o Supabase ativo (RNF7)

O plano gratuito pausa o projeto após ~1 semana sem atividade. Feito: o Vercel Cron chama `/api/manter-ativo` todos os dias (com `CRON_SECRET`); a rota entra como colaborador e faz:

```sql
select count(*) from reservas r join servicos s on s.id = r.servico_id where s.data = current_date + 1;
```
