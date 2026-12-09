-- =====================================================================
-- Sistema de reservas – Restaurante S. Pedro
-- Migração 0001: tabelas, regras, médias, permissões (RLS)
-- Referências RFxx/RNFxx: docs/requisitos.md
-- Hora local de referência: Europe/Lisbon
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type perfil         as enum ('admin', 'chefe', 'colaborador');  -- colaborador = "funcionário" nos requisitos
create type tipo_servico   as enum ('almoco', 'jantar');
create type tipo_reserva   as enum ('reserva', 'sem_reserva');          -- RF25
create type estado_reserva as enum ('marcada', 'terminada', 'cancelada');
create type zona           as enum ('interior', 'esplanada');           -- esplanada fica para depois (RF23)
create type tipo_fecho     as enum ('dia', 'almoco', 'jantar');

-- ---------------------------------------------------------------------
-- Contas (RF15 a RF17, RF42)
-- Uma conta Supabase Auth por perfil (admin, chefe, colaborador).
-- ---------------------------------------------------------------------
create table utilizadores (
  id        uuid primary key references auth.users (id) on delete cascade,
  nome      text not null,
  perfil    perfil not null,
  ativo     boolean not null default true,                -- RF15a
  criado_em timestamptz not null default now()
);

-- Perfil de quem está a fazer o pedido (null = sem acesso)
create or replace function perfil_atual() returns perfil
language sql stable security definer set search_path = public as $$
  select perfil from utilizadores where id = auth.uid() and ativo
$$;

-- ---------------------------------------------------------------------
-- Configuração
-- ---------------------------------------------------------------------
create table definicoes (                                   -- RF15d
  chave text primary key,
  valor text not null
);

create table horario_semanal (                              -- RF2, RF21, RF15c
  dia_semana       int not null check (dia_semana between 1 and 7),  -- 1 = segunda … 7 = domingo (isodow)
  tipo             tipo_servico not null,
  aberto           boolean not null default true,
  abre             time not null,
  ultima_entrada   time not null,                           -- RF2: 14:45 / 21:45 = última entrada
  fecho_automatico time not null,                           -- RF19: 17:00 / 01:00 (01:00 = dia seguinte)
  primary key (dia_semana, tipo)
);

create table dias_fecho (                                   -- RF22
  data       date not null,
  servico    tipo_fecho not null,
  motivo     text,
  criado_por uuid references utilizadores (id) default auth.uid(),
  criado_em  timestamptz not null default now(),
  primary key (data, servico)
);

-- ---------------------------------------------------------------------
-- Sala
-- Coordenadas em unidades da sala (ver definicoes sala_largura / sala_altura).
-- ---------------------------------------------------------------------
create table mesas (                                        -- RF27
  id      bigint generated always as identity primary key,
  numero  int not null,
  zona    zona not null default 'interior',
  lugares int not null check (lugares > 0),
  forma   text not null default 'retangular' check (forma in ('retangular', 'quadrada')),
  pos_x   numeric not null,
  pos_y   numeric not null,
  largura numeric not null,
  altura  numeric not null,
  ativa   boolean not null default true,                    -- RF15b
  unique (zona, numero)
);

create table mesas_juntaveis (                              -- RF11
  mesa_a bigint not null references mesas (id) on delete cascade,
  mesa_b bigint not null references mesas (id) on delete cascade,
  primary key (mesa_a, mesa_b),
  check (mesa_a < mesa_b)
);

create table elementos_mapa (                               -- porta, pilar
  id      bigint generated always as identity primary key,
  tipo    text not null check (tipo in ('porta', 'pilar')),
  zona    zona not null default 'interior',
  pos_x   numeric not null,
  pos_y   numeric not null,
  largura numeric not null,
  altura  numeric not null
);

-- ---------------------------------------------------------------------
-- Clientes (RF6, RF9, RF41)
-- ---------------------------------------------------------------------
create table clientes (
  id           bigint generated always as identity primary key,
  nome         text not null,
  telefone     text not null unique,                      -- RF41: um cliente por telefone
  criado_por   uuid references utilizadores (id) default auth.uid(),
  criado_em    timestamptz not null default now(),
  alterado_por uuid references utilizadores (id),
  alterado_em  timestamptz
);

