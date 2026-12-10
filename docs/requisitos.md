# Sistema de reservas – Restaurante S. Pedro: requisitos

Versão de 09/12/2026. Requisitos fechados para a sala interior; a esplanada fica para uma fase posterior.

## 1. Contexto

Hoje as reservas ficam num caderno. O dono do restaurante (o chefe) regista cada uma pelo nome ou pelo telefone de quem liga, com data, hora e número de pessoas.

## 2. Objetivo

Uma aplicação web simples e leve, usável em iOS e Android, para registar as reservas no lugar do caderno.

## 3. Stack

| Camada | Escolha | Nota |
| --- | --- | --- |
| Frontend | Next.js + Tailwind CSS | Montado como PWA: instala-se com "Adicionar ao ecrã principal", sem lojas de apps |
| Componentes | shadcn/ui | Combobox com pesquisa; modo escuro/claro |
| Base de dados e autenticação | Supabase (Postgres + auth) | Plano gratuito; as atualizações em tempo real servem a sincronização entre telemóveis (RNF6) e as regras de acesso servem os perfis (RF15 a RF17) |
| Alojamento | Vercel | Plano gratuito |

## 4. Requisitos funcionais

A numeração RF mantém a ordem em que os requisitos foram definidos.

### 4.1 Reservas

- **RF3** – Reservar uma mesa em, no máximo, 10 cliques (podem ser menos), contados a partir do toque no atalho da aplicação no ecrã principal.
- **RF4** – Mostrar o mapa de mesas do restaurante para escolher a mesa.
- **RF27** – Cada mesa tem um número fixo atribuído no sistema. No mapa, todas as mesas mostram o seu número, mesmo sem reserva.
- **RF5** – Mostrar a lista de mesas livres e as horas livres de cada mesa.
- **RF7** – Para fazer uma reserva escreve-se apenas o nome. Se o nome já existir, uma combobox mostra os clientes com esse nome; ao escolher um, a reserva fica associada a esse cliente, com o nome, o contacto e a duração média da refeição dele.
- **RF11** – Na sala interior, um pequeno botão **+** entre mesas que estão **ponta a ponta** permite juntá-las quando for preciso (grupos grandes). Mesas paralelas (lado a lado) nunca se juntam. Quando alguém junta mesas, a mudança aparece para todos os utilizadores.
- **RF28** – Juntam-se no máximo **3 mesas** (na sala interior e na esplanada). No mapa, as mesas juntas aparecem como uma só: ficam todas da mesma cor e mostram um único número. Com 3 mesas, é o número da mesa do meio; com 2, o número mais baixo.
- **RF12** – No ecrã de adicionar reserva, um campo permite escolher as mesas pretendidas para essa reserva, selecionando-as ou escrevendo-as; uma reserva pode ocupar várias mesas. Se a reserva usar mesas juntas, o mapa desse serviço mostra-as juntas automaticamente, mesmo que a reserva seja para outro dia.
- **RF14** – Se duas reservas entrarem em conflito (mesma mesa, horas sobrepostas), o sistema bloqueia a gravação e pergunta qual das duas se quer manter. A reserva que não é escolhida é apagada.
- **RF24** – Quando um cliente com reserva está sentado a comer, o nome dele aparece sobre a mesa no mapa.

### 4.2 Clientes

- **RF6** – Cada cliente tem uma ficha com nome e contacto. A reserva em si só pede o nome (ver RF7).
- **RF9** – Guardar os dados de todos os clientes: nome, número, nº de pessoas, última mesa e duração da refeição.
- **RF41** – Só pode existir **um cliente por número de telefone**. Ao criar uma ficha com um número que já existe, o sistema não deixa gravar e mostra a ficha existente.

### 4.3 Ocupação das mesas e tempo médio

