import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {GARDEN} = require('../layout.js');
const {PergolaModel} = require('../pergola-model.js');
const {mount} = PergolaModel.build(GARDEN);
let previousReach = 0;
for (const extension of [0, .25, .5, .75, 1]) {
  const parts = PergolaModel.awningParts(mount, extension);
  const canvas = parts.find(p => p.name === 'awning_canvas');
  const reach = canvas.start[1] - canvas.end[1];
  assert.ok(reach > previousReach);
  previousReach = reach;
  for (const side of [1, -1]) {
    const upper = parts.find(p => p.name === 'upper_arm_' + side);
    const forearm = parts.find(p => p.name === 'forearm_' + side);
    assert.deepEqual(upper.end, forearm.start);
    for (const arm of [upper, forearm]) {
      const length = Math.hypot(...arm.end.map((value, i) => value - arm.start[i]));
      assert.ok(Math.abs(length - mount.reach * .52) < 1e-8);
    }
    assert.equal(forearm.end[1], canvas.end[1]);
  }
}
assert.ok(Math.abs(previousReach - mount.reach) < 1e-8);