-- ---------------------------------------------------------------------
-- Serviços: um por almoço/jantar de cada dia (RF18, RF19)
-- Criado pela aplicação quando é precisa a primeira reserva desse serviço.
-- ---------------------------------------------------------------------
create table servicos (
  id            bigint generated always as identity primary key,
  data          date not null,
  tipo          tipo_servico not null,
  terminado_em  timestamptz,                                -- null = serviço aberto
  terminado_por uuid references utilizadores (id),          -- null + terminado_em = fecho automático
  unique (data, tipo)
);

-- ---------------------------------------------------------------------
-- Reservas e clientes sem reserva
-- "A comer" não se guarda: estado = 'marcada' e inicio <= now() e fim is null.
-- ---------------------------------------------------------------------
create table reservas (
  id               bigint generated always as identity primary key,
  servico_id       bigint not null references servicos (id) on delete cascade,
  tipo             tipo_reserva not null default 'reserva',
  hora             time not null,                         -- RF33: hora livre
  nome             text,
  cliente_id       bigint references clientes (id) on delete set null,  -- null = nome sem ficha (RF30)
  n_pessoas        int check (n_pessoas > 0),
  estado           estado_reserva not null default 'marcada',
  inicio           timestamptz,                           -- preenchido por trigger (RF40)
  fim              timestamptz,                           -- RF10; corrigível (RF38)
  fecho_automatico boolean not null default false,        -- RF19: fora das médias
  criado_por       uuid references utilizadores (id) default auth.uid(),
  criado_em        timestamptz not null default now(),
  alterado_por     uuid references utilizadores (id),
  alterado_em      timestamptz,
  check (tipo = 'sem_reserva' or (nome is not null and n_pessoas is not null)),
  check (fim is null or fim > inicio)
);

create table reserva_mesas (                                -- RF12, RF28
  reserva_id bigint not null references reservas (id) on delete cascade,
  mesa_id    bigint not null references mesas (id),
  servico_id bigint not null references servicos (id) on delete cascade,  -- preenchido por trigger
  primary key (reserva_id, mesa_id)
);

-- Mesas juntas num serviço (RF11, RF12, RF28). Cada junção vale só para
-- o seu serviço: no serviço seguinte a sala volta ao normal (RF18).
-- A regra "só pares de mesas_juntaveis" é validada na aplicação.
create table juncoes (
  id         bigint generated always as identity primary key,
  servico_id bigint not null references servicos (id) on delete cascade,
  criado_por uuid references utilizadores (id) default auth.uid(),
  criado_em  timestamptz not null default now()
);

create table juncao_mesas (
  juncao_id  bigint not null references juncoes (id) on delete cascade,
  mesa_id    bigint not null references mesas (id),
  servico_id bigint not null references servicos (id) on delete cascade,  -- preenchido por trigger
  primary key (juncao_id, mesa_id),
  unique (servico_id, mesa_id)                            -- uma mesa só numa junção por serviço
);

-- ---------------------------------------------------------------------
-- Registo de atividade (RF15f)
-- ---------------------------------------------------------------------
create table registo_atividade (
  id            bigint generated always as identity primary key,
  utilizador_id uuid default auth.uid(),
  acao          text not null,                            -- insert / update / delete
  tabela        text not null,
  registo_id    text,
  antes         jsonb,
  depois        jsonb,
  feito_em      timestamptz not null default now()
);

create index on reservas (servico_id);
create index on reservas (cliente_id);
create index on reserva_mesas (servico_id, mesa_id);
create index on servicos (data);

-- =====================================================================
-- Triggers
-- =====================================================================

-- alterado_por / alterado_em
create or replace function marcar_alteracao() returns trigger
language plpgsql as $$
begin
  new.alterado_por := auth.uid();
  new.alterado_em  := now();
  return new;
end $$;

create trigger reservas_alteracao before update on reservas
  for each row execute function marcar_alteracao();
create trigger clientes_alteracao before update on clientes
  for each row execute function marcar_alteracao();

-- inicio = data do serviço + hora + margem (RF40); sem reserva = agora
create or replace function definir_inicio() returns trigger
language plpgsql as $$
declare
  d      date;
  margem int;