- **RF10** – Ao sentar um cliente novo numa mesa onde o anterior ainda está registado, o sistema indica que a mesa pode ser usada, mas obriga a marcar "a mesa anterior já saiu". Esse clique regista a hora de saída.
- **RF1** – Calcular o tempo médio que cada cliente fica na mesa (a partir das horas de saída do RF10), para ajustar quantos turnos cabem em cada mesa. Para clientes registados no sistema, a média é calculada **separadamente para cada número de pessoas** da reserva. Exemplo: o Sr. José com 3 pessoas (45 min) e o Sr. José com 5 pessoas (1h) contam para duas médias diferentes.
- **RF30** – Uma reserva feita com um nome que não está registado usa a **média geral das reservas**. Um cliente registado que ainda não tem média para aquele número de pessoas usa, por esta ordem: (1) a média dele com esse nº de pessoas; (2) a média geral de todos os clientes registados com esse nº de pessoas; (3) 45 minutos (RF13).
- **RF13** – Enquanto não houver histórico, usar **45 minutos** como duração por omissão de uma refeição.
- **RF25** – Clientes sem reserva: toca-se na mesa no mapa e em **Sentar sem reserva** (nome e nº de pessoas opcionais). A mesa fica **ocupada sem reserva**, não livre, e conta-se o tempo como numa reserva. Só volta a livre com "a mesa já saiu" (RF10). Até lá, as horas livres dessa mesa contam com o tempo médio. Se a mesa tiver uma reserva a seguir que não cabe, o sistema avisa antes de sentar.
- **RF26** – Há um tempo médio próprio para os clientes sem reserva, calculado à parte do dos clientes com reserva. Não é separado por número de pessoas, que continua opcional.

### 4.4 Horário

- **RF2** – Almoço das 12:15 até cerca das 14:45; jantar das 19:15 até cerca das 21:45. As 14:45 e as 21:45 são a hora da última entrada.
- **RF21** – O restaurante fecha à **quarta-feira todo o dia** e ao **domingo ao jantar**. Nesses serviços o calendário não aceita reservas.
- **RF22** – Só o **chefe** e o **admin** podem marcar no calendário outros dias de fecho (férias, feriados). Nesses dias também não se aceitam reservas. Se o dia marcado já tiver reservas, o sistema mostra um aviso (não é suposto acontecer).

### 4.5 Perfis e permissões

| ID | Perfil | Pode fazer |
| --- | --- | --- |
| **RF15** | Admin | Tudo o que o chefe faz e, além disso, as funções de administração abaixo (RF15a a RF15h) |
| **RF16** | Chefe | Só o dono do restaurante é chefe. Tudo o que o colaborador faz e, além disso, criar contactos (clientes) novos, numa aba própria para isso, e marcar dias de fecho no calendário |
| **RF17** | Colaborador (funcionário) | Tudo o que é criar e alterar reservas, e alterar a disposição da sala para ajustar as mesas de uma reserva |

Funções só do admin:

- **RF15a – Contas:** criar, desativar e apagar contas; mudar o perfil de uma conta; repor a palavra-passe.
- **RF15b – Mapa base da sala:** acrescentar, remover e mover mesas; mudar o número e os lugares de cada mesa; definir que mesas se podem juntar.
- **RF15c – Horários:** alterar as horas do almoço e do jantar e os dias de fecho fixos (hoje, quarta-feira e domingo ao jantar).
- **RF15d – Valores do sistema:** alterar a duração por omissão (45 min, RF13) e as horas de fecho automático (17:00 e 01:00, RF19).
- **RF15e – Clientes:** juntar fichas duplicadas do mesmo cliente e apagar um cliente a pedido (RGPD).
- **RF15f – Registo de atividade:** ver quem criou, alterou ou apagou cada reserva, e quando.
- **RF15g – Estatísticas:** ver tempos médios, ocupação por serviço e mesas mais usadas.
- **RF15h – Cópia de segurança:** exportar reservas e clientes para um ficheiro (por exemplo, CSV).

### 4.6 Calendário e fim de serviço

- **RF20** – Um calendário mostra os dias. Ao clicar num dia, abre-se o mapa para escolher a mesa de cada reserva, ou a lista para adicionar reservas como habitualmente.
- **RF31** – **Lista das reservas de hoje**, ordenada por hora, com o nome de cada reserva, para se poder passar para papel. Mostra também o nº de pessoas e a mesa. Não mostra o número de telefone.
- **RF18** – No fim de cada serviço, carrega-se em **Terminar serviço**: as mesas juntas voltam à disposição normal e a sala fica pronta para as reservas do serviço seguinte (por exemplo, o jantar). Qualquer perfil pode terminar o serviço.
- **RF19** – Se ninguém terminar o serviço, o sistema termina-o sozinho: o almoço às **17:00** e o jantar à **01:00**. Todas as refeições ainda abertas são fechadas e a sala volta à disposição normal. As durações fechadas desta forma ficam fora do cálculo do tempo médio (RF1).

