# Design

## Context

Motivação em `proposal.md`. O que existe hoje e condiciona a solução:

- `activity` guarda só XP por dia. `lessons[id].at` guarda a **última** conclusão, não a primeira.
- O esquema aceita apenas `version: 1`, e um arquivo fora do esquema é tratado como defeituoso e isolado.
- `finish()` é o único ponto que registra sessões concluídas. Sair no meio não registra nada.
- A barra tem seis abas. Medição no app com a sétima, sequência de 365 e 159 revisões pendentes: sobra em 1000–1100 px, mas **falta espaço em 940 px, em 1101 px e em 1180 px**.

## Goals / Non-Goals

**Goals:**
- Contar tempo de forma honesta, com relógio injetado e regra testável sem tela.
- Converter dados da 0.1 sem risco de perda.
- Calcular a evolução a partir de poucos dados salvos.

**Non-Goals:**
- Guardar histórico de cada resposta ou de cada sessão.
- Criar biblioteca própria de gráficos.

## Decisions

### Tempo agregado por dia e origem
`study: { [dia]: { [origem]: segundos } }`, em que a origem é o id da trilha ou `revisao`, `cartoes`, `mapas`. Basta para todas as visões pedidas e cresce pouco. Alternativa descartada: registrar cada sessão com início e fim, que guarda mais do que a tela usa. Revisões misturam trilhas e ficam em `revisao`, sem rateio inventado.

### Contagem por batidas, com regra no domínio
Uma função pura recebe a batida anterior, a atual, a última interação e o foco, e devolve os segundos por dia. A tela de estudo só fornece os sinais: ponteiro, teclado, rolagem e foco.
- Batida a cada 5 s. Intervalo muito maior que isso indica suspensão e é descartado.
- Limite de três minutos sem interação: cobre a leitura de um passo longo sem contar uma ausência.
- O total acumulado vai ao estado a cada 30 s e ao sair da tela, para não gravar em disco a cada batida. O fechamento da janela descarrega o que falta antes da gravação final que já existe.

### Primeira conclusão salva, conceitos derivados
`lessons[id].firstAt` é gravado uma única vez. Os conceitos vêm do conteúdo, a partir das lições concluídas, sem lista duplicada nos dados. "Aprendido" significa que a lição foi concluída, e a tela explica isso.

### Dia ativo igual ao da sequência
Usa a existência da chave do dia em `activity`, inclusive com 0 XP, como já faz a sequência. Assim calendário e sequência nunca se contradizem. Alternativa descartada: contar qualquer tempo aberto como dia ativo.

### Esquema 2 e migração
Campos novos: `study`, `studySince`, `lessons[].firstAt`, `favorites`, `goal`, `tourDone`.

| Campo | Valor ao migrar da versão 1 |
|---|---|
| `study` | vazio |
| `studySince` | dia da migração |
| `firstAt` | igual a `at`: exato para lição feita uma vez, aproximado para lição refeita |
| `favorites` | vazio |
| `goal` | nulo |
| `tourDone` | verdadeiro se houver qualquer progresso, cartão ou mapa |

`parseData` valida a versão 1 com o esquema antigo, converte e valida de novo. O mesmo caminho serve para restaurar cópias. Antes da primeira gravação, `electron/storage.cjs` copia o arquivo para `dada.v1.json` e não sobrescreve uma cópia existente. Se a cópia falhar, a gravação fica suspensa e o aviso de erro já existente aparece. Alternativa descartada: confiar em `dada.anterior.json`, que é substituído na segunda gravação.

### Objetivos como conteúdo
`src/content/objetivos.yaml` traz título, descrição e trilhas em ordem: Análise e BI, Engenharia de dados, Ciência de dados e ML, Explorar. Um teste garante que toda trilha citada existe. Assim, trilhas novas entram nas sugestões sem mudar componente.

### Tour próprio, sem biblioteca
Usa o `<dialog>` nativo, que já prende o foco e trata Esc, com destaque na aba correspondente. Sete passos: boas-vindas e objetivo; trilhas; exercícios; cartões; mapas e biblioteca; evolução; por onde começar.

### Sétima aba
"Evolução" entra depois de "Minhas trilhas". O modo compacto passa a valer até 1240 px, em vez de 1100, e um segundo ajuste de espaço e letra cobre a faixa abaixo de 1000 px. A largura mínima da janela continua 940 px. Alternativas descartadas: colocar Evolução dentro do Perfil, que a esconderia, e menu "Mais", que esconde seções.

### Gráficos
Barras simples para o tempo e calendário em uma só cor, com intensidade por faixa de tempo. Dia ativo tem também um símbolo, porque cor não pode ser o único sinal, e dias anteriores ao registro aparecem ativos sem intensidade. Todos os valores estão disponíveis em texto. As cores saem da paleta atual, validadas nos dois temas.

## Risks / Trade-offs

- [Abrir dados novos na versão 0.1, por exemplo com um portátil antigo] → a 0.1 não reconhece o formato e isola o arquivo, sem apagá-lo. O guia explica que `dada.v1.json` permite voltar e que o estudo feito depois não aparece na 0.1.
- [Leitura longa sem mexer no mouse conta a menos] → limite de três minutos, explicado na tela.
- [Queda do programa perde tempo] → no máximo cerca de 30 s.
- [Mudança no conteúdo altera conceitos de períodos antigos] → aceito, porque evita duplicar conteúdo nos dados.
- [Relógio do sistema ajustado] → intervalos negativos ou grandes são descartados.

## Migration Plan

1. Publicar a 0.2.0. A conversão acontece na primeira abertura.
2. Para voltar: fechar o Dada, guardar o `dada.json` atual e renomear `dada.v1.json` para `dada.json`.
