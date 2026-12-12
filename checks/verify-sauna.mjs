import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { GARDEN } = require('../layout.js');
const { TERRAIN } = require('../terrain.js');
const { SaunaModel } = require('../sauna-model.js');
const { GradingSite } = require('../grading-site.js');
const { site } = GradingSite.create({garden:GARDEN,terrain:TERRAIN});
const model = SaunaModel.build(GARDEN, site.spec.saunaFinish);
const parts = new Map(model.parts.map(p => [p.name, p]));
const rect = id => GARDEN.elements.find(e => e.id === id).parts.find(p => p.kind === 'rect');
const sauna = rect('sauna');
const top = p => p.position[2] + p.size[2] / 2;
const bottom = p => p.position[2] - p.size[2] / 2;
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} != ${b}`);
const bounds = p => ({ min: p.position.map((v, i) => v - p.size[i] / 2), max: p.position.map((v, i) => v + p.size[i] / 2) });
const overlaps = (a, b) => a.min.every((v, i) => Math.min(a.max[i], b.max[i]) - Math.max(v, b.min[i]) > 0.001);

assert.equal(parts.size, model.parts.length, 'Part names must be unique');
assert.deepEqual(model, SaunaModel.build(GARDEN, site.spec.saunaFinish), 'Geometry must be repeatable');
near(model.floorHeight, site.spec.deckTop + .5);
assert.ok(!model.parts.some(p => /^entry_(step|tread)/.test(p.name)), 'House-to-sauna route must not contain stairs');
for (const r of GARDEN.elements.filter(e => ['sauna', 'saunaStore', 'saunaPath'].includes(e.id)).flatMap(e => e.parts.filter(p => p.kind === 'rect'))) {
  for (let x = r.x; x <= r.x + r.w; x += 0.1) for (let z = r.y; z <= r.y + r.d; z += 0.1)
    assert.ok(site.height(x, z) <= site.routeHeight(x,z) - 0.1 + 1e-8, 'Soil must stay below sauna decks and graded approach');
}
for (const part of model.parts) {
  assert.ok(['N', 'S', 'E', 'W', 'floor', 'roof', 'furniture', 'outdoor'].includes(part.category), `${part.name}: missing cutaway owner`);
  assert.ok(model.materials[part.material], `${part.name}: missing material`);
  assert.ok([...part.position || [], ...part.size || [], ...part.vertices?.flat() || [], ...part.profile?.flat() || []].every(Number.isFinite));
  if (part.size) assert.ok(part.size.every(v => v > 0), `${part.name}: degenerate geometry`);
}
const store = rect('saunaStore');
const roof = parts.get('shared_roof');
near(roof.vertices[1][0]-roof.vertices[0][0], 4.425);
near(roof.vertices[2][1]-roof.vertices[0][1], 2.41);
near(roof.vertices[0][2]-roof.vertices[2][2], .0482);
for (const vertex of parts.get('roof_packing').vertices.slice(0, 4)) near(vertex[2],top(parts.get('sauna_ceiling')));
assert.equal(SaunaModel.roofFootprints(GARDEN).length, 1, 'The whole construction has one roof');
assert.ok(!model.parts.some(p => /^(log_|shelter_|tub_)/.test(p.name)));
near(bottom(parts.get('sauna_ceiling')), 2.4);
for (const part of model.parts.filter(p => !/^(landing_|concrete_stepping_slab_)/.test(p.name))) {
  const points = part.vertices || (part.size ? [bounds(part).min, bounds(part).max] : part.profile
    ? part.profile.flatMap(([r, z]) => [[part.position[0] - r, part.position[1] - r, z], [part.position[0] + r, part.position[1] + r, z]])
    : [[part.position[0] - part.radiusTop, part.position[1] - part.radiusTop], [part.position[0] + part.radiusTop, part.position[1] + part.radiusTop]]);
  for (const [px, py] of points) assert.ok(px >= store.x - 1e-9 && px <= sauna.x + sauna.w + 1e-9 && py >= sauna.y - 1e-9 && py <= sauna.y + sauna.d + 1e-9,
    `${part.name} leaves the 4.425 × 2.41 m construction`);
}
near(model.rooms.hall.w, 0.85);
near(model.rooms.store.w, 1.535);
near(model.rooms.store.d, 2.154);
near(model.rooms.sauna.w, 1.506);
near(model.rooms.sauna.d, 2.09);
near(parts.get('bench_upper_slat_0').size[1], 2);
const hallBenchBounds = { min: [model.hallBench.x,model.hallBench.y,0], max: [model.hallBench.x+model.hallBench.w,model.hallBench.y+model.hallBench.d,.9] };
near(model.hallBench.w,model.rooms.hall.w);
near(model.hallBench.d,.45);
assert.equal(model.benchSurfaces.length,2);
for (const bench of model.benchSurfaces) { near(bench.d,2); near(bench.w,.6); }
near(model.benchSurfaces[0].height-model.benchSurfaces[1].height,.43);
near(model.benchSurfaces[0].x-model.benchSurfaces[1].x,.4);
assert.ok(model.parts.filter(p=>p.name.startsWith('hall_partition')).every(p=>p.material==='interior_y'));
assert.ok(!model.parts.some(p=>p.name.startsWith('hall_')&&p.material==='glass'));
const lowerSurface = model.benchSurfaces.find(b=>b.name==='lower');
const lowerBenchBounds = { min:[lowerSurface.x,lowerSurface.y,.39], max:[lowerSurface.x+lowerSurface.w,lowerSurface.y+lowerSurface.d,.43] };
assert.ok(!overlaps(lowerBenchBounds,bounds(parts.get('heater_body'))),'Heater clears the lower tier');
for(const tier of ['upper','lower']) {
  const slats=model.parts.filter(p=>p.name.startsWith(`bench_${tier}_slat_`));
  near(Math.max(...slats.map(p=>bounds(p).max[1]))-Math.min(...slats.map(p=>bounds(p).min[1])),2);
  assert.ok(slats.every(p=>bounds(p).min[0]>=model.rooms.sauna.x&&bounds(p).max[0]<=model.rooms.sauna.x+model.rooms.sauna.w));
}
for (const swing of model.doorSwings) {
  const [xx, yy, width, depth] = swing.bounds;
  if (swing.name === 'sauna_door') assert.ok(xx >= model.rooms.hall.x - 1e-9 && xx + width <= model.rooms.hall.x + model.rooms.hall.w + 0.04 + 1e-9);
  assert.ok(!overlaps({ min: [xx, yy, 0.01], max: [xx + width, yy + depth, 2.05] }, hallBenchBounds), 'Hall bench obstructs a door swing');
}
assert.deepEqual(model.parts.filter(p=>p.material==='glass').map(p=>p.name),['sauna_door_glass']);
assert.deepEqual(model.openings.map(o=>[o.name,o.side]),[['store_door','south'],['entrance','south'],['sauna_door','west']]);
for (const opening of model.openings) {
  const front = opening.side === 'south';
  near(opening.to-opening.from, front ? .8 : .67);
  const aperture = front
    ? {min:[opening.from,opening.y-.128,0],max:[opening.to,opening.y,opening.top]}
    : {min:[opening.x,opening.from,0],max:[opening.x+.139,opening.to,opening.top]};
  for (const part of model.parts.filter(p => p.type === 'box' && /^(wall_|cladding_|hall_partition|store_partition)/.test(p.name)))
    assert.ok(!overlaps(aperture, bounds(part)), `${part.name} obstructs ${opening.name}`);
}
assert.ok(!GARDEN.elements.some(e => e.id === 'softub'));
const [storage, entry] = model.doorSwings;
assert.ok(storage.bounds[0]+storage.bounds[2]<entry.bounds[0]);
for(const swing of [storage,entry]){
  near(swing.bounds[1],sauna.y+sauna.d);
  assert.ok(swing.bounds[3] <= rect('saunaPath').d);
}
near(top(parts.get('bench_light')), bottom(parts.get('bench_upper_slat_0')));
near(top(parts.get('heater_foot_0')), bottom(parts.get('heater_body')));
near(bottom(parts.get('heater_foot_0')), top(parts.get('heater_hearth')));
near(top(parts.get('bench_lower_leg_0_0')), bottom(parts.get('bench_lower_support_0')));
console.log(`Sauna: ${model.parts.length} parts; one 4.425 × 2.41 m roof, timber hall/bench, two stepped 2m benches, separate storage and hall entrances`);

const {GradingZones}=require('../grading-zones.js');

const facility=[rect('sauna'),rect('saunaStore')];
near(Math.max(...facility.map(p=>p.x+p.w))-Math.min(...facility.map(p=>p.x)),4.425);
near(Math.max(...facility.map(p=>p.y+p.d))-Math.min(...facility.map(p=>p.y)),2.41);
if(existsSync(new URL('../docs/fence-survey.js',import.meta.url))) {
const {FENCE_SURVEY}=require('../docs/fence-survey.js');
const gap=GradingZones.create(GARDEN).dimensions.find(d=>d.id==='saunaFenceGap');
assert.equal(gap.value,'2,01 m');
assert(Math.hypot(gap.from[0]-gap.to[0],gap.from[1]-gap.to[1])>=2,'The entire roof clears the measured fence');
assert(FENCE_SURVEY.segments.some(s=>{const [a,b]=[s.start,s.end];return Math.abs(Math.hypot(gap.to[0]-a[0],gap.to[1]-a[1])+Math.hypot(gap.to[0]-b[0],gap.to[1]-b[1])-Math.hypot(a[0]-b[0],a[1]-b[1]))<1e-9;}),'Clearance endpoint lies on an actual measured fence segment');
for(const p of SaunaModel.roofFootprints(GARDEN))for(const point of p)for(const segment of FENCE_SURVEY.segments){
  const [a,b]=[segment.start,segment.end],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dz)/(dx*dx+dz*dz)));
  assert(Math.hypot(point[0]-a[0]-t*dx,point[1]-a[1]-t*dz)>=2-1e-9,'Every sauna and store roof corner clears the fixed fence');
}
const moved=structuredClone(GARDEN);
for(const id of ['sauna','saunaStore'])for(const p of moved.elements.find(e=>e.id===id).parts)if(p.y!==undefined)p.y+=.1;
const movedGap=GradingZones.create(moved).dimensions.find(d=>d.id==='saunaFenceGap');
assert(Math.hypot(movedGap.from[0]-movedGap.to[0],movedGap.from[1]-movedGap.to[1])>2.09,'Dimension follows model geometry rather than a fixed2m label');

}