### 4.7 Esplanada

- **RF23** – O restaurante tem também uma esplanada, com o seu próprio mapa de mesas. Funciona da mesma forma que a sala interior (reservas, mapa, lista de mesas livres, fim de serviço), com uma exceção: na esplanada as mesas podem juntar-se em qualquer direção, ponta a ponta, paralelas ou perpendiculares. **Fica para uma fase posterior:** os testes começam só com a sala interior. Quando chove, as reservas da esplanada passam para dentro (tratado à mão, sem regra no sistema).

### 4.8 Mapa da sala interior (versão de testes)

A fase de testes usa um mapa de 11 mesas, muito parecido com a sala real (esboço em `docs/mapa-sala.jpg`). A numeração das mesas fica esta por agora.

| Mesa | Posição na sala | Forma | Lugares |
| --- | --- | --- | --- |
| 1 | Coluna da esquerda, em baixo | Retangular comprida | 4 |
| 2 | Coluna da esquerda | Retangular comprida | 4 |
| 3 | Coluna da esquerda | Retangular | 4 |
| 4 | Coluna da esquerda, em cima | Retangular | 4 |
| 5 | Centro, logo abaixo da porta | Retangular | 4 |
| 6 | Centro | Retangular | 4 |
| 7 | Centro, em baixo | Retangular | 4 |
| 8 | Centro-direita, ao lado do pilar | Pequena, quadrada | 2 |
| 9 | Coluna da direita, em cima | Retangular | 6 |
| 10 | Coluna da direita | Retangular | 4 |
| 11 | Coluna da direita, em baixo | Retangular | 4 |

Total da sala: **44 lugares**.

**Mesas que se podem juntar** (ponta a ponta): 1 + 7, 2 + 6, 7 + 11 e 8 + 10. Nenhuma outra combinação é permitida. Como a 7 se junta à 1 e à 11, o único grupo de 3 mesas possível é **1 + 7 + 11** (12 lugares).

Outros elementos do mapa: a porta, a meio da parede de cima, e o pilar, entre as mesas 6 e 8. O resto do esboço fora das mesas é parede e não entra no mapa.

### 4.9 Regras das reservas

- **RF33 – Hora livre:** uma reserva pode ser marcada à hora que se quiser, sem intervalos fixos.
- **RF34 – Aviso de tempo:** se a nova reserva começar antes de a reserva anterior nessa mesa terminar, o sistema avisa. A hora de fim da anterior calcula-se com a média do cliente, se for registado (RF1), ou com a média geral das reservas, se não for (RF30).
- **RF35 – Atrasos:** aos 30 minutos de atraso, o sistema avisa; depois de alguém confirmar, a reserva é cancelada e a mesa fica livre.
- **RF36 – Lugares a mais:** se o nº de pessoas for maior do que os lugares da mesa, o sistema avisa mas deixa gravar.
- **RF37 – Editar reservas:** depois de marcada, uma reserva pode ser editada (hora, mesa, nº de pessoas, nome).
- **RF38 – Corrigir a hora de saída:** se "a mesa já saiu" for marcado tarde, pode corrigir-se à mão a hora de saída, para não estragar a média.
- **RF39 – Antecedência:** só se pode reservar até **2 meses** à frente.
- **RF40 – Chegada automática:** não é preciso marcar a chegada do cliente. O sistema assume que chegou e começa a contar o tempo **logo à hora da reserva** (margem de 0 min, configurável). Ao tocar numa mesa com reservas, pode-se marcar **"Chegou"**: o tempo passa a contar a partir desse momento (coluna `chegou_em`). A duração e as médias calculam-se a partir desse momento. Só há interação se o cliente não aparecer (RF35).

### 4.10 Acesso e avisos

- **RF42 – Ecrã de entrada:** a aplicação abre num ecrã de boas-vindas com três opções: **Chefe**, **Colaborador** e **Admin**. Há uma conta por perfil, não por pessoa. O Admin pede palavra-passe (não fica escrita em nenhum documento).
- **RF44 – Ativação do telemóvel:** cada telemóvel é ativado uma única vez pelo admin com um código. Só um telemóvel ativado mostra o ecrã de boas-vindas; sem ativação, ninguém vê reservas nem clientes.
- **RF45 – PIN do Chefe:** a opção Chefe pede um PIN curto, para que só o dono entre como chefe.
- **RF43 – Avisos:** todos os avisos (atrasos, conflitos, lugares a mais) aparecem só dentro da aplicação. Não há notificações no telemóvel.

