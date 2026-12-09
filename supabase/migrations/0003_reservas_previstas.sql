-- =====================================================================
-- Migração 0003: reservas com a hora de fim prevista
-- Evita repetir na app o cálculo de duracao_prevista() (RF1, RF30).
-- =====================================================================
create view reservas_previstas with (security_invoker = true) as
  select r.id, r.servico_id, r.tipo, r.hora, r.nome, r.cliente_id, r.n_pessoas,
         r.estado, r.inicio, r.fim,
         coalesce(r.fim, r.inicio + duracao_prevista(r.tipo, r.cliente_id, r.n_pessoas)) as fim_previsto
  from reservas r;
