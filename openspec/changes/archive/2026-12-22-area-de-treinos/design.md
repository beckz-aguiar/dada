# Design

## Context

Motivação em `proposal.md`. O que condiciona a solução:

- A interface roda isolada, sem Node.js e sem rede, aberta como arquivo local. Nesse modo, a página não consegue buscar arquivos avulsos.
- `trilha/sql` e `trilha/bi` já são origens de tempo com os nomes `sql` e `bi`.
- A barra tem sete abas, quase sem folga em 940 px.
- O exercício já tem sete formatos, corrigidos por `isCorrect`, e a sessão já devolve o erro ao fim da fila.

Protótipo feito fora do projeto, no Electron 45, com isolamento, sandbox e rede bloqueada:

| Verificação | Resultado |
|---|---|
| Abrir a base com 20 mil linhas | 0,18 s |
| Agrupar com função de janela | 17 ms |
| `FULL JOIN` e datas | funcionam (SQLite 3.54) |
| Consulta recursiva sem fim | interrompida, e a base reabre |
| Motor e editor juntos | 1,4 MB antes de comprimir |

## Goals / Non-Goals

**Goals:**
- Um só motor para SQL e gráficos.
- Conteúdo novo em YAML e CSV, sem mudar componente.
- Bases prontas para o ambiente de Python da 0.4.

**Non-Goals:**
- Editor de código para outras linguagens nesta versão.
- Biblioteca de gráficos geral ou formato compatível com Power BI.

## Decisions

### SQLite no navegador, em processo separado
`sql.js` roda em um Web Worker embutido no código, com o motor também embutido, porque a página local não pode buscá-lo. Cancelar encerra o worker e recria a base. Alternativas descartadas: DuckDB, muito maior e desnecessário para bases pequenas; módulo nativo no processo principal, que exigiria abrir a ponte de segurança para SQL livre.

### Treinos no lugar de Exercícios
A rota interna `revisar` continua. Uma oitava aba não cabe, e revisão também é treino. O número de pendências fica na aba, e a tela abre na revisão.

### Variações como conteúdo
Cada trilha ganha um arquivo em `src/content/variacoes/`, com no mínimo três variações por lição, para que o texto possa ser lido e revisado sem percorrer a trilha inteira. Há dois modelos:
- **Com sorteio**: `vars` define faixas ou listas; `calc` define contas; textos usam `{nome}` com casas decimais opcionais.
- **Escrita**: um exercício comum, ligado ao mesmo conceito.

As contas passam por um leitor próprio e pequeno, com operações, comparações e funções como média e mediana. Nunca são executadas como código. O sorteio usa semente recebida por parâmetro, então é repetível em teste. Sorteio em que a certa coincide com uma errada é descartado e refeito. O teste de conteúdo monta 200 versões de cada variação e falha se alguma for ambígua.

Alternativa descartada: gerar variações por código em cada tema, contra o princípio de que conteúdo é dado.

### Foco nas dificuldades
Para cada lição concluída, um peso combina erros recentes nas variações e exercícios com memória fraca na revisão. A sessão tem dez exercícios, com ao menos um por lição concluída, e o restante segue o peso. O resultado por lição é guardado como dois números com peso maior para o recente, sem histórico de respostas.

### Bases em CSV, criadas por script
`scripts/bases.mjs` gera os CSV com semente fixa, e eles são versionados. `src/content/bases/<id>.yaml` traz contexto, dicionário, chaves, problemas e assuntos para gráficos. Meta de até 10 mil linhas e 1 MB por base. Um teste confere tipos, chaves, quantidade de problemas declarados e a ausência de e-mails, telefones e documentos em formato válido.

### Correção por resultado
A consulta da pessoa e a solução rodam em cópias novas da base, para que alterações anteriores não atrapalhem. A comparação é uma função pura: mesma quantidade de colunas, mesmas linhas, com repetição, números com tolerância e nomes de coluna ignorados. A ordem só conta quando o desafio declara `ordered`. O teste executa todas as soluções e exige resultado não vazio.

### Gráficos sobre consultas geradas
Cada assunto é uma visão da base com campos classificados em dimensão, data ou número. A escolha da pessoa vira SQL por função pura, com nomes vindos apenas do dicionário e valores passados como parâmetro. O desenho usa SVG próprio, com as cores e regras já validadas no projeto. Categorias além de doze são reunidas em "Outros" quando a medida permite somar; nas demais, a tela mostra as doze maiores e avisa.

### XP e atividade
| Treino | XP |
|---|---|
| Sessão de variações | 1 por exercício, até 10, com no máximo 30 por dia |
| Desafio resolvido pela primeira vez | 10, 15 ou 20, conforme o nível |
| Desafio repetido ou com solução vista antes | 0 |
| Consulta ou gráfico livre | 0 |

O limite diário evita que repetir vire a forma mais fácil de subir de nível. Concluir sessão ou desafio conta como dia ativo, mesmo sem XP. Consulta livre soma tempo, mas não dia ativo, seguindo o critério atual de atividade concluída.

### Dados
Esquema 3, com campos novos:

| Campo | Conteúdo |
|---|---|
| `practice` | desempenho por lição nas variações |
| `practiceXp` | dia e XP de variações já recebido nele |
| `solved` | desafios resolvidos, com data e se a solução foi vista antes |
| `queries` | últimas 50 consultas e as salvas, por base |
| `boards` | painéis e gráficos |

As origens de tempo são `treino-sql` e `treino-graficos`, para não se misturarem às trilhas. O tempo das variações vai para a trilha. A migração é aditiva, e a cópia automática cria `dada.v2.json`.

## Risks / Trade-offs

- [Conteúdo é grande: 93 variações, três bases e 45 desafios] → testes automáticos cobrem forma e contas, mas a qualidade didática precisa de leitura humana. A entrega é por partes, com uma trilha completa primeiro para validar o modelo.
- [Resultado certo por acaso ou escrito à mão] → aceito: o treino é para a própria pessoa, e a solução comentada mostra o caminho.
- [Diferenças entre SQLite e bancos do trabalho] → aviso no ambiente e mensagens para os casos comuns.
- [Consulta que esgota a memória] → limite de tempo e de linhas trazidas, com o worker isolado da janela.
- [Base de hospital tratar de saúde] → dados sintéticos, sem nome de paciente nem diagnóstico sensível.
- [Tela de treinos com muitas opções] → revisão primeiro, depois "Continuar treinando", depois ambientes.
- [Abrir dados novos na 0.2] → o arquivo é isolado, sem ser apagado, e o guia explica a volta.

## Migration Plan

1. Publicar a 0.3.0. A conversão acontece na primeira abertura.
2. Para voltar: fechar o Dada, guardar o `dada.json` atual e renomear `dada.v2.json` para `dada.json`.