## 5. Requisitos não funcionais

- **RNF1 – Plataforma:** PWA usável em iOS e Android, instalável pelo ecrã principal, sem lojas de apps.
- **RNF2 – Leveza:** aplicação simples e rápida de abrir no telemóvel. Se a internet falhar no restaurante, continua a mostrar as reservas do dia.
- **RNF3 – Usabilidade:** qualquer reserva em ≤ 10 cliques (ver RF3).
- **RNF4 – Aparência:** modo escuro e modo claro.
- **RNF5 – Custo:** tudo em planos gratuitos (base de dados e alojamento).
- **RNF6 – Dispositivos:** o iPhone do dono, um iPhone para testes e, mais tarde, 4 a 5 telemóveis Android. As reservas têm de estar sincronizadas entre todos. A sessão fica sempre iniciada em cada telemóvel.
- **RNF7 – Manter a base de dados ativa:** o plano gratuito do Supabase pausa o projeto após cerca de uma semana com pouca atividade (por exemplo, nas férias do restaurante). Para o evitar, uma tarefa agendada na Vercel faz uma vez por dia uma consulta simples à base de dados (ver 7.3).
- **RNF8 – Dados pessoais (RGPD):** dos clientes guarda-se só o necessário: nome, telefone e histórico de reservas, sem moradas, datas de nascimento ou notas pessoais. Um cliente pode ser apagado a pedido dele (RF15e). Só acede à aplicação quem tem conta (RF15 a RF17, RF44).

## 6. Ainda por decidir

- **Mapa da esplanada:** fica para a fase seguinte.

## 7. Base de dados

A base de dados (Supabase / Postgres) tem 14 tabelas. No centro está a tabela **reservas**: cada reserva pertence a um serviço (almoço ou jantar de um dia), pode estar ligada a um cliente registado e ocupa uma a três mesas. As mesas juntas guardam-se por serviço, por isso a sala volta ao normal no serviço seguinte sem ser preciso apagar nada.

Implementação: `supabase/migrations/0001_inicial.sql` e `0002_dados_iniciais.sql`.

```
clientes ──< reservas >── servicos ──< juncoes
               │                         │
          reserva_mesas             juncao_mesas
               │                         │
               └────────> mesas <────────┘
                            │
                     mesas_juntaveis

utilizadores: autor de reservas, clientes e alterações
configuração: horario_semanal, dias_fecho, definicoes, elementos_mapa, registo_atividade
```

### 7.1 Tabelas

Todas as tabelas têm uma chave `id` gerada automaticamente, salvo indicação em contrário. As tabelas que se editam guardam também `criado_por`, `criado_em`, `alterado_por` e `alterado_em`.

**reservas** — reservas e clientes sentados sem reserva

| Coluna | Tipo | Regra |
| --- | --- | --- |
| servico_id | → servicos | Obrigatório; dá o dia e se é almoço ou jantar |
| tipo | reserva / sem_reserva | RF25 |
| hora | time | Hora marcada, livre (RF33); sem reserva: hora a que se sentou |
| nome | text | Obrigatório nas reservas; opcional sem reserva |
| cliente_id | → clientes | Vazio quando o nome não tem ficha (RF30) |
| n_pessoas | int | Obrigatório nas reservas; opcional sem reserva |
| estado | marcada / terminada / cancelada | "A comer" não se guarda: é uma reserva marcada cujo início já passou |
| inicio | timestamptz | Hora + margem, hoje 0 min (RF40); sem reserva: hora a que se sentou |
| fim | timestamptz | "A mesa já saiu" (RF10); pode ser corrigido (RF38) |
| fecho_automatico | boolean | Verdadeiro quando fechada às 17:00 ou 01:00; fica fora das médias (RF19) |

**reserva_mesas** — as mesas de cada reserva (RF12)

