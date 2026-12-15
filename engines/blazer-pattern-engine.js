// blazer-pattern-engine.js — men's blazer. Same tailored-jacket block as the suit jacket (jacket-pattern-engine.js)
// with blazer styling: patch pockets, slightly narrower lapel, rounder front cutaway.
// Blazer and suit-jacket share one drafting block today; only these style parameters differ.

import { draftMensJacket } from './jacket-pattern-engine.js?v=0.5.0';

export const draftMensBlazer = (raw, options = {}) =>
  draftMensJacket(raw, { pocketStyle: 'patch', lapelWidth: 8.0, cutaway: 11.0, ...options }, 'mens-blazer');

export { draftWomensBlazer, draftWomensSuitJacket } from './jacket-pattern-engine.js?v=0.5.0';
