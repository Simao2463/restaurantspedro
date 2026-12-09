-- =====================================================================
-- Migração 0002: dados iniciais
-- Mapa da sala interior (versão de testes, docs/mapa-sala.jpg),
-- horários, definições e clientes INVENTADOS para testes.
-- =====================================================================

-- Definições (RF13, RF28, RF35, RF39, RF40) e tamanho da sala no mapa
insert into definicoes (chave, valor) values
  ('duracao_omissao_min',     '45'),
  ('margem_chegada_min',      '6'),
  ('atraso_cancelamento_min', '30'),
  ('antecedencia_max_meses',  '2'),
  ('max_mesas_juntas',        '3'),
  ('sala_largura',            '113'),   -- unidades do mapa (coordenadas das mesas abaixo)
  ('sala_altura',             '95');

-- Horário semanal (RF2, RF19, RF21). 1 = segunda … 7 = domingo
-- Fechado: quarta (3) todo o dia e domingo (7) ao jantar
insert into horario_semanal (dia_semana, tipo, aberto, abre, ultima_entrada, fecho_automatico)
select d, t::tipo_servico,
       not (d = 3 or (d = 7 and t = 'jantar')),
       case t when 'almoco' then time '12:15' else time '19:15' end,
       case t when 'almoco' then time '14:45' else time '21:45' end,
       case t when 'almoco' then time '17:00' else time '01:00' end
from generate_series(1, 7) d, unnest(array['almoco', 'jantar']) t;

-- Mesas da sala interior (secção 4.8). Coordenadas aproximadas do esboço.
insert into mesas (numero, lugares, forma, pos_x, pos_y, largura, altura) values
  ( 1, 4, 'retangular',  3, 73, 32, 10),
  ( 2, 4, 'retangular',  4, 51, 28, 12),
  ( 3, 4, 'retangular',  3, 28, 24, 12),
  ( 4, 4, 'retangular',  5,  8, 21, 10),
  ( 5, 4, 'retangular', 46, 25, 17,  9),
  ( 6, 4, 'retangular', 47, 43, 18, 11),
  ( 7, 4, 'retangular', 47, 64, 20, 11),
  ( 8, 2, 'quadrada',   78, 40,  9,  8),
  ( 9, 6, 'retangular', 81,  5, 26, 13),
  (10, 4, 'retangular', 91, 31, 19, 12),
  (11, 4, 'retangular', 89, 60, 22, 12);

insert into elementos_mapa (tipo, pos_x, pos_y, largura, altura) values
  ('porta', 45,  1, 18, 17),
  ('pilar', 67, 38,  8, 10);

-- Pares que se podem juntar (RF11): 1+7, 2+6, 7+11, 8+10
insert into mesas_juntaveis (mesa_a, mesa_b)
select least(a.id, b.id), greatest(a.id, b.id)
from (values (1, 7), (2, 6), (7, 11), (8, 10)) p (x, y)
join mesas a on a.numero = p.x and a.zona = 'interior'
join mesas b on b.numero = p.y and b.zona = 'interior';

-- Clientes INVENTADOS só para testes (apagar antes de usar com dados reais)
insert into clientes (nome, telefone) values
  ('José Almeida',     '910000001'),
  ('Maria Fernandes',  '910000002'),
  ('António Costa',    '910000003'),
  ('Ana Rodrigues',    '910000004'),
  ('Manuel Pereira',   '910000005'),
  ('Rosa Martins',     '910000006'),
  ('Joaquim Sousa',    '910000007'),
  ('Fernanda Lopes',   '910000008'),
  ('Carlos Ribeiro',   '910000009'),
  ('Teresa Gomes',     '910000010'),
  ('José Carvalho',    '910000011'),   -- dois "José": testa a combobox (RF7)
  ('Luís Teixeira',    '910000012'),
  ('Paula Moreira',    '910000013'),
  ('Rui Pinto',        '910000014'),
  ('Isabel Marques',   '910000015');
