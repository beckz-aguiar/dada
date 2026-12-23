# Dada

Aplicativo para Windows que mantém seus conceitos de dados ativos. Cada lição **explica com um visual que você manipula** e só depois pergunta. O que você erra volta na hora certa.

![Tela inicial](docs/img/hoje.png)

## O que tem

- **10 trilhas, 46 lições, 236 exercícios**: fundamentos, SQL, engenharia de dados, BI, Power BI, Git e GitHub, Python, estatística, ciência de dados e machine learning.
- **Níveis e triagem** em fundamentos, SQL e Python: comece do zero ou descubra em poucas perguntas de onde partir.
- **Visuais interativos**: mude o tipo de JOIN, ajuste uma regressão, mova o limiar de um classificador, faça commits e merges.
- **Sete formatos de exercício**, XP, sequência de dias, energia opcional e conquistas.
- **Revisão espaçada** com FSRS para exercícios e cartões.
- **Treinos** com exercícios que mudam a cada vez, em todas as trilhas.
- **SQL de verdade** sobre bases fictícias, com 30 desafios, e **gráficos e painéis**, com 15 desafios de análise.
- **Python com pandas** em notebooks, sem instalar nada, com 15 desafios.
- **Git e GitHub simulados**, com 12 missões: commits, conflitos e pull requests sem risco.
- **Modo entrevista** para Analista de BI e Engenharia de Analytics: cadastre a vaga, siga um preparo feito para ela e treine em simulações com relatório.
- **Evolução**: tempo de estudo, dias ativos e conceitos aprendidos por dia, semana ou mês.
- **Trilhas organizadas** por situação, com favoritas, e um tour no primeiro uso.
- **Cartões** com cor, símbolo e dica.
- **Mapas mentais** em branco ou gerados de uma trilha.
- **Tema claro ou escuro**, com troca na barra.
- Funciona **sem internet e sem conta**. Seus dados ficam no seu computador.

![Retorno de um caso na simulação de entrevista](docs/img/simulacao.png)

![Notebook de Python](docs/img/python.png)

![Treino de Git](docs/img/git.png)

## Baixar

**[Baixar a versão mais recente](https://github.com/beckz-aguiar/dada/releases/latest)** (Windows de 64 bits)

| Arquivo | Para quê |
|---|---|
| `Dada-Instalador` | Instala para o seu usuário, com atalhos. Não pede administrador. |
| `Dada-Portatil` | Abre direto, inclusive de um pen drive. Guarda os dados em `DadaDados`, ao lado dele. |

O programa ainda não tem assinatura digital, então o Windows pode mostrar o aviso do SmartScreen. Veja o que fazer no [guia do usuário](docs/GUIA-DO-USUARIO.md).

## Desenvolver

Requer Node.js 24.

```powershell
npm install
npm run python     # baixa e confere o Python que acompanha o app, uma vez só
npm run dev        # abre o app com recarga automática
npm run check      # tipos, testes, specs e build, em paralelo
npm run test:e2e   # usa o app de verdade (rode npm run build antes)
npm run dist       # gera instalador e portátil em release/
```

## Documentação

| Documento | Conteúdo |
|---|---|
| [Guia do usuário](docs/GUIA-DO-USUARIO.md) | Instalar, estudar, treinar, criar cartões e mapas, guardar os dados |
| [Guia de conteúdo](docs/GUIA-DE-CONTEUDO.md) | Criar ou corrigir trilhas, variações e desafios, sem programar |
| [Guia de desenvolvimento](docs/GUIA-DE-DESENVOLVIMENTO.md) | Fluxo de trabalho com specs, testes e publicação |
| [Por que OpenSpec](docs/SDD.md) | Comparação dos métodos de SDD e a escolha |
| [Arquitetura](docs/ARQUITETURA.md) | Camadas, dados e segurança |
| [Marca](docs/MARCA.md) | Nome, logotipo, cores e temas |
| [Princípios](docs/PRINCIPIOS.md) | O que não se negocia no produto |
| [Roadmap](docs/ROADMAP.md) | Próximas mudanças |
| [Decisões](docs/adr/) | Registros de decisão de arquitetura |
| [Specs](openspec/specs/) | O comportamento que vale hoje |

## Componentes de terceiros

O Dada usa React, CodeMirror, SQLite (por `sql.js`), Python com pandas e matplotlib (por Pyodide), React Flow e outros componentes livres, além das fontes DM Sans e JetBrains Mono. O build reúne as licenças em `LICENCAS.md`, que fica na pasta do programa instalado.
