import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
const require=createRequire(import.meta.url);
const {GARDEN}=require('../layout.js');
const {TERRAIN}=require('../terrain.js');
const {GradingSite}=require('../grading-site.js');
const {PergolaModel}=require('../pergola-model.js');
const {RaisedBedsModel}=require('../raised-beds-model.js');
const {GreenhouseModel}=require('../greenhouse-model.js');
const {FirepitModel}=require('../firepit-model.js');
const {HiddenBenchModel}=require('../hidden-bench-model.js');
const {GardenRouteModel}=require('../garden-route-model.js');
const surveyData=existsSync(new URL('../docs/survey-terrain.js',import.meta.url))?require('../docs/survey-terrain.js').SURVEY_TERRAIN:null;
const {site}=GradingSite.create({garden:GARDEN,terrain:TERRAIN,survey:surveyData});
const pergola=PergolaModel.build(GARDEN);
const beds=RaisedBedsModel.build(GARDEN,{surfaceHeight:site.routeHeight,groundHeight:site.height,court:site.spec.productiveCourt});
const greenhouse=GreenhouseModel.build(GARDEN,site.baseHeight,{floorHeight:site.spec.productiveCourt.greenhouseFinish});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const fire=FirepitModel.build(GARDEN,site.height);
near(pergola.floorHeight,TERRAIN.houseFFLInternal-.5);
near(site.height(22,14),2.345);
near(site.routeHeight(22,14),2.465);
const fireFinish=TERRAIN.houseFFLInternal-.5;
near(fire.floorHeight+.008,fireFinish);
for(const v of fire.parts.find(p=>p.name==='gravel_apron').vertices.slice(65))near(v[2]+fire.floorHeight,fireFinish-.015*(v[0]-31.5));
for(const p of site.spec.finishPads.filter(p=>p.x1<11))assert(site.height((p.x0+p.x1)/2,(p.z0+p.z1)/2)<=p.finish-.04,'Soil stays below the terrace and sauna finish');
const bench=HiddenBenchModel.build(GARDEN,site.height);
for(const foot of bench.feet)for(const [x,z,y]of foot.bottomCorners){near(bench.floorHeight+y,site.height(x,z));assert(y<0,'Rigid bench rests above graded leveling pads');}
near(greenhouse.floorHeight,TERRAIN.houseFFLInternal+.5);
for(const bed of beds.beds){
  const expected=TERRAIN.houseFFLInternal+.5;
  near(bed.floorHeight,expected);
  const soil=beds.parts.find(part=>part.name===`${bed.id}_soil`);
  near(soil.position[2]+soil.size[2]/2+beds.floorHeight,expected+.53);
}
let minFill=Infinity,maxFill=-Infinity;
for(let x=25;x<=36.5;x+=.5)for(let z=1.5;z<=10.5;z+=.5) {
  const fill=site.height(x,z)-site.baseHeight(x,z);minFill=Math.min(minFill,fill);maxFill=Math.max(maxFill,fill);
  const h=site.height(x,z);near(h,site.height(x+1e-9,z));
}
console.log(JSON.stringify({gatheringFinished:pergola.floorHeight,houseFinished:site.spec.deckTop,gatheringFillRange:[minFill,maxFill],routeChecks:'pass'}));
assert.equal(site.spec.gatheringPads.length,2,'Only independent pergola and circular fire pads remain');
assert.equal(site.spec.gatheringPads[1].radius,4);
assert(Number.isFinite(minFill)&&Number.isFinite(maxFill),'Northern gathering cut and fill remain measurable');
