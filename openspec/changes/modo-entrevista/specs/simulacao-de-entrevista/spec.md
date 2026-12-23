# Spec Delta

## Purpose

Permitir que a pessoa treine a situação de uma entrevista de dados, com perguntas adequadas à vaga e retorno que mostre como melhorar.

## ADDED Requirements

### Requirement: Rodadas da simulação
O sistema SHALL montar a simulação com rodadas de conversa, conceitos, prática e caso, e SHALL permitir fazer a simulação completa ou uma única rodada.

#### Scenario: Antes de começar
- **WHEN** a pessoa abre uma simulação
- **THEN** vê as rodadas, a quantidade de perguntas e a duração estimada

#### Scenario: Uma rodada só
- **WHEN** a pessoa escolhe apenas "Prática"
- **THEN** a simulação traz somente desafios práticos

#### Scenario: Parar no meio
- **WHEN** a pessoa sai antes do fim e volta depois
- **THEN** pode continuar da pergunta em que parou ou encerrar com o que respondeu

### Requirement: Perguntas adequadas à vaga
O sistema SHALL escolher perguntas pelo cargo, pela senioridade e pelos requisitos da vaga, e SHALL preferir as que a pessoa ainda não viu.

#### Scenario: Senioridade diferente
- **WHEN** a mesma pessoa simula uma vaga Júnior e outra Sênior de Engenharia de Analytics
- **THEN** a Júnior cobra execução e conceitos
- **AND** a Sênior cobra também decisões, consequências e condução de pessoas ou projetos

#### Scenario: Assunto fora da vaga
- **WHEN** a vaga não pede Python
- **THEN** a simulação não traz pergunta nem desafio de Python

#### Scenario: Simulações seguidas
- **WHEN** a pessoa faz três simulações completas para a mesma vaga, com os assuntos sugeridos para o cargo
- **THEN** nenhuma pergunta aberta se repete entre elas

#### Scenario: Perguntas esgotadas
- **WHEN** não há mais perguntas novas
- **THEN** voltam primeiro as marcadas para reforçar e depois as vistas há mais tempo

### Requirement: Dois ritmos
O sistema SHALL oferecer "Com orientação", com dica e retorno a cada pergunta, e "Como na entrevista", com retorno somente no final.

#### Scenario: Com orientação
- **WHEN** a pessoa responde a uma pergunta nesse ritmo
- **THEN** vê o roteiro antes de seguir para a próxima

#### Scenario: Como na entrevista
- **WHEN** a pessoa responde a uma pergunta nesse ritmo
- **THEN** segue para a próxima sem saber se acertou
- **AND** encontra todos os retornos no final

### Requirement: Tempo sem punição
O sistema SHALL mostrar um tempo de referência no ritmo "Como na entrevista" e SHALL permitir ocultá-lo, pausá-lo ou desligá-lo.

#### Scenario: Tempo esgotado
- **WHEN** o tempo de uma pergunta termina
- **THEN** a tela avisa, mantém a resposta e deixa a pessoa concluir
- **AND** o relatório informa o tempo usado sem reduzir o resultado

#### Scenario: Sem tempo
- **WHEN** a pessoa desliga o tempo
- **THEN** a simulação tem as mesmas perguntas e o mesmo relatório

### Requirement: Resposta falada ou escrita
O sistema SHALL aceitar que a pessoa responda às perguntas abertas em voz alta ou por escrito, e SHALL NOT usar o microfone.

#### Scenario: Em voz alta
- **WHEN** a pessoa escolhe falar e termina
- **THEN** pode anotar os pontos que disse e segue para o roteiro
- **AND** a tela informa que nada foi gravado

#### Scenario: Por escrito
- **WHEN** a pessoa escreve a resposta
- **THEN** ela aparece ao lado do roteiro na hora da avaliação

#### Scenario: Não sei
- **WHEN** a pessoa não sabe responder
- **THEN** pode seguir com "Não sei"
- **AND** o retorno traz a explicação e uma forma honesta de dizer isso em uma entrevista

