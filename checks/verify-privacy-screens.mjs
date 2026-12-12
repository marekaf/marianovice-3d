import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { GARDEN } = require('../layout.js');
assert.ok(!GARDEN.elements.some(element => element.id === 'screenNorth'), 'Firepit seating stays open without a paravan');
const { SaunaModel } = require('../sauna-model.js');
const { PergolaModel } = require('../pergola-model.js');
const sauna = SaunaModel.build(GARDEN, 2.51);
const pergola = PergolaModel.build(GARDEN);
assert.deepEqual(sauna.privacyScreens.map(s => s.side), ['north', 'west']);
for (const screen of sauna.privacyScreens) {
  const wall = sauna.parts.find(p => p.name === screen.name);
  assert.ok(wall && !sauna.materials[wall.material].transmission);
  assert.ok(wall.position[2] - wall.size[2]/2 <= .1 && wall.position[2] + wall.size[2]/2 >= 2);
  const boards = sauna.parts.filter(p => p.name.startsWith('cladding_'+screen.side+'_'));
  assert.equal(boards.length, 24);
  assert.ok(boards.every(p => !sauna.materials[p.material].grain));
}
assert.deepEqual(pergola.privacyScreens, []);
assert.ok(!pergola.parts.some(p => p.name.startsWith('pergola_privacy')));
console.log('Sauna privacy coverage and open pergola');
