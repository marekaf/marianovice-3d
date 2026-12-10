import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
const require=createRequire(import.meta.url);
const {GARDEN}=require('../layout.js'),{TERRAIN}=require('../terrain.js');
const surveys=[undefined];
if(existsSync(new URL('../docs/survey-terrain.js',import.meta.url)))surveys.push(require('../docs/survey-terrain.js').SURVEY_TERRAIN);
for(const survey of surveys){
const {site}=require('../grading-site.js').GradingSite.create({garden:GARDEN,terrain:TERRAIN,survey});
assert.ok(!GARDEN.elements.some(e=>e.id==='pond'||e.id==='compactPondBorder'));
assert.ok(!site.spec.routeProfiles.some(route=>route.id==='Pond approach'));
assert.deepEqual(site.spec.crossingPads,[]);
}
