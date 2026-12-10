import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {runPythonJson} from '../scripts/python-json.mjs';
const require=createRequire(import.meta.url);
const {GARDEN}=require('../layout.js'),{TERRAIN}=require('../terrain.js'),{GradingSite}=require('../grading-site.js');
const survey=existsSync('docs/survey-terrain.js')?require('../docs/survey-terrain.js').SURVEY_TERRAIN:undefined;
const {site}=GradingSite.create({garden:GARDEN,terrain:TERRAIN,survey});
const strip=GARDEN.elements.find(e=>e.id==='westDrainageStrip').parts.find(p=>p.kind==='rect');
const level=TERRAIN.houseFFLInternal-.1,checks=[];
const stripLevel=z=>level+.05*Math.max(0,Math.min(1,(z-7.18)/9.75));
const landing=site.spec.atriumLanding;
for(let z=8;z<=26;z+=.05){
  for(const x of [strip.x,strip.x+.15,strip.x+.3]){
    if(z<landing.z0-.25||z>landing.z1+.25)
      assert(Math.abs(site.height(x,z)-stripLevel(z))<.001,`Strip fall at ${x},${z}`);
    else if(z>=landing.z0&&z<=landing.z1)
      assert(Math.abs(site.height(x,z)-landing.level)<1e-8,'Oak steps meet the swale landing');
    checks.push([x,z]);
  }
}
assert.deepEqual(site.spec.crossingPads,[]);
const drainage=GARDEN.elements.find(e=>e.id==='westDrainageStrip');
const terrace=GARDEN.elements.find(e=>e.id==='westTerrace').parts.find(p=>p.kind==='rect');
const north=drainage.parts[1],south=drainage.parts[2];
assert.equal(north.y+north.d,terrace.y);
assert.equal(south.y,terrace.y+terrace.d);
assert.equal(south.x,terrace.x);
assert.equal(south.w,terrace.w);
assert.equal(strip.y+strip.d,south.y+south.d);
for(const arm of [north,south])for(let iz=0;iz<=30;iz++){
  const z=arm.y+arm.d*iz/30;
  for(let ix=0;ix<=590;ix++){
    const x=9.48+11.8*ix/590,h=site.height(x,z);
    assert(Number.isFinite(h),'Each return has a finite graded surface');checks.push([x,z]);
    for(const [dx,dz]of[[1e-7,0],[0,1e-7]])assert(Math.abs(site.height(x+dx,z+dz)-h)<1e-6,'Return joins are continuous');
  }
}
const result=runPythonJson('import json,sys\nfrom blender.site_terrain import height\ndata=json.load(sys.stdin)\nprint(json.dumps([height(data["spec"],x,z) for x,z in data["points"]]))',{spec:site.spec,points:checks},{timeout:90000});
for(let i=0;i<checks.length;i++)assert(Math.abs(result[i]-site.height(...checks[i]))<1e-9,'Python and browser terrain agree');
