export type Point = readonly [number, number];

export function fitLine(points: readonly Point[]): { a: number; b: number } {
  const n = points.length;
  const mx = points.reduce((s, p) => s + p[0], 0) / n;
  const my = points.reduce((s, p) => s + p[1], 0) / n;
  const sxy = points.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0);
  const sxx = points.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  const a = sxy / sxx;
  return { a, b: my - a * mx };
}

/** Mínimos quadrados por equações normais; suficiente para x em [-1, 1] e grau baixo. */
export function fitPoly(points: readonly Point[], degree: number): number[] {
  const n = degree + 1;
  const m = Array.from({ length: n }, (_, i) => [
    ...Array.from({ length: n }, (_, j) => points.reduce((s, [x]) => s + x ** (i + j), 0)),
    points.reduce((s, [x, y]) => s + y * x ** i, 0),
  ]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[p]![c]!)) p = r;
    [m[c], m[p]] = [m[p]!, m[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = m[r]![c]! / m[c]![c]!;
      for (let j = c; j <= n; j++) m[r]![j]! -= k * m[c]![j]!;
    }
  }
  return m.map((row, i) => row[n]! / row[i]!);
}
export const evalPoly = (w: readonly number[], x: number) => w.reduceRight((s, c) => s * x + c, 0);
export const mse = (points: readonly Point[], f: (x: number) => number) => points.reduce((s, [x, y]) => s + (y - f(x)) ** 2, 0) / points.length;

export const median = (v: readonly number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
};
export const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;

const truth = (x: number) => Math.sin(2.6 * x) * 1.6;
export const TRAIN: Point[] = [-1, -0.8, -0.62, -0.45, -0.25, -0.08, 0.1, 0.28, 0.47, 0.64, 0.82, 1]
  .map((x, i) => [x, truth(x) + [0.35, -0.4, 0.3, 0.42, -0.45, 0.3, -0.35, 0.45, -0.3, 0.4, -0.42, 0.3][i]!] as const);
export const TEST: Point[] = [-0.92, -0.7, -0.54, -0.35, -0.16, 0.02, 0.2, 0.38, 0.55, 0.74, 0.93]
  .map((x, i) => [x, truth(x) + [-0.25, 0.2, -0.3, -0.2, 0.28, -0.2, 0.25, -0.28, 0.22, -0.2, 0.26][i]!] as const);

/** Proporção da normal a até k desvios da média (aproximação de Abramowitz e Stegun). */
export function withinNormal(k: number): number {
  const x = k / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  return 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-x * x);
}
export const num = (v: number, d = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
