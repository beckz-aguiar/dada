# Guia do usuário

## Abrir o Dada

**Instalador.** Execute `Dada-Instalador-0.2.0.exe`, escolha a pasta e pronto. Não precisa de administrador.

**Portátil.** Copie `Dada-Portatil-0.2.0.exe` para uma pasta sua ou um pen drive e abra. Ele cria `DadaDados` ao lado. Para mudar de computador, leve os dois juntos. A abertura demora um pouco mais, porque o programa se descompacta a cada vez.

**Aviso azul do Windows.** O programa ainda não tem assinatura digital, então o SmartScreen pode dizer que protegeu o computador. Se você recebeu o arquivo de quem confia, clique em "Mais informações" e em "Executar assim mesmo".

**Primeiro uso.** Um tour de sete passos apresenta as ferramentas e pergunta seu objetivo, que só orienta a sugestão em Hoje. Dá para pular a qualquer momento, com o botão ou com Esc. Para ver de novo ou mudar o objetivo, vá ao Perfil.

## Estudar

![Trilha](img/trilha.png)

1. Em **Minhas trilhas**, escolha um tema. Pode ser qualquer um.
2. A lição começa explicando. **Mexa nos visuais**: clique nas etapas, arraste os controles, troque as opções.
3. Já conhece? Use "Ir para os exercícios".
4. Errou? O exercício volta no fim da lição, até você acertar.
5. Terminou todas as lições? O **desafio** mistura a trilha inteira.

Para se organizar, marque com a **estrela** as trilhas que interessam e use os filtros: Todas, Em andamento, Favoritas e Concluídas. Uma trilha conta como concluída quando todas as lições estão prontas, mesmo sem o desafio.

Quer escolher a ordem? No perfil, o círculo à direita na barra, ative "Liberar todas as lições".

## Treinar

A aba **Treinos** reúne a revisão do dia, as variações das trilhas e as bases de dados fictícias.

### Revisar

O que você praticou volta perto da hora em que seria esquecido. Errou, volta logo. Acertou várias vezes, demora mais. O número ao lado de **Treinos** diz quantos exercícios estão no ponto. Alguns minutos por dia rendem mais que uma hora no domingo.

### Continuar treinando

Concluiu ao menos uma lição? Use **Continuar treinando**, na trilha ou na aba Treinos. São 10 exercícios por sessão, com números ou situações que mudam, só das lições que você já terminou. Os assuntos em que você mais erra aparecem mais.

Pode repetir quantas vezes quiser: não gasta energia, e errar aqui não muda a agenda de revisão.

### Bases de treino

São três conjuntos de dados inventados, iguais para todo mundo:

| Base | Assunto |
|---|---|
| **Loja** | Vendas de uma rede de casa e café em 2024 e 2025 |
| **Streaming** | Assinaturas, sessões e notas de um serviço de vídeo |
| **Hospital** | Um ano de pronto atendimento, com espera e exames |

Abra uma base para ver o contexto e o dicionário: o que é cada linha, o que significa cada coluna, como as tabelas se ligam e alguns exemplos.

Os dados têm **problemas propositais**, como os do trabalho: repetição, valor ausente, formato inconsistente. Tente achá-los primeiro. A lista completa aparece em "Ver a lista de problemas", depois de uma confirmação, porque revela as respostas.

## Acompanhar sua evolução

![Evolução](img/evolucao.png)

Em **Evolução**, escolha dia, semana ou mês e use as setas para voltar no tempo. Clique num dia do calendário para ver só aquele dia.

| | |
|---|---|
| **Tempo de estudo** | Conta em lições, explicações, desafios, variações, revisões, cartões e mapas. Pausa quando você sai da janela ou fica 3 minutos sem interagir. Sair de uma lição no meio não apaga o tempo |
| **Dia ativo** | Dia em que você terminou ao menos uma lição, desafio, revisão, sessão de variações ou de cartões. É o mesmo critério da sequência |
| **Conceito aprendido** | Entra no dia em que você concluiu a lição dele pela primeira vez. Refazer não conta de novo |
| **Sem registro** | Período anterior à versão 0.2, quando o tempo ainda não era contado |

Se você refez uma lição na versão 0.1, a data de conclusão dela é a da última vez, porque a primeira não era guardada.

## Cartões

Três jeitos de criar:

- Em **Cartões**, crie um baralho e um cartão, com cor, símbolo e dica.
- Durante uma explicação, clique em "Guardar cartão".
- Num mapa mental, escreva uma anotação numa ideia e clique em "Criar cartão".

Ao estudar, tente responder **antes** de virar. Depois diga como foi. Cada botão mostra quando o cartão volta.

Teclado: espaço vira, 1 a 4 avaliam. Nos exercícios de escolha única, os números escolhem e Enter verifica.

## Mapas mentais

![Mapa mental](img/mapa.png)

Comece em branco ou gere de uma trilha. Clique numa ideia para editar, arraste para mover e puxe da bolinha lateral até outra ideia para ligar. Delete apaga, e dá para desfazer logo em seguida. Tudo é salvo sozinho.

## Tema claro ou escuro

O botão de lua ou sol na barra superior troca o tema na hora, e o Dada lembra a escolha. Para acompanhar o tema do Windows, escolha "Do sistema" nos ajustes do perfil.

## Como funcionam os pontos

| | |
|---|---|
| **XP** | Lição dá de 10 a 20, conforme a precisão. Desafio, de 20 a 40. Revisão, até 15. Variações, até 10 por sessão e 30 por dia. Cartões vencidos, até 20 |
| **Sequência** | Dias seguidos com alguma atividade |
| **Protetor** | Salva a sequência se você faltar um dia. Você começa com um e ganha outro a cada 7 dias, até ter 2 |
| **Energia** | Errar em lição nova gasta um ponto. Volta um a cada 30 minutos ou por revisão. Sem energia, você termina a lição atual e pode revisar à vontade. Dá para desligar em Perfil |

## Seus dados

Nada sai do seu computador. Em **Perfil**:

- **Salvar cópia** guarda tudo num arquivo. Faça isso de vez em quando.
- **Restaurar cópia** troca o que está aberto pelo conteúdo do arquivo.
- **Abrir pasta** mostra onde os dados ficam.

**Veio de uma versão anterior?** Seus dados são convertidos na primeira abertura, e o arquivo original fica na pasta de dados: `dada.v2.json` se você usava a 0.2, `dada.v1.json` se usava a 0.1. Cópias salvas nessas versões também podem ser restauradas.

**Quer voltar à versão anterior?** Ela não abre dados já convertidos. Antes de abri-la:

1. Feche o Dada.
2. Na pasta de dados, mova o `dada.json` para outro lugar e guarde-o.
3. Renomeie `dada.v2.json` (para a 0.2) ou `dada.v1.json` (para a 0.1) para `dada.json`.
4. Abra a versão antiga. O que você estudou depois da conversão não aparece nela.

Desinstalar não apaga seus dados. Para apagar de vez, use "Começar do zero" ou remova a pasta de dados.

Para passar do instalado para o portátil, ou o contrário, salve uma cópia em um e restaure no outro.
