// Contas escritas no conteúdo. São lidas por este interpretador e nunca executadas como código.
export type Scope = Record<string, unknown>;

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const FUNCTIONS: Record<string, (v: number[]) => number> = {
  min: (v) => Math.min(...v),
  max: (v) => Math.max(...v),
  abs: ([x]) => Math.abs(x!),
  round: ([x, places = 0]) => Math.round(x! * 10 ** places) / 10 ** places,
  sqrt: ([x]) => Math.sqrt(x!),
  sum: (v) => v.reduce((a, b) => a + b, 0),
  mean,
  median: (v) => {
    const s = [...v].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
  },
};

/** Do que liga menos para o que liga mais. Comparações valem 1 ou 0. */
const LEVELS: Record<string, (a: number, b: number) => number>[] = [
  { '||': (a, b) => (a || b ? 1 : 0) },
  { '&&': (a, b) => (a && b ? 1 : 0) },
  { '==': (a, b) => Number(a === b), '!=': (a, b) => Number(a !== b), '<=': (a, b) => Number(a <= b), '>=': (a, b) => Number(a >= b), '<': (a, b) => Number(a < b), '>': (a, b) => Number(a > b) },
  { '+': (a, b) => a + b, '-': (a, b) => a - b },
  { '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b },
];
const TOKEN = /\s*(\d+(?:\.\d+)?|[\p{L}_][\p{L}\d_]*(?:\.[\p{L}_][\p{L}\d_]*)?|\|\||&&|[=!<>]=|[-+*/%<>(),])/uy;

/** Valor de `nome` ou `grupo.campo`. */
export function lookup(scope: Scope, name: string): unknown {
  const [head, field] = name.split('.') as [string, string?];
  const value = Object.hasOwn(scope, head) ? scope[head] : undefined;
  const found = field === undefined ? value : value !== null && typeof value === 'object' && Object.hasOwn(value, field) ? (value as Scope)[field] : undefined;
  if (found === undefined) throw new Error(`"${name}" não foi definido`);
  return found;
}

export function evaluate(source: string, scope: Scope): number {
  const tokens: string[] = [];
  const text = source.trimEnd();
  for (TOKEN.lastIndex = 0; TOKEN.lastIndex < text.length; ) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(text);
    if (!m) throw new Error(`Conta inválida perto de "${text.slice(at)}"`);
    tokens.push(m[1]!);
  }
  let i = 0;
  const expect = (t: string) => { if (tokens[i++] !== t) throw new Error(`Faltou "${t}" em "${source}"`); };

  const binary = (level: number): number => {
    const ops = LEVELS[level];
    if (!ops) return unary();
    let left = binary(level + 1);
    while (i < tokens.length && Object.hasOwn(ops, tokens[i]!)) left = ops[tokens[i++]!]!(left, binary(level + 1));
    return left;
  };
  const unary = (): number => (tokens[i] === '-' ? (i++, -unary()) : primary());
  const primary = (): number => {
    const t = tokens[i++];
    if (t === undefined) throw new Error(`Conta incompleta: "${source}"`);
    if (t === '(') { const v = binary(0); expect(')'); return v; }
    if (/^\d/.test(t)) return Number(t);
    if (!/^[\p{L}_]/u.test(t)) throw new Error(`"${t}" fora de lugar em "${source}"`);
    if (tokens[i] === '(') {
      if (!Object.hasOwn(FUNCTIONS, t)) throw new Error(`Função desconhecida: ${t}`);
      i++;
      const args = [binary(0)];
      while (tokens[i] === ',') { i++; args.push(binary(0)); }
      expect(')');
      return FUNCTIONS[t]!(args);
    }
    const v = lookup(scope, t);
    if (typeof v !== 'number') throw new Error(`"${t}" não é número`);
    return v;
  };

  const result = binary(0);
  if (i < tokens.length) throw new Error(`"${tokens[i]}" sobrando em "${source}"`);
  return result;
}
