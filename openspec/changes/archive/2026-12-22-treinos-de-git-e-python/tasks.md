# Tasks

## 1. Dados

- [x] 1.1 Criar o esquema 5 e a conversão das versões 1 a 4, verificando com testes que tudo é preservado, que `dada.v4.json` é criado e que cópias antigas são restauradas
- [x] 1.2 Atualizar arquitetura e procedimento de retorno no guia, conferindo-o com o portátil 0.4.0

## 2. Regras do Git

- [x] 2.1 Criar o repositório e os comandos de consultar e gravar, com `.gitignore`, verificando com testes cada comando e que o valor anterior não muda
- [x] 2.2 Criar branches e merge por linhas, verificando com casos gravados do Git real o avanço simples, as mudanças separadas, o conflito e a desistência
- [x] 2.3 Criar remoto, colegas e pull request, verificando com testes envio recusado, `fetch` sem efeito local, branch protegida e revisão
- [x] 2.4 Criar o leitor de comandos e as respostas em português, verificando com testes aspas, erro de digitação, comando fora da lista e mudança pendente protegida
- [x] 2.5 Registrar a escolha do simulador em `docs/adr/` e conferir o link na arquitetura

## 3. Tela e missões de Git

- [x] 3.1 Criar arquivos, editor, terminal e botões, verificando em e2e o primeiro commit por comando e por botão, só com o teclado
- [x] 3.2 Criar o desenho do histórico e a lista em texto, verificando em imagem nos dois temas e em 940 px
- [x] 3.3 Criar o GitHub simulado e a resolução de conflito, verificando em e2e abrir, revisar e juntar um pull request
- [x] 3.4 Guardar o repositório livre e verificar em e2e a reabertura, o limite e o recomeço com confirmação
- [x] 3.5 Criar o esquema das missões e escrever as 12, verificando por teste que toda solução cumpre os objetivos e que o estado inicial não os cumpre
- [x] 3.6 Criar a tela de missões com XP, dica e solução vista, verificando em e2e outro caminho e objetivos que faltam
- [x] 3.7 Contar o tempo em "Treino de Git" e verificar em e2e que não se mistura à trilha nem torna o dia ativo
- [x] 3.8 Descrever o treino no guia do usuário, com imagem, e as missões no guia de conteúdo, validando o exemplo com o esquema
- [x] 3.9 Rodar `npm run check` e `npm run test:e2e` e apresentar a Parte 1, com imagens, à pessoa responsável antes de seguir

## 4. Python no aplicativo real

- [x] 4.1 Criar a preparação dos arquivos com conferência de integridade, verificando que arquivo ausente ou alterado interrompe o build
- [x] 4.2 Criar o endereço interno e o worker, verificando em e2e uma conta com pandas, a rede bloqueada, a recusa de nomes fora da lista e o laço sem fim
- [x] 4.3 Incluir as licenças e verificar por teste a presença de todas
- [x] 4.4 Gerar os executáveis e medir tamanho, abertura do programa e primeira célula no instalado e no portátil, comparando com a 0.4.0
- [x] 4.5 Executar os exemplos de pandas das lições nas versões do notebook e listar as diferenças
- [x] 4.6 Registrar a escolha em `docs/adr/` e apresentar os números à pessoa responsável antes de seguir

## 5. Notebook

- [x] 5.1 Criar células de código e texto, verificando em e2e execução, ordem, mover, remover e desfazer pelo teclado
- [x] 5.2 Mostrar textos, tabelas e gráficos com limites, verificando em imagem os dois temas e em e2e a descrição para leitor de tela
- [x] 5.3 Criar as mensagens em português e verificar com testes os erros comuns e a biblioteca ausente
- [x] 5.4 Criar parada, limite de tempo e reinício, verificando em e2e que o texto fica e os CSV voltam ao original
- [x] 5.5 Guardar os notebooks e verificar em e2e reabertura, nome e exclusão com confirmação
- [x] 5.6 Contar o tempo em "Treino de Python" e verificar em e2e que não se mistura à trilha nem torna o dia ativo
- [x] 5.7 Descrever o notebook e as versões no guia do usuário, com imagem

## 6. Desafios de Python

- [x] 6.1 Criar a comparação de resultados e verificar com testes número, texto, lista, tabela, tolerância, índice e ordem
- [x] 6.2 Escrever 15 desafios, cinco por base em três níveis, verificando por teste que toda solução passa na própria correção
- [x] 6.3 Criar a tela de desafios com XP, verificando em e2e outro caminho, diferença apontada, variável perdida e solução vista
- [x] 6.4 Explicar os desafios no guia de conteúdo, validando o exemplo com o esquema

## 7. Verificação integrada e entrega

- [x] 7.1 Subir a versão para 0.5.0 e atualizar changelog, roadmap, README e imagens, conferindo os links
- [x] 7.2 Rodar `npm run check` e `npm run test:e2e` sem falhas, com os testes do Python em parte separada
- [x] 7.3 Gerar os executáveis finais e repetir o e2e no app empacotado
- [x] 7.4 Abrir o portátil 0.5.0 com dados das versões 0.1 a 0.4 e verificar que tudo foi preservado
- [x] 7.5 Instalar a 0.5.0 sobre a 0.4.0, abrir pelos atalhos e desinstalar, verificando que os dados permanecem

## Workflow follow-up

- Enviar ao GitHub e abrir o pull request somente com autorização.
- Fazer o merge e publicar a versão 0.5.0 somente com autorização.
- Arquivar a mudança depois da publicação e alinhar `plano-da-semana` às especificações novas.
