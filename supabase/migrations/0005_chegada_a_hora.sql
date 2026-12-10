-- =====================================================================
-- Migração 0005: o tempo conta logo à hora da reserva (RF40)
-- Antes: início = hora + 6 min. Agora: início = hora.
-- O valor continua em definicoes (o admin pode voltar a mudá-lo, RF15d).
-- =====================================================================
update definicoes set valor = '0' where chave = 'margem_chegada_min';

-- Recalcular o início das reservas ainda abertas (o trigger definir_inicio
-- corre quando a coluna hora é atualizada)
update reservas set hora = hora
where tipo = 'reserva' and estado = 'marcada';

-- ---------------------------------------------------------------------
-- Marcar à mão que a mesa chegou: o tempo passa a contar a partir daí.
-- Sem marcação, continua a contar sozinho à hora da reserva (RF40).
-- ---------------------------------------------------------------------
alter table reservas add column chegou_em timestamptz;

create or replace function definir_inicio() returns trigger
language plpgsql as $$
declare
  d      date;
  margem int;
begin
  if new.tipo = 'sem_reserva' then
    new.inicio := coalesce(new.inicio, now());
  elsif new.chegou_em is not null then
    new.inicio := new.chegou_em;                 -- chegada marcada
  else
    select data into d from servicos where id = new.servico_id;
    select valor::int into margem from definicoes where chave = 'margem_chegada_min';
    new.inicio := ((d + new.hora) at time zone 'Europe/Lisbon')
                  + make_interval(mins => coalesce(margem, 0));
  end if;
  return new;
end $$;

drop trigger reservas_inicio on reservas;
create trigger reservas_inicio before insert or update of hora, servico_id, tipo, chegou_em on reservas
  for each row execute function definir_inicio();

create or replace view reservas_previstas with (security_invoker = true) as
  select r.id, r.servico_id, r.tipo, r.hora, r.nome, r.cliente_id, r.n_pessoas,
         r.estado, r.inicio, r.fim,
         coalesce(r.fim, r.inicio + duracao_prevista(r.tipo, r.cliente_id, r.n_pessoas)) as fim_previsto,
         r.chegou_em
  from reservas r;
