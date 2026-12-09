-- =====================================================================
-- Migração 0004: permissões de base (GRANT) para utilizadores com sessão
-- Este projeto não dá acesso automático às tabelas novas. O GRANT abre a
-- porta; quem pode fazer o quê continua a ser decidido pelo RLS (0001).
-- O papel anon (sem sessão) continua sem acesso a nada.
-- =====================================================================
grant usage on schema public to authenticated;

grant select, insert, update, delete on
  reservas, reserva_mesas, juncoes, juncao_mesas, servicos, clientes,
  dias_fecho, mesas, mesas_juntaveis, elementos_mapa, horario_semanal,
  definicoes, utilizadores
to authenticated;

grant select on registo_atividade to authenticated;

grant select on
  media_cliente, media_registados, media_reservas, media_sem_reserva, reservas_previstas
to authenticated;

grant execute on function
  perfil_atual(), duracao_prevista(tipo_reserva, bigint, int),
  conflitos_mesa(bigint, bigint, timestamptz, timestamptz, bigint)
to authenticated;

grant usage on all sequences in schema public to authenticated;

-- Garantir que quem não tem sessão não chega a nenhuma tabela
revoke all on all tables in schema public from anon;
