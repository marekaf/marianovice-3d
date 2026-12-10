import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
const require=createRequire(import.meta.url);
const {GARDEN}=require('../layout.js');
const {TERRAIN}=require('../terrain.js');
const {GreenhouseModel}=require('../greenhouse-model.js');
const element=id=>GARDEN.elements.find(e=>e.id===id);
const rect=id=>element(id).parts.find(p=>p.kind==='rect');
const west=rect('westTerrace'),strip=rect('westDrainageStrip'),court=rect('raisedBedsPad');
assert.equal(west.w,1);
assert(strip.w>=.5&&strip.w<=1);
assert(Math.abs(strip.x+strip.w-west.x)<1e-8);
assert(court.x+court.w<strip.x,'Productive court leaves room for the lowered strip and access');
assert.equal(element('westDrainageStrip').meta.grading.relativeLevel,-.1);
const greenhouse=rect('greenhouse');
assert.equal(greenhouse.w*greenhouse.d,4);
const model=GreenhouseModel.build(GARDEN,()=>100);
assert(Math.abs(model.floorHeight-(TERRAIN.houseFFLInternal+.5))<1e-8,'Greenhouse floor shares the west platform finish');
const pergola=rect('pergola');
assert(Math.abs(pergola.y+pergola.d-rect('garage').y)<1e-8);
assert(pergola.y>11.58,'Garage awning clears bedroom window sightline');
const drive=element('driveway'),apron=drive.meta.apron,garage=rect('garage');
assert.equal(apron.d,4);
assert(Math.abs(apron.y-garage.y-garage.d)<1e-8,'Level four-metre apron starts at the garage frontage');
const drivewayPoints=drive.parts.find(p=>p.kind==='polygon').points;
for(const y of [apron.y,apron.y+apron.d])assert(drivewayPoints.some(p=>Math.abs(p[0]-garage.x-garage.w)<1e-8&&Math.abs(p[1]-y)<1e-8),'Straight driveway connects to both apron corners at the garage east end');
const fire=element('firePit'),circle=fire.parts.find(p=>p.kind==='circle');
const {x,y,w,d}=pergola;
assert(Math.hypot(Math.max(x-circle.cx,0,circle.cx-x-w),Math.max(y-circle.cy,0,circle.cy-y-d))>circle.r,
  'Fire apron clears the dining court');
const fireFinish=fire.meta.grading.level+fire.meta.grading.surfaceOffset+.008;
assert(Math.abs(fireFinish-(TERRAIN.houseFFLInternal-.5))<1e-8,'Firepit apron retains its independent finished level');
if(existsSync(new URL('../docs/survey-terrain.js',import.meta.url))){
  const {site}=require('../grading-site.js').GradingSite.create({garden:GARDEN,terrain:TERRAIN,survey:require('../docs/survey-terrain.js').SURVEY_TERRAIN});
  for(let radius=0;radius<=circle.r+.001;radius+=.1)for(let i=0;i<72;i++){
    const angle=i*Math.PI/36,x=circle.cx+radius*Math.cos(angle),z=circle.cy+radius*Math.sin(angle);
    assert(Math.abs(site.height(x,z)-(fire.meta.grading.level+fire.meta.grading.fallX*(x-circle.cx)))<1e-8,'Ground follows the firepit crossfall');
  }
}
console.log('Grading layout: lowered west strip, smaller coordinated greenhouse, relocated beds and clear bedroom sightline pass');
