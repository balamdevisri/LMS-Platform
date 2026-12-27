import type { C } from './types.ts';

export const c = (re = 0, im = 0): C => ({ re, im });

export const add = (a: C, b: C): C => c(a.re + b.re, a.im + b.im);

export const sub = (a: C, b: C): C => c(a.re - b.re, a.im - b.im);

export const mul = (a: C, b: C): C =>
  c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);

export const scale = (a: C, k: number): C => c(a.re * k, a.im * k);

export const conj = (a: C): C => c(a.re, -a.im);

export const abs2 = (a: C): number => a.re * a.re + a.im * a.im;

export const mag = (a: C): number => Math.hypot(a.re, a.im);

export const phaseDeg = (a: C): number =>
  mag(a) > 1e-9 ? (Math.atan2(a.im, a.re) * 180) / Math.PI : 0;

export const fmt = (x: number, d = 3): string =>
  Math.abs(x) < 0.0005 ? '0' : x.toFixed(d).replace(/0+$/, '').replace(/\.$/, '');

export const fmtC = (a: C): string =>
  Math.abs(a.im) < 0.0005
    ? fmt(a.re)
    : `${fmt(a.re)}${a.im >= 0 ? '+' : ''}${fmt(a.im)}i`;

export const basis = (i: number, n: number): string => i.toString(2).padStart(n, '0');

export const bitAt = (i: number, q: number, n: number): number => (i >> (n - 1 - q)) & 1;