### Requirement: Pergunta de aprofundamento
O sistema SHALL apresentar, nas perguntas que tiverem uma, a continuação que um entrevistador faria depois da primeira resposta.

#### Scenario: Continuação
- **WHEN** a pessoa explica por que escolheria um modelo incremental
- **THEN** recebe em seguida uma pergunta como "E se um registro antigo for corrigido na origem?"

### Requirement: Autoavaliação com roteiro
O sistema SHALL mostrar, para cada resposta aberta, o que uma boa resposta traz, um exemplo e deslizes comuns, e SHALL pedir que a própria pessoa marque o que contemplou.

#### Scenario: Marcar os pontos
- **WHEN** a pessoa compara a resposta com o roteiro
- **THEN** marca cada ponto como contemplado ou não
- **AND** a tela informa que a avaliação é dela, e não uma correção automática

#### Scenario: Senioridade no roteiro
- **WHEN** a mesma pergunta serve a Pleno e Sênior
- **THEN** o roteiro diz quais pontos são esperados em cada uma

#### Scenario: Outra resposta válida
- **WHEN** a pessoa respondeu bem por um caminho diferente do exemplo
- **THEN** a tela informa que o exemplo é uma possibilidade, e os pontos não exigem as mesmas palavras

### Requirement: Rodada prática corrigida
O sistema SHALL corrigir os desafios práticos pelo resultado, como nos treinos, e SHALL pedir que a pessoa explique a solução.

#### Scenario: Consulta correta
- **WHEN** a consulta devolve o resultado esperado
- **THEN** o desafio conta como resolvido
- **AND** a pessoa recebe uma pergunta sobre a escolha que fez

#### Scenario: Não resolveu
- **WHEN** a pessoa segue sem resolver
- **THEN** o retorno mostra a solução comentada e onde treinar

### Requirement: Caso de negócio
O sistema SHALL apresentar casos com um problema, dados disponíveis e perguntas em etapas, e SHALL valorizar as perguntas que a pessoa faria antes de responder.

#### Scenario: Problema incompleto
- **WHEN** o caso diz apenas "as vendas caíram"
- **THEN** a primeira etapa pede o que a pessoa perguntaria
- **AND** a etapa seguinte traz mais informações, tenha ela perguntado ou não

### Requirement: Relatório da simulação
O sistema SHALL mostrar ao final o que está firme, o que reforçar e uma próxima ação para cada ponto, e SHALL NOT estimar chance de aprovação.

#### Scenario: Ver o relatório
- **WHEN** a simulação termina
- **THEN** a pessoa vê o resultado por assunto, com o que foi corrigido pelo Dada separado do que ela avaliou
- **AND** cada ponto a reforçar leva a uma lição, um treino ou um resumo

#### Scenario: Poucas respostas
- **WHEN** um assunto teve uma única pergunta
- **THEN** o relatório informa que é cedo para uma conclusão sobre ele

#### Scenario: Comparar simulações
- **WHEN** há mais de uma simulação para a vaga
- **THEN** a pessoa pode ver a evolução por assunto e reler as respostas anteriores

#### Scenario: Atualizar o preparo
- **WHEN** o relatório aponta um assunto que a pessoa declarou dominar
- **THEN** ele é oferecido como etapa do preparo, e só entra se ela aceitar

### Requirement: Perguntas identificadas como treino
O sistema SHALL informar que as perguntas foram escritas para treino e SHALL NOT atribuí-las a empresas reais.

#### Scenario: Empresa informada
- **WHEN** a pessoa informou o nome da empresa na vaga
- **THEN** o nome aparece só como identificação da vaga
- **AND** a tela não sugere que a empresa faça aquelas perguntas

### Requirement: Simulação acessível
O sistema SHALL permitir fazer toda a simulação pelo teclado e com leitor de tela, sem depender de cor ou do tempo.

#### Scenario: Leitor de tela
- **WHEN** a pessoa avança de pergunta
- **THEN** o foco vai para a nova pergunta, e a posição na rodada é anunciada
- **AND** o tempo não é anunciado a cada segundo
