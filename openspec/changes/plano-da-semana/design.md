# Design

## Context

Motivação em `proposal.md`. O que condiciona a solução:

- O catálogo tem 31 lições curtas: 2 ou 3 passos, cerca de 130 a 210 palavras e 5 ou 6 exercícios. Pela estimativa abaixo, uma lição leva perto de 5 minutos, e o catálogo inteiro, perto de 3 horas.
- Dentro da trilha, uma lição libera a próxima. Entre trilhas não existe relação alguma no conteúdo.
- `memory[exercício].dueAt` já diz o que estará vencido em cada dia.
- O tempo é registrado por trilha e dia, não por lição, e inclui repetições e lições abandonadas.
- A barra com sete abas cabe em 940 px quase sem folga.

## Goals / Non-Goals

**Goals:**
- Sugestão previsível: mesmos dados e mesma data geram sempre a mesma semana.
- Regra inteira em função pura, com a data recebida por parâmetro.
- Nada que a pessoa ajustou muda sem ela pedir.

**Non-Goals:**
- Otimização matemática da agenda. Regras simples, que caibam em uma frase de motivo.
- Prometer ganho de aprendizagem. Intercalar e espaçar orientam as regras, mas o Dada não mede esse efeito.

## Decisions

### Lugar na interface
O plano fica em "Minhas trilhas", com a troca "Trilhas" e "Plano da semana", e o resumo do dia fica em Hoje. Uma oitava aba não cabe na largura mínima. Alternativa descartada: colocar em Evolução, que trata do passado.

### Limite de duas lições novas por dia
Com lições de 5 minutos, 30 minutos por dia consumiriam seis lições e três trilhas acabariam em dois dias. O limite distribui o conteúdo e deixa espaço para revisar. O tempo oferecido é 10, 20, 30 ou 45 minutos, com 20 como padrão. Fora da sugestão, a pessoa acrescenta quantas quiser.

### Ordem das regras
Para cada semana:
1. Manter itens concluídos e ajustados pela pessoa.
2. Escolher até três trilhas, nesta prioridade: em andamento; base de outra escolhida; favoritas; ordem do objetivo; ordem do catálogo.
3. Em cada dia, reservar revisão se houver exercício vencendo até lá. Sessão de até 15 exercícios, 30 segundos por exercício. Sem lição nova pendente, a revisão pode ocupar o dia todo.
4. Preencher com lições: trilha reservada para o dia; senão, a trilha diferente da do dia anterior com maior prioridade e menos lições na semana. No empate, prefere a que combina com a anterior.
5. Trilha sem lições pendentes e com desafio não feito recebe o desafio.

Base escolhida e não concluída sai na frente com a primeira lição, mas não trava a outra trilha até acabar. Isso preserva a intercalação e o princípio de que qualquer trilha pode ser começada. Os exercícios que nascerão das lições da própria semana não são previstos; entram quando a pessoa refaz a sugestão ou na semana seguinte.

### Relações como conteúdo
`src/content/relacoes.yaml`:
- `base`: trilha, trilhas que ajudam antes e motivo.
- `combina`: par de trilhas e motivo, como BI com Power BI.

Um teste garante que os ids existem, que não há ciclo em `base` e que todo par tem motivo. Alternativa descartada: usar a ordem do catálogo, que não explica o motivo.

### Duração
Estimativa por lição: palavras a 150 por minuto, mais 30 segundos por passo e 30 segundos por exercício. O ritmo pessoal é o tempo registrado nas trilhas dividido pelo tempo estimado das lições feitas desde o início do registro, contando repetições, limitado entre 0,5 e 2. O limite existe porque o tempo registrado inclui estudo que não terminou em conclusão.

### Dados
Esquema 3, com `plan`, nulo quando a pessoa não usa:

| Campo | Conteúdo |
|---|---|
| `active` | se novas semanas são preparadas |
| `trails`, `weekdays`, `minutes` | preferências |
| `reserved` | dia da semana e trilha |
| `weeks` | itens por semana, com a segunda-feira como chave |

Cada item tem id, dia, tipo (lição, revisão, desafio ou cartões), referência, motivo, duração, `manual`, `doneAt` e `dismissed`. Cartões entram só quando a pessoa acrescenta. `finish()` grava `doneAt`, porque hoje não há registro de quando uma revisão foi feita. Semanas anteriores ficam guardadas, pois são pequenas.

A migração da versão 2 acrescenta `plan: null`, e a da versão 1 passa pela 2. A cópia automática já nomeia o arquivo pela versão, então vira `dada.v2.json`. Alternativa descartada: campo opcional sem mudar a versão, porque a 0.2 apagaria o plano ao gravar.

### Mover itens
Arrastar usa o recurso nativo do navegador, sem biblioteca. O caminho completo é o menu do item, com "Mover para", "Trocar" e "Remover", que funciona com teclado e leitor de tela. Arrastar é um atalho dele.

## Risks / Trade-offs

- [Catálogo pequeno: no limite de duas lições por dia, cinco dias consomem um terço dele] → aviso de fim do conteúdo, revisões e sugestão de outras trilhas. A melhora real vem com as trilhas da 0.4.
- [Relações entre trilhas são opinião de quem escreve] → motivo visível, nenhuma restrição e revisão pela pessoa responsável antes de publicar.
- [Previsão de revisões muda conforme a pessoa estuda] → os itens não mudam sozinhos; "Refazer sugestão" atualiza.
- [Estimativa errada no começo] → texto "cerca de" e ajuste depois de três lições.
- [Lição publicada retirada do conteúdo] → item ignorado, como já ocorre na agenda de revisão.
- [Abrir dados novos na 0.2] → o arquivo é isolado, sem ser apagado, e o guia explica a volta com `dada.v2.json`.

## Migration Plan

1. Publicar a 0.3.0. A conversão acontece na primeira abertura, e o plano começa desligado.
2. Para voltar: fechar o Dada, guardar o `dada.json` atual e renomear `dada.v2.json` para `dada.json`.