begin
  if new.tipo = 'sem_reserva' then
    new.inicio := coalesce(new.inicio, now());
  else
    select data into d from servicos where id = new.servico_id;
    select valor::int into margem from definicoes where chave = 'margem_chegada_min';
    new.inicio := ((d + new.hora) at time zone 'Europe/Lisbon')
                  + make_interval(mins => coalesce(margem, 6));
  end if;
  return new;
end $$;

create trigger reservas_inicio before insert or update of hora, servico_id, tipo on reservas
  for each row execute function definir_inicio();

-- Serviço válido: até 2 meses à frente, não fechado (RF21, RF22, RF39)
create or replace function validar_servico() returns trigger
language plpgsql as $$
declare
  meses int;
begin
  select valor::int into meses from definicoes where chave = 'antecedencia_max_meses';
  meses := coalesce(meses, 2);
  if new.data > current_date + make_interval(months => meses) then
    raise exception 'Só se pode reservar até % meses à frente', meses;
  end if;
  if exists (select 1 from horario_semanal
             where dia_semana = extract(isodow from new.data) and tipo = new.tipo and not aberto) then
    raise exception 'O restaurante está fechado neste serviço';
  end if;
  if exists (select 1 from dias_fecho
             where data = new.data and servico in ('dia', new.tipo::text::tipo_fecho)) then
    raise exception 'Este dia está marcado como fechado';
  end if;
  return new;
end $$;

create trigger servicos_validar before insert on servicos
  for each row execute function validar_servico();

-- reserva_mesas: copia servico_id e limita a 3 mesas (RF28)
create or replace function preparar_reserva_mesa() returns trigger
language plpgsql as $$
declare
  maximo int;
begin
  select servico_id into new.servico_id from reservas where id = new.reserva_id;
  select valor::int into maximo from definicoes where chave = 'max_mesas_juntas';
  if (select count(*) from reserva_mesas where reserva_id = new.reserva_id) >= coalesce(maximo, 3) then
    raise exception 'Uma reserva pode ocupar no máximo % mesas', coalesce(maximo, 3);
  end if;
  return new;
end $$;

create trigger reserva_mesas_preparar before insert on reserva_mesas
  for each row execute function preparar_reserva_mesa();

-- juncao_mesas: copia servico_id e limita a 3 mesas (RF28)
create or replace function preparar_juncao_mesa() returns trigger
language plpgsql as $$
declare
  maximo int;
begin
  select servico_id into new.servico_id from juncoes where id = new.juncao_id;
  select valor::int into maximo from definicoes where chave = 'max_mesas_juntas';
  if (select count(*) from juncao_mesas where juncao_id = new.juncao_id) >= coalesce(maximo, 3) then
    raise exception 'Juntam-se no máximo % mesas', coalesce(maximo, 3);
  end if;
  return new;
end $$;

create trigger juncao_mesas_preparar before insert on juncao_mesas
  for each row execute function preparar_juncao_mesa();

