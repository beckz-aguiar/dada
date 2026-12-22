# Proposal

## Why

As trilhas de Git e de Python explicam comandos e código, mas a pessoa só responde perguntas sobre eles. Falta um lugar para errar à vontade: provocar um conflito sem medo de estragar um projeto, ou rodar pandas sem instalar nada. A área de Treinos já oferece isso para SQL e gráficos.

## What Changes

A versão tem duas partes, nesta ordem. A segunda só começa depois que a primeira for avaliada.

**Parte 1: Git e GitHub simulados**
- **Repositório fictício**: a pessoa edita arquivos, digita comandos do Git e vê o desenho do histórico mudar. Botões fazem as mesmas ações e mostram o comando equivalente.
- **GitHub de mentira**, dentro do Dada: envio, colegas fictícios que também enviam mudanças, pull request, revisão e merge. Nenhuma conta, senha ou repositório real é usado.
- **Conflitos de verdade**: o simulador marca o trecho disputado e a pessoa decide o resultado.
- **12 missões** em três níveis, corrigidas pelo estado do repositório e não pelos comandos usados.

**Parte 2: notebook Python**
- **Células de código e de texto**, com Python, pandas e gráficos do matplotlib, sobre as bases Loja, Streaming e Hospital, sem internet e sem instalar nada.
- **Notebooks guardados** no computador, por base.
- **15 desafios**, cinco por base, corrigidos pelo resultado.
- **Programa maior**: cerca de 31 MB a mais em disco e 23 MB a mais para baixar.

**Nas duas partes**: XP pela primeira solução, tempo separado em Evolução e novo formato dos dados salvos, com conversão automática e cópia do original.

Fora do escopo:
- Conectar ao GitHub, abrir um repositório do computador ou executar o Git instalado.
- `rebase`, `reset`, `stash`, tags, submódulos, envio forçado e GitHub Actions executado de verdade.
- Instalar outras bibliotecas no notebook, abrir arquivos do computador e importar ou exportar `.ipynb`.
- Autocompletar e verificar código com IA.
- Comandos de Git ou código Python dentro das lições.
- Mudar lições, variações ou triagens das trilhas atuais.

## Capabilities

### New Capabilities
- `treino-de-git`: repositório fictício, comandos, histórico visual, conflitos, GitHub simulado e missões.
- `treino-de-python`: notebook com células, execução isolada, tabelas, gráficos, notebooks guardados e desafios.

### Modified Capabilities
- `evolucao`: o tempo dos dois ambientes aparece separado das trilhas, e praticar livremente neles não torna o dia ativo.
- `dados-locais`: a conversão de dados passa a cobrir a versão 0.4.

## Impact

- **Dependências**: Pyodide 314.0.8 (Python 3.14.2), com pandas 3.0.2, NumPy 2.4.6 e matplotlib 3.10.8. São baixados na preparação do projeto, com conferência de integridade, e vão dentro do programa. O simulador de Git não precisa de dependência nova.
- **Tamanho**: o instalador passa de 114 MB para cerca de 137 MB, e o portátil, de 104 MB para cerca de 127 MB. É uma estimativa, a confirmar no pacote real.
- **Dados**: `src/store/schema.ts` passa à versão 5, com migração a partir das versões 1 a 4. A 0.4 não abrirá dados convertidos.
- **Segurança**: o processo principal ganha um endereço interno, só de leitura, para entregar os arquivos do Python. A rede continua bloqueada.
- **Conteúdo**: 12 missões e 15 desafios em YAML.
- **Testes e documentação**: regras, conteúdo, migração, ponta a ponta, guias, arquitetura, dois ADR, roadmap, changelog e licenças.
- **Plano da semana (0.6)**: a proposta dele já pedia revisão e terá também de partir do formato 5.