| Coluna | Tipo | Regra |
| --- | --- | --- |
| reserva_id | → reservas | Chave junto com mesa_id |
| mesa_id | → mesas | No máximo 3 mesas por reserva (RF28) |
| servico_id | → servicos | Repetido para verificar conflitos de mesa no mesmo serviço (RF14) |

**clientes** — fichas de clientes registados

| Coluna | Tipo | Regra |
| --- | --- | --- |
| nome | text | Obrigatório |
| telefone | text | Obrigatório e **único** (RF41) |

**servicos** — um registo por almoço ou jantar de cada dia

| Coluna | Tipo | Regra |
| --- | --- | --- |
| data | date | Único junto com tipo; no máximo 2 meses à frente (RF39) |
| tipo | almoco / jantar | |
| terminado_em | timestamptz | Vazio enquanto o serviço está aberto (RF18) |
| terminado_por | → utilizadores | Vazio quando o sistema fechou sozinho (RF19) |

**mesas** — mesas do mapa (RF27)

| Coluna | Tipo | Regra |
| --- | --- | --- |
| numero | int | Único por zona |
| zona | interior / esplanada | Por omissão interior; esplanada fica para depois (RF23) |
| lugares | int | Maior que 0 |
| forma | retangular / quadrada | |
| pos_x, pos_y, largura, altura | numeric | Posição e tamanho no mapa |
| ativa | boolean | O admin retira uma mesa sem apagar o histórico (RF15b) |

**mesas_juntaveis** — pares de mesas que se podem juntar (RF11)

| Coluna | Tipo | Regra |
| --- | --- | --- |
| mesa_a | → mesas | Chave junto com mesa_b; mesa_a < mesa_b |
| mesa_b | → mesas | Dados iniciais: 1+7, 2+6, 7+11, 8+10 |

**juncoes** e **juncao_mesas** — mesas juntas num serviço (RF11, RF12, RF28)

| Coluna | Tipo | Regra |
| --- | --- | --- |
| juncoes.servico_id | → servicos | Cada junção vale só para um serviço; no serviço seguinte a sala volta ao normal sem apagar nada (RF18) |
| juncao_mesas.juncao_id | → juncoes | |
| juncao_mesas.mesa_id | → mesas | No máximo 3 por junção; só pares de mesas_juntaveis |
| juncao_mesas.servico_id | → servicos | Único junto com mesa_id: uma mesa só está numa junção por serviço |

**utilizadores** — contas (RF15 a RF17, RF42)

| Coluna | Tipo | Regra |
| --- | --- | --- |
| id | uuid | Igual ao id da conta no Supabase Auth; há uma conta por perfil, não por pessoa (RF42) |
| nome | text | Obrigatório |
| perfil | admin / chefe / colaborador | Obrigatório |
| ativo | boolean | Uma conta desativada não entra (RF15a) |

**horario_semanal** — horas e dias de abertura (RF2, RF21, RF15c)

| Coluna | Tipo | Regra |
| --- | --- | --- |
| dia_semana | int (1–7) | Chave junto com tipo; 1 = segunda |
| tipo | almoco / jantar | |
| aberto | boolean | Falso à quarta (os dois) e ao domingo ao jantar |
| abre | time | 12:15 / 19:15 |
| ultima_entrada | time | 14:45 / 21:45 |
| fecho_automatico | time | 17:00 / 01:00 |

**dias_fecho** — férias e feriados (RF22)

| Coluna | Tipo | Regra |
| --- | --- | --- |
| data | date | Chave junto com servico |
| servico | dia / almoco / jantar | |
| motivo | text | Opcional |

**definicoes** — valores do sistema (RF15d)

| Chave | Valor inicial |
| --- | --- |
| duracao_omissao_min | 45 (RF13) |
| margem_chegada_min | 0 (RF40; era 6 até à migração 0005) |
| atraso_cancelamento_min | 30 (RF35) |
| antecedencia_max_meses | 2 (RF39) |
| max_mesas_juntas | 3 (RF28) |
| sala_largura, sala_altura | 113, 95 (unidades do mapa) |

**elementos_mapa** — porta e pilar: tipo, zona, posição e tamanho, como as mesas.

**registo_atividade** — quem fez o quê (RF15f): utilizador, ação (insert, update, delete), tabela, registo, valores antes e depois, data e hora. Preenchido automaticamente pela base de dados.

### 7.2 Médias

