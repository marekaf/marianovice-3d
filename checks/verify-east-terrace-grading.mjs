import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {runPythonJson} from '../scripts/python-json.mjs';

const require=createRequire(import.meta.url);
const {GARDEN}=require('../layout.js'),{TERRAIN}=require('../terrain.js');
const {GradingSite}=require('../grading-site.js'),{SURVEY_TERRAIN}=require('../docs/survey-terrain.js');
const {createGradingData}=require('../grading-data.js');
const {TerraceDeckModel}=require('../terrace-deck-model.js');
const {GardenRouteModel}=require('../garden-route-model.js');
const create=garden=>GradingSite.create({garden,terrain:TERRAIN,survey:SURVEY_TERRAIN}).site;
const combinedSite=create(GARDEN),apronGarden=structuredClone(GARDEN);
delete apronGarden.elements.find(e=>e.id==='eastTerrace').meta.retainedSoil;
const previousGarden=structuredClone(apronGarden);
delete previousGarden.gradingPlan.eastTerraceApron;
const previous=create(previousGarden);
const {site,survey}=GradingSite.create({garden:apronGarden,terrain:TERRAIN,survey:SURVEY_TERRAIN});
const near=(actual,expected,label)=>assert(Math.abs(actual-expected)<1e-7,`${label}: ${actual} != ${expected}`);
const bpv=(x,z)=>TERRAIN.bpv(site.height(x,z));
const apron=site.spec.protectedPads.find(p=>p.id==='east-terrace-apron');
assert(apron&&!('finish' in apron),'The apron is terrain, not an extension of the finished deck');
near(apron.x0,23.58,'Apron begins at the deck edge');
near(apron.x1-apron.x0,1,'One metre apron');
assert.deepEqual([apron.z0,apron.z1],[11.58,19.23],'Apron follows only the east-facing deck edge');
assert.deepEqual(site.spec.finishPads,previous.spec.finishPads,'Deck dimensions and finish levels stay fixed');
assert.deepEqual(site.spec.carportSurface,previous.spec.carportSurface,'Carport surface stays fixed');
assert.deepEqual(site.spec.drainageStrips,previous.spec.drainageStrips,'Drainage controls stay fixed');
const deck=TerraceDeckModel.build(GARDEN,site.spec.deckTop,site.height);
const board=deck.parts.find(p=>p.name.startsWith('eastTerrace_0_board_'));
const boardTop=deck.floorHeight+board.position[2]+board.size[2]/2;
near(apron.level,boardTop,'Soil apron aligns with the actual top of the terrace boards');
const frontage=GARDEN.elements.find(e=>e.id==='terraceFrontage');
assert.equal(frontage.meta.palette,'bedTerrace','Relocated bed keeps its planting palette');
for(const polygon of frontage.parts.filter(p=>p.kind==='polygon')) {
  for(let triangle=1;triangle<polygon.points.length-1;triangle++)for(let u=0;u<=30;u++)for(let v=0;v<=30-u;v++) {
    const a=polygon.points[0],b=polygon.points[triangle],c=polygon.points[triangle+1];
    const x=a[0]+(b[0]-a[0])*u/30+(c[0]-a[0])*v/30,z=a[1]+(b[1]-a[1])*u/30+(c[1]-a[1])*v/30;
    assert(x>=apron.x0-1e-8&&x<=apron.x1+1e-8,'Entire planting bed stays within the one-metre apron');
    assert(z<combinedSite.spec.diningBank.z0,'Planting stays clear of the oak flight');
    assert(GardenRouteModel.distance(GARDEN.gardenRoutes,x,z)>=.4-1e-8,'Bed stays clear of the northern approach and southern pond path');
  }
}

const data=createGradingData({garden:GARDEN,terrain:TERRAIN,site,survey});
const section=data.sections.find(s=>s.id==='east-terrace-bank');
for(const sample of section.samples)near(sample.proposed,site.height(sample.x,sample.z),'Report uses the rendered soil surface');
const spot=data.points.find(p=>p.id==='eastTerraceApron');
assert(!('finished' in spot),'Apron spot is soil, not a finished deck level');
for(const segment of site.spec.fixedFences.segments)for(let i=0;i<=10;i++) {
  const point=segment.start.map((v,j)=>v+(segment.end[j]-v)*i/10);
  near(site.height(...point),previous.height(...point),'Survey boundary remains unchanged');
}

const points=[];
for(let x=23.3;x<=26.3;x+=.13)for(let z=11.3;z<=19.6;z+=.23)points.push([x,z]);
for(const x of [23.58,24.58,26.08])for(const z of [11.58,13,15,18.3,19.23,19.4]) {
  points.push([x,z]);
  for(const [dx,dz] of [[1e-6,0],...(x===23.58?[]:[[-1e-6,0]]),[0,1e-6],[0,-1e-6]])assert(Math.abs(site.height(x+dx,z+dz)-site.height(x,z))<1e-5,'Apron and bank junctions remain continuous');
}
const python=runPythonJson('from blender.site_terrain import height, route_height\nimport json,sys\np=json.load(sys.stdin)\nprint(json.dumps([[height(p["spec"],*v),route_height(p["spec"],*v)] for v in p["points"]]))',{spec:site.spec,points});
python.forEach(([h,r],i)=>{near(h,site.height(...points[i]),'Browser and Blender terrain parity');near(r,site.routeHeight(...points[i]),'Browser and Blender walking parity');});
console.log(`East terrace: 1 m soil apron, bank 48% to 40%, preserved end junctions and ${points.length} Blender comparisons`);