-- Registo de atividade (RF15f)
create or replace function registar_atividade() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into registo_atividade (acao, tabela, registo_id, antes, depois)
  values (
    lower(tg_op),
    tg_table_name,
    coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id'),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger atividade after insert or update or delete on reservas        for each row execute function registar_atividade();
create trigger atividade after insert or update or delete on reserva_mesas   for each row execute function registar_atividade();
create trigger atividade after insert or update or delete on clientes        for each row execute function registar_atividade();
create trigger atividade after insert or update or delete on servicos        for each row execute function registar_atividade();
create trigger atividade after insert or update or delete on juncoes         for each row execute function registar_atividade();
create trigger atividade after insert or update or delete on dias_fecho      for each row execute function registar_atividade();
create trigger atividade after insert or update or delete on mesas           for each row execute function registar_atividade();
create trigger atividade after insert or update or delete on horario_semanal for each row execute function registar_atividade();
create trigger atividade after insert or update or delete on definicoes      for each row execute function registar_atividade();

-- =====================================================================
-- Médias (RF1, RF26, RF30) – só reservas terminadas, sem fecho automático
-- =====================================================================
create view media_cliente with (security_invoker = true) as
  select cliente_id, n_pessoas, avg(fim - inicio) as media, count(*) as n
  from reservas
  where estado = 'terminada' and not fecho_automatico and fim is not null
    and tipo = 'reserva' and cliente_id is not null
  group by cliente_id, n_pessoas;

create view media_registados with (security_invoker = true) as
  select n_pessoas, avg(fim - inicio) as media, count(*) as n
  from reservas
  where estado = 'terminada' and not fecho_automatico and fim is not null
    and tipo = 'reserva' and cliente_id is not null
  group by n_pessoas;

create view media_reservas with (security_invoker = true) as
  select avg(fim - inicio) as media, count(*) as n
  from reservas
  where estado = 'terminada' and not fecho_automatico and fim is not null
    and tipo = 'reserva';

create view media_sem_reserva with (security_invoker = true) as
  select avg(fim - inicio) as media, count(*) as n
  from reservas
  where estado = 'terminada' and not fecho_automatico and fim is not null
    and tipo = 'sem_reserva';

-- Duração a usar numa reserva (ordem do RF30)
create or replace function duracao_prevista(
  p_tipo       tipo_reserva,
  p_cliente_id bigint default null,
  p_n_pessoas  int default null
) returns interval
language sql stable as $$
  select coalesce(
    case
      when p_tipo = 'sem_reserva' then (select media from media_sem_reserva)
      when p_cliente_id is not null then coalesce(
        (select media from media_cliente where cliente_id = p_cliente_id and n_pessoas = p_n_pessoas),
        (select media from media_registados where n_pessoas = p_n_pessoas))
      else (select media from media_reservas)
    end,
    make_interval(mins => coalesce(
      (select valor::int from definicoes where chave = 'duracao_omissao_min'), 45))
  )
$$;

-- Reservas que ocupam uma mesa num intervalo (base para RF14, RF25 e RF34)
create or replace function conflitos_mesa(
  p_mesa_id         bigint,
  p_servico_id      bigint,
  p_inicio          timestamptz,
  p_fim             timestamptz,
  p_ignorar_reserva bigint default null
) returns table (reserva_id bigint, nome text, hora time, inicio timestamptz, fim_previsto timestamptz)
language sql stable as $$
  select r.id, r.nome, r.hora, r.inicio,
         coalesce(r.fim, r.inicio + duracao_prevista(r.tipo, r.cliente_id, r.n_pessoas))
  from reservas r
  join reserva_mesas rm on rm.reserva_id = r.id
  where rm.mesa_id = p_mesa_id
    and rm.servico_id = p_servico_id
    and r.estado = 'marcada'
    and r.id is distinct from p_ignorar_reserva
    and r.inicio < p_fim
    and coalesce(r.fim, r.inicio + duracao_prevista(r.tipo, r.cliente_id, r.n_pessoas)) > p_inicio
$$;

-- =====================================================================
-- Fecho automático (RF19): 17:00 almoço, 01:00 jantar (hora de Lisboa)
-- =====================================================================
create or replace function fechar_servicos_automaticamente() returns void
language plpgsql security definer set search_path = public as $$
declare
  s      record;
  agora  timestamp := now() at time zone 'Europe/Lisbon';
  limite timestamp;
begin
  for s in
    select sv.id, sv.data, h.fecho_automatico
    from servicos sv
    join horario_semanal h on h.dia_semana = extract(isodow from sv.data) and h.tipo = sv.tipo
    where sv.terminado_em is null
  loop
    limite := s.data + s.fecho_automatico;
    if s.fecho_automatico < time '12:00' then
      limite := limite + interval '1 day';               -- 01:00 = madrugada seguinte
    end if;
    if agora >= limite then
      update reservas
         set fim = limite at time zone 'Europe/Lisbon',
             estado = 'terminada',
             fecho_automatico = true
       where servico_id = s.id and estado = 'marcada' and fim is null;
      update servicos set terminado_em = now() where id = s.id;
    end if;
  end loop;
end $$;

-- pg_cron corre em UTC; corre de 15 em 15 min e a função compara com a hora de Lisboa
create extension if not exists pg_cron;
select cron.schedule('fecho-automatico', '*/15 * * * *', 'select public.fechar_servicos_automaticamente()');

-- =====================================================================
-- Permissões (RLS) – secção 7.4 dos requisitos
-- =====================================================================
alter table utilizadores      enable row level security;
alter table definicoes        enable row level security;
alter table horario_semanal   enable row level security;
alter table dias_fecho        enable row level security;
alter table mesas             enable row level security;
alter table mesas_juntaveis   enable row level security;
alter table elementos_mapa    enable row level security;
alter table clientes          enable row level security;
alter table servicos          enable row level security;
alter table reservas          enable row level security;
alter table reserva_mesas     enable row level security;
alter table juncoes           enable row level security;
alter table juncao_mesas      enable row level security;
alter table registo_atividade enable row level security;

-- Todos os perfis: ler e escrever reservas, mesas da reserva e junções
-- (apagar incluído: RF14 apaga a reserva não escolhida)
create policy todos on reservas      for all to authenticated using (perfil_atual() is not null) with check (perfil_atual() is not null);
create policy todos on reserva_mesas for all to authenticated using (perfil_atual() is not null) with check (perfil_atual() is not null);
create policy todos on juncoes       for all to authenticated using (perfil_atual() is not null) with check (perfil_atual() is not null);
create policy todos on juncao_mesas  for all to authenticated using (perfil_atual() is not null) with check (perfil_atual() is not null);

-- Serviços: todos leem, criam e terminam; só o admin apaga
create policy ler      on servicos for select to authenticated using (perfil_atual() is not null);
create policy criar    on servicos for insert to authenticated with check (perfil_atual() is not null);
create policy terminar on servicos for update to authenticated using (perfil_atual() is not null) with check (perfil_atual() is not null);
create policy apagar   on servicos for delete to authenticated using (perfil_atual() = 'admin');

-- Clientes: todos leem; chefe e admin criam e alteram; só o admin apaga (RF16, RF15e)
create policy ler     on clientes for select to authenticated using (perfil_atual() is not null);
create policy criar   on clientes for insert to authenticated with check (perfil_atual() in ('chefe', 'admin'));
create policy alterar on clientes for update to authenticated using (perfil_atual() in ('chefe', 'admin')) with check (perfil_atual() in ('chefe', 'admin'));
create policy apagar  on clientes for delete to authenticated using (perfil_atual() = 'admin');

-- Dias de fecho: todos leem; chefe e admin escrevem (RF22)
create policy ler      on dias_fecho for select to authenticated using (perfil_atual() is not null);
create policy escrever on dias_fecho for all to authenticated using (perfil_atual() in ('chefe', 'admin')) with check (perfil_atual() in ('chefe', 'admin'));

-- Configuração da sala e do sistema: todos leem; só o admin escreve (RF15b, RF15c, RF15d)
create policy ler      on mesas           for select to authenticated using (perfil_atual() is not null);
create policy escrever on mesas           for all    to authenticated using (perfil_atual() = 'admin') with check (perfil_atual() = 'admin');
create policy ler      on mesas_juntaveis for select to authenticated using (perfil_atual() is not null);
create policy escrever on mesas_juntaveis for all    to authenticated using (perfil_atual() = 'admin') with check (perfil_atual() = 'admin');
create policy ler      on elementos_mapa  for select to authenticated using (perfil_atual() is not null);
create policy escrever on elementos_mapa  for all    to authenticated using (perfil_atual() = 'admin') with check (perfil_atual() = 'admin');
create policy ler      on horario_semanal for select to authenticated using (perfil_atual() is not null);
create policy escrever on horario_semanal for all    to authenticated using (perfil_atual() = 'admin') with check (perfil_atual() = 'admin');
create policy ler      on definicoes      for select to authenticated using (perfil_atual() is not null);
create policy escrever on definicoes      for all    to authenticated using (perfil_atual() = 'admin') with check (perfil_atual() = 'admin');

-- Contas: cada um vê a sua; o admin gere todas (RF15a)
create policy propria  on utilizadores for select to authenticated using (id = auth.uid());
create policy escrever on utilizadores for all    to authenticated using (perfil_atual() = 'admin') with check (perfil_atual() = 'admin');

-- Registo de atividade: só o admin lê; escrito apenas pelo trigger
create policy ler on registo_atividade for select to authenticated using (perfil_atual() = 'admin');

-- =====================================================================
-- Tempo real (RNF6): mudanças aparecem nos outros telemóveis
-- =====================================================================
alter publication supabase_realtime add table reservas, reserva_mesas, juncoes, juncao_mesas, servicos;
