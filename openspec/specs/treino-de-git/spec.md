# treino-de-git Specification

## Purpose

Dar à pessoa um repositório fictício para praticar Git e colaboração no GitHub, inclusive os momentos que assustam, sem risco para projetos ou contas reais.

## Requirements

### Requirement: Repositório fictício
O sistema SHALL oferecer um repositório de treino com arquivos editáveis, preparo, histórico, branches e um remoto simulado, e SHALL informar que nada sai do Dada.

#### Scenario: Primeiro commit
- **WHEN** a pessoa edita um arquivo, prepara a mudança e faz o commit com uma mensagem
- **THEN** o commit aparece no histórico com a mensagem
- **AND** a branch atual aponta para ele

#### Scenario: Nada é real
- **WHEN** a pessoa envia commits ao remoto
- **THEN** o envio acontece apenas dentro do Dada, sem rede, conta ou senha
- **AND** nenhum arquivo ou repositório do computador é alterado

#### Scenario: Recomeçar
- **WHEN** a pessoa pede para recomeçar o repositório e confirma
- **THEN** ele volta ao estado inicial, sem afetar missões resolvidas

### Requirement: Comandos digitados
O sistema SHALL aceitar os comandos do Git ensinados na trilha que fazem parte do simulador e SHALL responder como o Git, com uma explicação em português.

#### Scenario: Comando de consulta
- **WHEN** a pessoa digita `git status` com um arquivo alterado e outro preparado
- **THEN** a resposta separa os dois casos
- **AND** nada muda no repositório

#### Scenario: Erro de digitação
- **WHEN** a pessoa digita `git comit`
- **THEN** a resposta diz que o comando não existe e sugere `git commit`

#### Scenario: Comando fora do simulador
- **WHEN** a pessoa digita um comando real que o simulador não oferece, como `git rebase`
- **THEN** a resposta diz que ele existe no Git, mas não neste treino
- **AND** o repositório não muda

#### Scenario: Repetir um comando
- **WHEN** a pessoa usa a seta para cima no campo de comando
- **THEN** o comando anterior volta para edição

### Requirement: Ações por botão
O sistema SHALL oferecer botões para as ações mais comuns e SHALL mostrar o comando equivalente a cada uma.

#### Scenario: Aprender o comando pelo botão
- **WHEN** a pessoa cria uma branch pelo botão
- **THEN** o terminal mostra o comando `git switch -c` correspondente e o resultado

### Requirement: Histórico visual
O sistema SHALL desenhar os commits, as branches locais e remotas e a posição atual, e SHALL oferecer a mesma informação em texto.

#### Scenario: Branches separadas
- **WHEN** duas branches têm commits próprios
- **THEN** o desenho mostra duas linhas a partir do commit em comum

#### Scenario: Local à frente do remoto
- **WHEN** há commits ainda não enviados
- **THEN** o desenho mostra a branch local à frente da remota

#### Scenario: Usar leitor de tela
- **WHEN** a pessoa percorre o histórico sem ver o desenho
- **THEN** encontra uma lista com cada commit, sua origem e as branches que apontam para ele

### Requirement: Conflito de merge
O sistema SHALL juntar sozinho mudanças em trechos diferentes e SHALL pedir a decisão da pessoa quando o mesmo trecho mudou dos dois lados.

#### Scenario: Trechos diferentes
- **WHEN** a pessoa junta duas branches que mudaram partes distantes do mesmo arquivo
- **THEN** o resultado contém as duas mudanças, sem conflito

#### Scenario: Mesmo trecho
- **WHEN** as duas branches mudaram a mesma linha
- **THEN** o arquivo mostra as duas versões entre as marcas do Git
- **AND** a tela explica qual versão veio de cada branch

#### Scenario: Concluir com marcas no arquivo
- **WHEN** a pessoa tenta concluir o merge com marcas de conflito ainda no arquivo
- **THEN** o sistema avisa em que arquivo e linha elas estão
- **AND** só conclui se a pessoa confirmar

#### Scenario: Desistir do merge
- **WHEN** a pessoa usa `git merge --abort` durante um conflito
- **THEN** arquivos e histórico voltam ao estado anterior ao merge

### Requirement: Mudanças protegidas
O sistema SHALL recusar, como o Git, a ação que apagaria mudanças não guardadas, e SHALL explicar como prosseguir.

#### Scenario: Trocar de branch com mudança pendente
- **WHEN** a pessoa troca para uma branch em que um arquivo alterado tem outro conteúdo
- **THEN** a troca é recusada e a mudança continua no arquivo
- **AND** a explicação sugere fazer o commit ou descartar

### Requirement: Remoto com colegas
O sistema SHALL simular colegas fictícios que enviam commits, para que a pessoa precise buscar e integrar o trabalho deles.

#### Scenario: Envio recusado
- **WHEN** um colega enviou um commit antes e a pessoa usa `git push`
- **THEN** o envio é recusado com a orientação de trazer as novidades primeiro

#### Scenario: Só olhar as novidades
- **WHEN** a pessoa usa `git fetch`
- **THEN** a branch remota avança no desenho
- **AND** os arquivos e a branch local continuam iguais

### Requirement: Pull request simulado
O sistema SHALL permitir abrir um pull request entre branches enviadas, ver as diferenças, receber revisão e fazer o merge, em uma tela identificada como simulação.

#### Scenario: Abrir e juntar
- **WHEN** a pessoa envia uma branch, abre um pull request com título e motivo e faz o merge
- **THEN** a branch principal do remoto recebe a mudança
- **AND** a cópia local só a recebe depois de `git pull`

#### Scenario: Revisão pede mudança
- **WHEN** a revisão de uma missão aponta um problema
- **THEN** o merge fica indisponível até que um novo envio o corrija

#### Scenario: Branch principal protegida
- **WHEN** a missão protege a branch principal e a pessoa envia direto para ela
- **THEN** o envio é recusado com a orientação de abrir um pull request

### Requirement: Missões de Git
O sistema SHALL oferecer missões em três níveis, com contexto de trabalho com dados, corrigidas pelo estado do repositório e não pelos comandos usados.

#### Scenario: Outro caminho
- **WHEN** a pessoa chega ao estado pedido por comandos diferentes dos da solução
- **THEN** a missão é aceita

#### Scenario: Ainda falta algo
- **WHEN** a pessoa pede a correção sem ter atingido o objetivo
- **THEN** o sistema diz quais objetivos foram cumpridos e quais faltam, sem revelar os comandos

#### Scenario: Senha no histórico
- **WHEN** a missão trata de uma senha já enviada
- **THEN** apagar o arquivo não basta para concluir
- **AND** a explicação diz que a senha precisa ser trocada

#### Scenario: Ver a solução antes de resolver
- **WHEN** a pessoa pede a solução sem ter resolvido
- **THEN** o sistema mostra os comandos comentados e avisa que a missão não dará XP

### Requirement: Repositório livre guardado
O sistema SHALL guardar o repositório de treino livre entre aberturas do programa, até um limite informado na tela.

#### Scenario: Reabrir o programa
- **WHEN** a pessoa faz commits no treino livre, fecha e abre o Dada
- **THEN** arquivos, branches e histórico estão como antes

#### Scenario: Limite atingido
- **WHEN** o repositório atinge o limite de commits ou de tamanho
- **THEN** a tela explica o limite e oferece recomeçar, sem apagar nada por conta própria
