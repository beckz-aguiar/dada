# Design

## Context

A referência é a imagem de marca enviada em 2026-12-22, com logotipo, versão negativa, ícone e barra de navegação.

## Goals / Non-Goals

**Goals:**
- Reproduzir o logotipo com fidelidade, em vetor.
- Uma só paleta, com versão clara e escura.

**Non-Goals:**
- Criar variações da marca além das que estão na imagem.

## Decisions

- **Logotipo vetorizado da imagem**, e não refeito com uma fonte parecida. Fica em `src/ui/Brand.tsx` e serve também para gerar os ícones.
- **DM Sans** no texto, por ser a mais próxima da usada na barra de referência.
- **Cor da trilha por área.** Cinco tons da família roxa agrupam as trilhas; o símbolo identifica cada uma.
- **Verde e vermelho ficam só para certo e errado**, sempre com ícone. Nos gráficos, violeta e rosa, validados para daltonismo.
- **Interface plana**, com bordas finas, como na referência.

## Risks / Trade-offs

- [Tons próximos entre trilhas] → nome e símbolo sempre acompanham a cor.
- [Cartões antigos com cores da paleta anterior] → a cor salva continua sendo respeitada.
