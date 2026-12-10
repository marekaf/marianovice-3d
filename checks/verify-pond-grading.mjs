import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {runPythonJson} from '../scripts/python-json.mjs';
const require=createRequire(import.meta.url);
const {GARDEN}=require('../layout.js'),{TERRAIN}=require('../terrain.js');
const {GradingSite}=require('../grading-site.js');
const {SiteTerrain}=require('../site-terrain.js');
const survey=existsSync('docs/survey-terrain.js')?require('../docs/survey-terrain.js').SURVEY_TERRAIN:{points:[[-10,-10,4],[60,-10,1],[60,50,2],[-10,50,5]]};
const {site}=GradingSite.create({garden:GARDEN,terrain:TERRAIN,survey});
assert.equal(site.spec.pond,null);
const points=[];
for(let z=15.2;z<=16.8;z+=.1)for(let x=28.8;x<=31.2;x+=.1){
  assert(Math.abs(site.height(x,z)-site.spec.diningPaving.level)<1e-8,'Former pond has continuous dining court grading');
  points.push([x,z]);
}
for(let x=33.9;x<=39;x+=.025)for(const z of [11.3,17.21,17.8,18.39])points.push([x,z]);
const heights=runPythonJson('import json,sys; from blender.site_terrain import height; d=json.load(sys.stdin); print(json.dumps([height(d["spec"],*p) for p in d["points"]]))',{spec:site.spec,points});
points.forEach((p,i)=>assert(Math.abs(heights[i]-site.height(...p))<1e-10,'Pond and C agree in both terrain renderers'));
