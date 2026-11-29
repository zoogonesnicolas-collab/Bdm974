import { test } from 'node:test';
import assert from 'node:assert/strict';
import { windRelation, offset, distance, angleDiff } from '../src/lib/geo';
import { sunTimes, moon } from '../src/lib/sun';
import { assess, favorableWindows } from '../src/lib/conditions';
import type { Spot } from '../src/lib/spots';

const butor: Spot = { key: 'butor', name: 'Le Butor', town: 'Saint-Denis', lat: -20.8725, lon: 55.443, sea: 0, type: 'galets' };
const H = 3600000;
const hour = (t: number, ws: number, wd: number, hs = 1, tp = 9) => ({ t, ws, wg: ws + 8, wd, rain: 0, hs, tp, src: 'AROME' as const, corrected: false });

test('orientation du vent par rapport à la côte', () => {
  assert.equal(windRelation(0, 0), 'mer');        // vent du nord sur une côte nord = vent de mer
  assert.equal(windRelation(180, 0), 'terre');
  assert.equal(windRelation(90, 0), 'travers');
  assert.equal(windRelation(130, 0), 'travers-terre');
  assert.equal(angleDiff(350, 10), 20);
});

test('géodésie', () => {
  const p = offset(-21, 55.5, 90, 1200);
  assert.ok(Math.abs(distance({ lat: -21, lon: 55.5 }, p) - 1200) < 1);
});

test('soleil à Saint-Denis fin novembre (lever ~05:10, coucher ~18:40 heure locale)', () => {
  const s = sunTimes(new Date(Date.UTC(2026, 10, 29, 12)), -20.88, 55.45);
  const loc = (t: number) => new Date(t + 4 * H).getUTCHours() + new Date(t + 4 * H).getUTCMinutes() / 60;
  assert.ok(loc(s.rise) > 4.8 && loc(s.rise) < 5.6, 'lever ' + loc(s.rise));
  assert.ok(loc(s.set) > 18.3 && loc(s.set) < 19.1, 'coucher ' + loc(s.set));
});

test('lune : pleine lune le 24/11/2026', () => {
  assert.equal(moon(Date.UTC(2026, 10, 24, 12)).name, 'Pleine lune');
});

test('verdicts', () => {
  const dawn = sunTimes(new Date(Date.UTC(2026, 10, 29, 12)), butor.lat, butor.lon).rise;
  assert.equal(assess(hour(dawn, 10, 180), butor, 'surf', 0).verdict, 'favorable');        // vent faible de terre à l'aube
  assert.equal(assess(hour(dawn, 26, 0), butor, 'surf', 0).verdict, 'defavorable');        // vent de mer fort
  assert.equal(assess(hour(dawn, 10, 180, 3.5, 15), butor, 'surf', 0).verdict, 'dangereux');
  assert.equal(assess(hour(dawn, 10, 180), { ...butor, forbidden: true }, 'surf', 0).verdict, 'interdit');
  const night = dawn - 4 * H;
  assert.equal(assess(hour(night, 8, 180), { ...butor, rnmr: true }, 'surf', 0).verdict, 'interdit');
  assert.notEqual(assess(hour(night, 8, 180), butor, 'traine', 0).verdict, 'favorable');   // leurre de nuit
});

test('fenêtres favorables regroupées', () => {
  const dawn = sunTimes(new Date(Date.UTC(2026, 10, 29, 12)), butor.lat, butor.lon).rise;
  const hrs = Array.from({ length: 6 }, (_, i) => hour(dawn - 2 * H + i * H, 8, 180));
  const w = favorableWindows(hrs, butor, 'surf');
  assert.ok(w.length >= 1 && w[0].end > w[0].start);
});
