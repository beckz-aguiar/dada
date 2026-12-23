# Spec Delta

## Purpose

Ajudar a pessoa a saber o que estudar para uma vaga específica, a partir do que a vaga pede e do que ela já sabe.

## ADDED Requirements

### Requirement: Cadastro da vaga
O sistema SHALL permitir cadastrar uma vaga com cargo, senioridade, requisitos e nível de conhecimento em cada assunto, e SHALL tratar nome da vaga, empresa e data como opcionais.

#### Scenario: Analista de BI Pleno
- **WHEN** a pessoa escolhe "Analista de BI" e "Pleno"
- **THEN** os assuntos mais comuns para esse cargo e senioridade já aparecem marcados
- **AND** ela pode marcar e desmarcar qualquer um

#### Scenario: Informar o que já sabe
- **WHEN** a pessoa avalia um assunto
- **THEN** escolhe entre "Nunca vi", "Conheço a ideia", "Já usei com ajuda" e "Uso com segurança"

#### Scenario: Assunto sem avaliação
- **WHEN** a pessoa deixa um assunto sem avaliar
- **THEN** o cadastro continua, e o preparo trata o assunto como não informado

#### Scenario: Cargo que ainda não existe
- **WHEN** a pessoa não encontra o cargo
- **THEN** a tela informa quais cargos existem e que ela pode partir do mais próximo e ajustar os assuntos

#### Scenario: Mais de uma vaga
- **WHEN** a pessoa cadastra uma segunda vaga
- **THEN** cada uma mantém os próprios requisitos, preparo e simulações

### Requirement: Sugestão a partir da descrição
O sistema SHALL sugerir requisitos a partir de uma descrição colada, com reconhecimento feito no próprio computador, e SHALL aplicar a sugestão somente depois de a pessoa confirmar.

#### Scenario: Descrição com ferramentas conhecidas
- **WHEN** a pessoa cola um texto que cita "SQL", "Power BI" e "dbt"
- **THEN** os três assuntos são sugeridos, cada um com o trecho em que apareceu

#### Scenario: Nada reconhecido
- **WHEN** nenhum termo é reconhecido
- **THEN** a tela informa isso e mantém a marcação manual

#### Scenario: Descarte do texto
- **WHEN** a pessoa confirma ou cancela a sugestão
- **THEN** a descrição colada não é guardada

### Requirement: Trilha de preparo
O sistema SHALL montar, para cada vaga, uma sequência de etapas com lições, treinos, resumos e simulações, e SHALL mostrar o motivo de cada etapa.

#### Scenario: Prioridade
- **WHEN** dois assuntos têm o mesmo peso na vaga e a pessoa declarou "Nunca vi" em um e "Uso com segurança" no outro
- **THEN** o primeiro aparece antes
- **AND** o segundo aparece como revisão curta, sem ser omitido

#### Scenario: Base antes do avançado
- **WHEN** um assunto da vaga depende de outro que a pessoa declarou nunca ter visto
- **THEN** a base aparece antes

#### Scenario: Progresso já existente
- **WHEN** a pessoa já concluiu uma lição indicada
- **THEN** a etapa aparece como feita

#### Scenario: Abrir uma lição indicada
- **WHEN** a lição da etapa ainda está fechada na trilha
- **THEN** a pessoa pode ler a explicação e fazer os exercícios a partir do preparo
- **AND** a ordem das demais lições da trilha não muda

#### Scenario: Ajustar
- **WHEN** a pessoa pula uma etapa ou muda a avaliação de um assunto
- **THEN** o preparo é refeito e mantém o que já foi feito e o que foi pulado

### Requirement: Limite do conteúdo declarado
O sistema SHALL identificar os assuntos da vaga que o Dada não ensina e SHALL oferecer para cada um um resumo próprio para entrevista, sem apresentá-lo como curso completo.

#### Scenario: Vaga que pede dbt
- **WHEN** a vaga pede dbt e não há lição de dbt
- **THEN** a etapa traz o resumo e avisa que ele não substitui a prática com a ferramenta

#### Scenario: Lição criada depois
- **WHEN** uma versão nova do Dada traz lições desse assunto
- **THEN** o preparo passa a indicá-las

### Requirement: Tempo até a entrevista
O sistema SHALL usar a data informada para indicar o essencial quando o tempo for curto, sem contagem alarmante e sem marcar atraso.

#### Scenario: Entrevista em dois dias
- **WHEN** faltam dois dias e o preparo não cabe nesse tempo
- **THEN** as etapas essenciais ficam destacadas, e as outras aparecem em "Se der tempo"

#### Scenario: Data passada
- **WHEN** a data da entrevista já passou
- **THEN** a vaga continua disponível
- **AND** a tela oferece anotar como foi, mudar a data ou arquivar a vaga

#### Scenario: Sem data
- **WHEN** a pessoa não informa a data
- **THEN** o preparo mostra a sequência completa, sem divisão por urgência

### Requirement: Minhas histórias
O sistema SHALL permitir escrever, editar e excluir histórias de experiência, com situação, tarefa, ação e resultado, e SHALL oferecê-las nas perguntas de comportamento.

#### Scenario: Usar uma história
- **WHEN** a pessoa recebe uma pergunta de comportamento no ritmo com orientação
- **THEN** pode consultar as próprias histórias

#### Scenario: Quem está começando
- **WHEN** a pessoa não tem experiência na área
- **THEN** a orientação cita estudos, projetos pessoais e outros trabalhos como fontes de histórias
- **AND** não sugere inventar experiência

### Requirement: Exclusão da vaga
O sistema SHALL permitir excluir uma vaga com o preparo, as respostas e os relatórios dela, depois de confirmação.

#### Scenario: Excluir
- **WHEN** a pessoa confirma a exclusão
- **THEN** tudo daquela vaga é apagado
- **AND** histórias, lições concluídas, XP e tempo de estudo permanecem
