import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runPythonJson} from '../scripts/python-json.mjs';

const require = createRequire(import.meta.url);
const {GARDEN} = require('../layout.js');
const {TERRAIN} = require('../terrain.js');
const {GradingSite} = require('../grading-site.js');
const survey = existsSync('docs/survey-terrain.js') ? require('../docs/survey-terrain.js').SURVEY_TERRAIN : undefined;
const {site} = GradingSite.create({garden: GARDEN, terrain: TERRAIN, survey});
const points = [];
function elevation(x, z) {
  points.push([x, z]);
  return TERRAIN.bpv(site.height(x, z));
}

for (let column = 0; column <= 24; column++) {
  const x = 10.48 + 10.8 * column / 24;
  for (const z of [7.18, 7.13, 7, 6.5, 6, 5.5, 5, 4.5]) {
    assert.ok(Math.abs(elevation(x, z) - (396.85 + .02 * (z - 7.18))) < 1e-8, `North crossfall at ${x},${z}`);
  }
}

for (const z of [7.18, 8, 10, 11.5, 11.58]) {
  for (let column = 0; column <= 23; column++) {
    const x = 21.28 + column / 10;
    assert.ok(Math.abs(elevation(x, z) - (396.85 - .02 * (x - 21.28))) < 1e-8, `East crossfall at ${x},${z}`);
  }
}

const outlet = site.spec.northBand.x0;
const band=site.spec.northBand;
const path = [[8.98, 8], [8.98, 7.13], [outlet, 7.13],
  [outlet,band.outletDiagonal-outlet],[band.outletEastX,band.outletDiagonal-band.outletEastX],[band.outletEastX,2]];
const slabs = GARDEN.elements.find(e => e.id === 'saunaPath').parts.filter(p => p.role === 'steppingSlab');
function insideSlab(p,x,z) {
  return p.points.every(([ax,az],i)=>{
    const [bx,bz]=p.points[(i+1)%p.points.length];
    return (bx-ax)*(z-az)-(bz-az)*(x-ax)>=0;
  });
}
let previous = elevation(...path[0]);
for (let segment = 1; segment < path.length; segment++) {
  const [a, b] = path.slice(segment - 1, segment + 1);
  const samples = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .01);
  for (let i = 1; i <= samples; i++) {
    const x = a[0] + (b[0] - a[0]) * i / samples, z = a[1] + (b[1] - a[1]) * i / samples;
    assert.ok(!slabs.some(p=>insideSlab(p,x,z)), `Outlet intersects concrete at ${x},${z}`);
    const level = elevation(x, z);
    assert.ok(level <= previous + 1e-8, `Reverse fall at ${x},${z}`);
    previous = level;
  }
}
const fire = GARDEN.elements.find(e => e.id === 'firePit');
const circle = fire.parts.find(p => p.kind === 'circle');
const centerLevel = elevation(circle.cx, circle.cy);
for (let sector = 0; sector < 8; sector++) {
  const angle = sector * Math.PI / 4;
  for (let i = 1; i <= 40; i++) {
    const radius = circle.r * i / 40;
    const dx = radius * Math.cos(angle);
    const level = elevation(circle.cx + dx, circle.cy + radius * Math.sin(angle));
    assert.ok(Math.abs(level - (centerLevel - .015 * dx)) < 1e-8, 'Firepit eastward crossfall');
  }
}
let eastLevel = elevation(circle.cx + circle.r, circle.cy);
for (let i = 1; i <= 50; i++) {
  const level = elevation(circle.cx + circle.r + i / 100, circle.cy);
  assert.ok(level <= eastLevel + 1e-8, 'Firepit outlet falls into east garden');
  eastLevel = level;
}
const fireModel = require('../firepit-model.js').FirepitModel.build(GARDEN, site.height);
const apron = fireModel.parts.find(p => p.name === 'gravel_apron');
const top = apron.vertices.slice(apron.vertices.length / 2);
for (const [x, z, y] of top) {
  const finish = TERRAIN.bpv(y + fireModel.floorHeight);
  const expected = centerLevel + fire.meta.grading.surfaceOffset + .008 - .015 * (x - circle.cx);
  assert.ok(Math.abs(finish - expected) < 1e-8, `Finished mlat at ${x},${z}`);
}
const dining = GARDEN.elements.find(e => e.id === 'diningSteps');
const deck = GARDEN.elements.find(e => e.id === 'eastTerrace').parts.find(p => p.kind === 'rect');
const run = dining.parts.find(p => !p.role);
assert.ok(Math.abs(run.x-deck.x-deck.w) < 1e-8);
assert.ok(Math.abs(TERRAIN.bpv(site.spec.deckTop)-dining.meta.topBpv) < 1e-8);
assert.ok(!dining.parts.some(p => p.role === 'cheekWall'));
for (const end of [run.y,run.y+run.d]) {
  for (let i=0;i<28;i++) {
    const offset=(i+.5)*run.w/28;
    const tread=dining.meta.topBpv-Math.floor(offset/dining.meta.going)*dining.meta.rise;
    assert.ok(elevation(run.x+offset,end) < tread-.015, 'Gravel below the timber ends');
  }
}
const diningLanding = site.spec.diningLanding;
for (let i=0;i<=24;i++) {
  const x = diningLanding.x0 + (diningLanding.x1-diningLanding.x0)*i/24;
  for (const z of [diningLanding.z0+.1,(diningLanding.z0+diningLanding.z1)/2,diningLanding.z1-.1]) {
    assert.ok(Math.abs(elevation(x,z)-396.485)<1e-8, 'Gravel landing connects the dining steps to the pergola');
  }
}
for (const bank of site.spec.atriumBanks) {
  for (let i=0;i<=40;i++) {
    const z=bank.z0+(bank.z1-bank.z0)*i/40;
    for (const setback of [0,.10,.35,.60]) {
      assert.ok(Math.abs(elevation(bank.x0-setback,z)-397.5)<1e-8, 'Upper garden reaches the atrium retaining edge');
    }
  }
}
const mirror = runPythonJson('from blender.site_terrain import height\nimport json,sys\ns,p=json.load(sys.stdin)\nprint(json.dumps([height(s,*v) for v in p]))', [site.spec, points]);
points.forEach(([x, z], i) => assert.ok(Math.abs(mirror[i] - site.height(x, z)) < 1e-8, `Python terrain at ${x},${z}`));
console.log(`Garden drainage profiles and Python parity passed at ${points.length} points.`);
