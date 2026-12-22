# Marca

O nome é **Dada**, sem acento. Em identificadores de código, `dada`.

## Logotipo

O componente `Logo` (`src/ui/Brand.tsx`) traz o logotipo completo, e `Mark`, o símbolo do ícone. Os dois usam traçados vetorizados da imagem original, em `src/ui/brand-paths.js`. Não os refaça com uma fonte parecida.

| Fundo | Letras | Ponto |
|---|---|---|
| Claro | `#392065` | `#9262F6` |
| Escuro ou roxo | Branco | `#BEA5FF` |

Na barra, a altura do logotipo é 1,8 vez o tamanho da letra das abas, como na referência.

## Cores

| Cor | Uso |
|---|---|
| `#392065` | Títulos, botão principal e fundos de destaque no tema claro |
| `#8453DE` | Aba ativa, botão principal no tema escuro e gráficos |
| `#9262F6` | Ponto do logotipo |
| `#BEA5FF` | Destaques sobre fundo escuro |
| `#E6DEFA` | Fundos suaves |
| `#FCFBF8` | Fundo do tema claro |
| `#141416` e `#1F1F23` | Fundo e painéis do tema escuro, em grafite |

No tema escuro, fundo, painéis, bordas e código são grafite. O roxo fica para o que é ação, seleção ou destaque, e assim chama atenção.

Verde e vermelho aparecem só para certo e errado, sempre com ícone. Nos gráficos, a segunda série é rosa (`#D6457F`), par validado para daltonismo.

**Cor por área das trilhas:** Base `#392065`, Engenharia `#5A3BB5`, Análise e BI `#8453DE`, Ciência e ML `#8E3E96`, Ferramentas `#4F4A93`.

## Estilo

- Letra DM Sans. Código em JetBrains Mono.
- Interface plana: borda fina no lugar de sombra e cantos arredondados.
- Toda cor nova precisa de um par claro e escuro em `src/styles.css`.
