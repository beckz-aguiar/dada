// Gera exemplos legíveis das variações, para revisão: npm run variacoes -- sql python (sem nomes, todas)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { findTrail, trails, variationsOf } = await vite.ssrLoadModule('/src/content/index.ts');
  const { build } = await vite.ssrLoadModule('/src/domain/variation.ts');
  const { solutionText } = await vite.ssrLoadModule('/src/domain/exercise.ts');
  const block = (t) => `\n\`\`\`\n${t.trim()}\n\`\`\`\n`;
  const show = (ex) => [
    `**${ex.q}**`,
    ex.code && block(ex.code),
    ex.type === 'choice' && `Opções erradas: ${ex.wrong.map((w) => `\`${w}\``).join(', ')}`,
    ex.type === 'fill' && `${block(ex.text.replace(/\{\{(.+?)\}\}/g, '____'))}\nPalavras a mais: ${ex.extra.map((w) => `\`${w}\``).join(', ')}`,
    ex.type === 'spot' && block(ex.lines.map((l, i) => `${i + 1}  ${l}`).join('\n')),
    `- Resposta: \`${solutionText(ex)}\`\n- Explicação: ${ex.why}`,
  ].filter(Boolean).join('\n\n');
  const ids = process.argv.slice(2);
  for (const id of ids.length ? ids : trails.map((t) => t.id)) {
    const trail = findTrail(id);
    if (!trail) throw new Error(`Trilha não encontrada: ${id}`);
    const out = [`# Variações: ${trail.title}`, 'Dois sorteios de cada. No programa, os valores mudam a cada sessão.'];
    for (const lesson of trail.lessons) {
      out.push(`## ${lesson.title}`);
      for (const v of variationsOf(lesson.id)) out.push(`### ${v.id}`, show(build(v, Math.random)), '*Outro sorteio:*', show(build(v, Math.random)));
    }
    mkdirSync('test-results', { recursive: true });
    writeFileSync(`test-results/variacoes-${id}.md`, `${out.join('\n\n')}\n`);
    console.log(`test-results/variacoes-${id}.md`);
  }
} finally {
  await vite.close();
}
