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
- `0002_dados_iniciais.sql` — definições, horário semanal, 11 mesas da sala interior com coordenadas, pares que se juntam, porta e pilar, **15 clientes inventados** para testes.

Aplicar com a Supabase CLI (`supabase link --project-ref cueslkspevhrwygoyrsg` e `supabase db push`) ou colando os ficheiros no SQL Editor, por ordem. Se `create extension pg_cron` falhar, ativar a extensão **Cron** no painel do Supabase e voltar a correr.

Regras que já estão na base de dados (não duplicar na app sem necessidade):

- `reservas.inicio` = data do serviço + hora + 6 min (RF40), por trigger. "A comer" = `estado = 'marcada'` e `inicio <= now()` e `fim is null`.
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

**Fase 1 – substituir o caderno** (começar aqui)
- [ ] Projeto Next.js + Tailwind + shadcn/ui + PWA instalável, deploy na Vercel
- [ ] Aplicar as migrações; criar as 3 contas e as linhas em `utilizadores`
- [ ] Ativação do telemóvel e ecrã de boas-vindas (Chefe / Colaborador / Admin)
- [ ] Calendário → mapa da sala do serviço (almoço/jantar) com número em cada mesa
- [ ] Nova reserva / editar reserva: nome com combobox de clientes (RF7), nº de pessoas, hora, mesas (RF12), em ≤ 10 toques
- [ ] Lista de mesas livres e horas livres (RF5)
- [ ] Lista de hoje por hora: hora, nome, nº de pessoas, mesa; sem telefone (RF31)

**Fase 2 – sala ao vivo:** nome sobre a mesa ocupada (RF24), sentar sem reserva (RF25), "a mesa já saiu" e correção da hora (RF10, RF38), médias e avisos (RF14, RF34–RF36), juntar mesas (RF11, RF28), terminar serviço (RF18).

**Fase 3 – gestão:** clientes (chefe), dias de fecho, funções de admin (RF15a–h), estatísticas.

**Depois:** esplanada (RF23).

## Manter o Supabase ativo (RNF7)

O plano gratuito pausa o projeto após ~1 semana sem atividade. Criar um Vercel Cron diário que chama uma rota que faz:

```sql
select count(*) from reservas r join servicos s on s.id = r.servico_id where s.data = current_date + 1;
```