As médias não têm tabela própria: calculam-se sempre a partir de `fim − inicio` das reservas **terminadas**, sem as canceladas e sem as de `fecho_automatico`. São vistas na base de dados:

| Vista | Agrupa por | Serve para |
| --- | --- | --- |
| media_cliente | cliente e nº de pessoas | Cliente registado (RF1) |
| media_registados | nº de pessoas | Cliente registado sem média própria para esse nº (RF30) |
| media_reservas | — | Reserva com nome sem ficha (RF30) |
| media_sem_reserva | — | Clientes sem reserva (RF26) |

A função `duracao_prevista(tipo, cliente_id, n_pessoas)` devolve a duração a usar numa reserva:

1. Cliente registado: `media_cliente` → `media_registados` → 45 min.
2. Nome sem ficha: `media_reservas` → 45 min.
3. Sem reserva: `media_sem_reserva` → 45 min.

### 7.3 Regras automáticas

- **Verificar ao gravar uma reserva:** `conflitos_mesa(mesa, servico, inicio, fim)` devolve as reservas que ocupam a mesa nesse intervalo (`inicio` + `duracao_prevista`). Mesma mesa e horas sobrepostas → bloqueia e pergunta qual manter (RF14); a anterior acaba depois da nova começar → aviso (RF34); mais pessoas do que lugares → aviso (RF36); dia fechado ou a mais de 2 meses → a base de dados recusa (RF21, RF22, RF39).
- **Atrasos:** reserva marcada com 30 minutos de atraso → a aplicação avisa; ao confirmar, `estado` passa a cancelada (RF35).
- **Fecho automático:** uma tarefa agendada no Supabase (pg_cron) corre de 15 em 15 minutos e fecha os serviços que passaram das 17:00 (almoço) ou da 01:00 (jantar), hora de Lisboa. Põe `fim` nas refeições abertas e marca `fecho_automatico` (RF19).
- **Registo de atividade:** triggers nas tabelas escrevem em `registo_atividade` cada criação, alteração e apagamento (RF15f).
- **Manter a base de dados ativa (RNF7):** consulta diária feita por um Vercel Cron:

```sql
select count(*)
from reservas r
join servicos s on s.id = r.servico_id
where s.data = current_date + 1;
```

### 7.4 Permissões por perfil

As regras de acesso do Supabase (Row Level Security) aplicam os perfis na própria base de dados, não só na aplicação. Todos os perfis podem **ler** tudo, exceto o registo de atividade.

| Tabelas | Colaborador | Chefe | Admin |
| --- | --- | --- | --- |
| reservas, reserva_mesas, juncoes, juncao_mesas | Criar, alterar e apagar (RF14) | Criar, alterar e apagar (RF14) | Criar, alterar e apagar |
| servicos | Criar e terminar | Criar e terminar | Tudo |
| clientes | Só ler | Criar e alterar | Tudo, incluindo apagar e juntar duplicados |
| dias_fecho | Só ler | Criar e apagar | Tudo |
| mesas, mesas_juntaveis, elementos_mapa, horario_semanal, definicoes | Só ler | Só ler | Tudo |
| utilizadores | Só a própria conta | Só a própria conta | Tudo |
| registo_atividade | — | — | Só ler |

## 8. Arranque do desenvolvimento

### 8.1 Estado das contas

| Ferramenta | Estado |
| --- | --- |
| Supabase | Conta, organização e projeto criados, ligados ao GitHub; projeto alojado no Reino Unido (abrangido pela decisão de adequação da UE) |
| GitHub | Repositório `Simao2463/restaurantspedro`, ligado ao Supabase |
| Vercel | Projeto `restaurantspedro` criado e ligado; variáveis `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` configuradas |

### 8.2 Dados de teste

Para os testes usam-se clientes inventados (em `0002_dados_iniciais.sql`); os clientes reais do caderno entram mais tarde.

### 8.3 Plano por fases

1. **Fase 1 – substituir o caderno:** ecrã de entrada e perfis, mapa, criar e editar reservas, lista de hoje.
2. **Fase 2 – sala ao vivo:** chegada automática, saída das mesas, médias e avisos, juntar mesas, fecho automático.
3. **Fase 3 – gestão:** clientes registados, funções de admin, registo de atividade, estatísticas.
4. **Depois:** esplanada.

## 9. Novos requisitos

_(a acrescentar)_
