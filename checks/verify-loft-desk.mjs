import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {loftInteriorModel} from '../docs/loft-interior.js';
const {HOUSE_LOFT:data}=createRequire(import.meta.url)('../house-interior.js'),model=loftInteriorModel(data);
assert(!model.parts.some(p=>p.name.startsWith('sim_')));
assert(!model.footprints.some(p=>p.name==='Sim rig'));
for(const name of ['desk_top','desk_monitor_body','desk_dock','desk_chair_seat'])assert(model.parts.some(p=>p.name===name));
const desk=model.footprints.find(p=>p.name==='PC desk');
assert(desk.provisional);
const overlap=(a,b)=>a.x0<b.x1&&a.x1>b.x0&&a.z0<b.z1&&a.z1>b.z0;
for(const item of model.footprints.filter(p=>p!==desk))assert(!overlap(desk,item),item.name);
for(const wall of [...data.extWalls,...data.intWalls]){
  const b={x0:wall.a[0],x1:wall.b[0],z0:wall.a[1],z1:wall.b[1]};
  assert(!overlap(desk,b),wall.id);
}
assert(model.parts.some(p=>p.name==='rack_pullup_bar')&&model.parts.some(p=>p.name==='trainer_motor'));
console.log('Loft has a provisional PC desk and no duplicate racing cockpit; gym remains');
