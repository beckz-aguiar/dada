# Design

## Context

Motivação em `proposal.md`. O que condiciona a solução:

- O programa funciona sem internet e sem conta. Não há como corrigir texto livre com confiança nessas condições.
- Já existem 10 trilhas com 46 lições, 30 desafios de SQL, 15 de gráficos e 15 de Python, todos com correção própria.
- As lições de BI, Power BI e engenharia são poucas e não têm níveis. dbt não aparece em nenhuma lição, e é central em Engenharia de Analytics.
- Os desafios são públicos dentro do app: a pessoa pode já ter resolvido um deles nos treinos.
- O formato atual dos dados é o 5.

## Goals / Non-Goals

**Goals:**
- Cargo novo só com YAML, sem mudar componente.
- Montagem do preparo e da simulação como regra pura, repetível em teste.
- Reaproveitar ambientes e correção dos treinos.

**Non-Goals:**
- Medir se a pessoa seria contratada.
- Avaliar automaticamente a qualidade de um texto.

## Decisions

### Autoavaliação com roteiro, sem nota automática
Cada pergunta aberta traz de três a cinco pontos observáveis, como "disse o que faria se a carga falhasse". A pessoa marca o que contemplou. Contar palavras-chave foi descartado: premia quem cita termos e reprova quem explica bem de outro jeito. IA ficou fora por exigir internet ou um modelo pesado; se vier, será opcional, como já prevê o roadmap.

### Conteúdo em três partes
| Arquivo | Conteúdo |
|---|---|
| `src/content/entrevista/assuntos.yaml` | assuntos, termos reconhecidos, dependências, lições e treinos ligados, resumo quando não há lição |
| `src/content/entrevista/cargos.yaml` | cargos e peso de cada assunto por senioridade |
| `src/content/entrevista/perguntas/*.yaml` | perguntas e casos, com assunto, cargos, senioridades, pontos, exemplo, deslizes e continuação |

Perguntas de comportamento servem a todos os cargos. O exemplo de resposta usa empresas e números fictícios.

### Tamanho do conteúdo
Uma simulação completa tem três perguntas de conversa, quatro de conceito, um desafio prático e um caso: cerca de 45 minutos. Três simulações sem repetir pedem, por combinação de cargo e senioridade, ao menos 9 perguntas de conversa, 12 de conceito e 3 casos. Como parte serve a mais de uma combinação, a estimativa é de 90 a 110 perguntas e 10 a 12 casos. O teste verifica o mínimo por combinação, e não o total.

### Assuntos iniciais
| Cargo | Principais assuntos |
|---|---|
| Analista de BI | SQL, indicadores, visualização, Power BI, modelagem dimensional, qualidade, comunicação com o negócio |
| Engenharia de Analytics | SQL avançado, modelagem dimensional, dbt, testes e documentação, Git e revisão, orquestração, custo e desempenho |

A senioridade muda o peso e o tipo de pergunta. Os pesos são uma referência editorial, não uma pesquisa de mercado. A lista completa, as fontes e os limites estão em `assuntos.md`.

### dbt sem trilha
O assunto entra com resumo próprio e perguntas explicadas. O resumo diz que não substitui a prática. Quando a trilha de dbt existir, basta ligar as lições ao assunto. Esperar por ela atrasaria a parte que mais importa para a vaga de Engenharia de Analytics.

### Reconhecimento da descrição por dicionário
Uma função pura procura os termos de cada assunto, sem diferenciar maiúsculas e acentos, respeitando limites de palavra. Devolve assunto e trecho. O texto não vai para o armazenamento.

### Montagem do preparo
A prioridade é o peso na vaga vezes a distância até "Uso com segurança". Não informado vale como "Conheço a ideia". Uma ordenação pelas dependências põe a base antes. A lista é calculada a cada abertura; só avaliações, etapas puladas e resumos lidos são guardados. Assim, ela acompanha o progresso e o conteúdo novo.

### Montagem da simulação
Recebe vaga, histórico, hora e sorteio por parâmetro. O resultado é gravado ao começar, para que a pessoa possa continuar depois mesmo que o app mude. Uma pergunta removida em versão futura é pulada com aviso.

### Prática com os desafios existentes
Usa os desafios atuais de SQL, Python e gráficos, preferindo os não resolvidos, com uma pergunta de explicação acrescentada. O resultado fica na simulação e não marca o treino, para não consumir o XP nem revelar a solução na lista. Criar uma coleção só para entrevistas foi descartado nesta entrega.

### Lugar no app
Fica em Treinos. Uma aba nova aumentaria a barra, que já está no limite em 940 px. Com uma vaga ativa, Hoje mostra um atalho pequeno, sem trocar a sugestão principal.

### Formato 6
Acrescenta `jobs` (vagas e avaliações, depois etapas puladas e simulações) e `stories`. Guarda até 20 simulações por vaga; antes de descartar a mais antiga, a tela pede confirmação.

### Exceção ao princípio de explicar antes
Como na triagem, a entrevista pergunta antes de explicar, porque esse é o exercício. A explicação vem sempre depois, e nada é perdido por errar. `docs/PRINCIPIOS.md` registra a exceção.

## Risks / Trade-offs

- [A pessoa se avalia com rigor demais ou de menos] → pontos observáveis, resposta ao lado do roteiro e separação entre corrigido e autoavaliado.
- [Confiança falsa] → sem nota geral nem chance de aprovação; assunto com pouca amostra é identificado.
- [Conteúdo grande atrasa a entrega] → partes independentes: BI pode ficar pronto e ser avaliado antes de Engenharia de Analytics.
- [Pergunta desatualizada ou errada] → revisão contra a documentação oficial de cada ferramenta, com a data registrada no arquivo.
- [Texto pessoal em uma cópia compartilhada] → aviso e opção de deixar de fora ao exportar.
- [Ansiedade] → tempo opcional, linguagem neutra e nenhum contador alarmante.

## Migration Plan

1. Converter do formato 5 para o 6 com listas vazias, guardando `dada.v5.json`.
2. Para voltar à 0.5, usar a cópia, com o procedimento já descrito no guia do usuário.
