import { expect, it } from 'vitest';
import { evalPoly, fitLine, fitPoly, median, mse, TEST, TRAIN, withinNormal } from '../src/widgets/math';

it('ajusta reta e polinômio exatos', () => {
  expect(fitLine([[0, 1], [1, 3], [2, 5]])).toEqual({ a: 2, b: 1 });
  const w = fitPoly([[-1, 3], [0, 1], [0.5, 1.5], [1, 3]], 2);
  expect(w.map((v) => Math.round(v * 1000) / 1000)).toEqual([1, 0, 2]);
});
it('o visual de overfitting mostra o que o texto promete', () => {
  const errs = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
    const w = fitPoly(TRAIN, d);
    return { train: mse(TRAIN, (x) => evalPoly(w, x)), test: mse(TEST, (x) => evalPoly(w, x)) };
  });
  for (let i = 1; i < errs.length; i++) expect(errs[i]!.train).toBeLessThanOrEqual(errs[i - 1]!.train + 1e-6);
  expect(errs[2]!.test).toBeLessThan(errs[0]!.test);
  expect(errs[8]!.test).toBeGreaterThan(errs[2]!.test * 1.5);
});
it('normal e mediana', () => {
  expect([1, 2, 3].map((k) => Math.round(withinNormal(k) * 1000) / 10)).toEqual([68.3, 95.4, 99.7]);
  expect(median([4, 1, 3, 2])).toBe(2.5);
});
