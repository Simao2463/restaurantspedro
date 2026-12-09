# Sistema de reservas – Restaurante (contexto para continuar)

Estou a planear um sistema de reservas para o restaurante dos meus pais. **Ainda não comeces a desenvolver**: quero só juntar e organizar requisitos. Vou enviar mais a seguir.

## Situação atual
O meu pai usa um caderno: guarda as reservas pelo nome ou pelo número de telefone de quem liga, com data, hora e número de pessoas.

## Objetivo
Uma aplicação web simples e leve, usável em iOS e Android, para ele registar as reservas.

## Stack proposta
- Next.js + Tailwind CSS, montado como PWA (instala-se pelo "Adicionar ao ecrã principal", sem lojas de apps)
- shadcn/ui (combobox com pesquisa e modo escuro/claro)
- Supabase (Postgres + autenticação) ou Turso/SQLite, em plano gratuito
- Alojamento na Vercel

## Requisitos
1. Calcular o tempo médio que cada cliente fica na mesa, para ajustar quantos turnos cabem em cada mesa.
2. Horário: almoço das 12:15 até cerca das 14:45; jantar das 19:15 até cerca das 21:45.
3. Reservar uma mesa em no máximo 10 cliques.
4. Mostrar o mapa de mesas do restaurante para escolher a mesa.
5. Lista de mesas livres e das horas livres de cada mesa.
6. Guardar o nome e os contactos de quem faz a reserva.
7. Ao escrever o nome da reserva (no mapa ou na lista de mesas livres), uma combobox vai sugerindo clientes conforme os caracteres escritos.
8. Modo escuro e modo claro.
9. Guardar os dados de todos os clientes: nome, número, nº de pessoas, última mesa e duração da refeição.
10. Ao sentar um cliente novo numa mesa onde o anterior ainda está registado, o sistema mostra que a mesa pode ser usada, mas obriga a marcar "a mesa anterior já saiu". Esse clique regista a hora de saída e alimenta o cálculo do tempo médio.

## Ainda por decidir
- Mapa: quantas mesas, quantos lugares cada uma e como estão dispostas.
- Se é preciso juntar mesas para grupos grandes.
- Dispositivos: só o telemóvel do meu pai, ou também um tablet ou computador no restaurante.
- Duração por omissão enquanto não há histórico (sugestão: 1h15).

## Novos requisitos
(escreve aqui)
