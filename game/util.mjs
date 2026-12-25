import { randomInt } from 'node:crypto';
export const rnd = n => randomInt(n);
export const pick = a => a[rnd(a.length)];
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const chance = p => Math.random() < p;
