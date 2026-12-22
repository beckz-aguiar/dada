# Proposal

## Why

Quem tem uma entrevista marcada precisa saber o que estudar para aquela vaga e precisa treinar a situação: explicar em voz alta, resolver sob tempo e lidar com perguntas de aprofundamento. O Dada ensina os assuntos, mas não os organiza por vaga nem simula a conversa.

## What Changes

- **Entrevistas**, um item novo dentro da aba Treinos.
- **Formulário da vaga**: cargo, senioridade, ferramentas e requisitos, data opcional e quanto a pessoa já sabe de cada assunto. A descrição da vaga pode ser colada, e o Dada sugere os requisitos que reconhecer nela.
- **Trilha de preparo**: ordem de estudo montada para a vaga, com o motivo de cada etapa, usando lições e treinos que já existem. O que a vaga pede e o Dada ainda não ensina aparece identificado.
- **Simulação de entrevista** em quatro rodadas: conversa, conceitos, prática (SQL, Python ou gráfico) e caso de negócio. As perguntas mudam conforme cargo, senioridade e requisitos.
- **Dois ritmos**: "Com orientação", com retorno a cada pergunta, e "Como na entrevista", com tempo e retorno só no final.
- **Respostas abertas**, faladas ou escritas, seguidas de um roteiro do que uma boa resposta traz, um exemplo e os deslizes comuns. Quem avalia é a própria pessoa, com esse roteiro.
- **Relatório** com o que está firme, o que reforçar e para onde ir, sem nota de aprovação.
- **Minhas histórias**: experiências que a pessoa escreve uma vez e consulta ao treinar perguntas de comportamento.
- **Novo formato dos dados salvos**, com conversão automática e cópia do original.

Conteúdo da primeira entrega: **Analista de BI** e **Engenharia de Analytics**, em Júnior, Pleno e Sênior. Outros cargos entram depois só com conteúdo.

Fora do escopo:
- Correção de respostas abertas por IA e entrevistador que conversa livremente.
- Gravar áudio ou vídeo e transcrever fala.
- Buscar vagas, ler links de vagas ou se candidatar por elas.
- Currículo, carta de apresentação e negociação de salário.
- Perguntas atribuídas a empresas reais.
- Entrevista em inglês.
- Trilha completa de dbt, prevista em novas trilhas.
- Encaixar o preparo no plano da semana, que ainda não existe.

## Capabilities

### New Capabilities
- `preparo-para-entrevista`: vaga informada pela pessoa, trilha de preparo e histórias pessoais.
- `simulacao-de-entrevista`: rodadas, perguntas, tempo, autoavaliação e relatório.

### Modified Capabilities
- `evolucao`: o tempo em entrevistas passa a ser registrado, e a simulação concluída conta como dia ativo.
- `gamificacao`: a simulação concluída dá XP uma vez por dia.
- `dados-locais`: os dados da vaga ficam só no computador, e a conversão cobre a versão 0.5.

## Impact

- **Dados**: `src/store/schema.ts` passa à versão 6. A 0.5 não abrirá dados convertidos.
- **Regras**: módulo novo em `src/domain`, que reaproveita a correção de exercícios e de desafios.
- **Conteúdo**: cargos, assuntos, perguntas e casos em YAML, validados por teste. É a maior parte do trabalho.
- **Telas**: Treinos ganha a entrada; formulário, preparo, simulação e relatório são novos. A barra superior continua com as mesmas abas.
- **Documentação**: guias do usuário e de conteúdo, princípios, arquitetura, roadmap e changelog.
- **Roadmap**: versão 0.6, com o plano da semana na 0.7 e os itens seguintes uma posição depois.
- **Ordem das mudanças**: a mudança `treinos-de-git-e-python` foi arquivada antes desta, porque as duas alteram `evolucao` e `dados-locais`.
- Nenhuma dependência nova, nenhum acesso à rede e nenhum id publicado alterado.
