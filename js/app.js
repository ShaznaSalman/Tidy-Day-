/* Tidy Day: the pages and everything you can click. */
import { createStore } from './store.js';
import { createSync } from './sync.js';
import { cloud } from './cloud.js';
import * as P from './plan.js';
import { art, artName, ARTS, buddy, BUDDIES, DECO, shine, dust } from './art.js';
import { ROOMS, COLORS, SIZES, ideaToChore } from './ideas.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = createStore(localStorage);
const sync = createSync({ store, cloud, onStatus: () => { drawTop(); if (view() === 'home') draw() } });
const ui = { who: 'all', week: 0, room: 'all', setup: null, ideas: false, mail: '', busy: false };
const color = c => COLORS.includes(c) ? c : COLORS[0];

