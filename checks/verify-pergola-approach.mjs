import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {GARDEN} = require('../layout.js');
const {TERRAIN} = require('../terrain.js');
const {OakStepsModel} = require('../oak-steps-model.js');
const {PergolaModel} = require('../pergola-model.js');
const steps = OakStepsModel.build(GARDEN,TERRAIN.houseFFLInternal,'diningSteps');
const deck = GARDEN.elements.find(e=>e.id==='eastTerrace').parts.find(p=>p.kind==='rect');
const landing = GARDEN.elements.find(e=>e.id==='diningSteps').parts.find(p=>p.role==='circulation');
const paving = GARDEN.elements.find(e=>e.id==='pergola').parts.find(p=>p.role==='paving');
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-8);
assert.equal(steps.parts.length,2);
const [low,high] = steps.parts;
for (const tread of steps.parts) {
  assert.equal(tread.material,'oak');
  close(tread.size[0],.70);
  close(tread.size[1],3.90);
}
close(high.position[0]-high.size[0]/2,deck.x+deck.w);
close(high.position[2]+high.size[2]/2+steps.floorHeight,TERRAIN.houseFFLInternal);
close(high.size[2]-low.size[2],.25);
close(low.position[0]+low.size[0]/2,landing.x);
close(landing.x+landing.w,paving.x);
close(steps.floorHeight,PergolaModel.build(GARDEN).floorHeight);
