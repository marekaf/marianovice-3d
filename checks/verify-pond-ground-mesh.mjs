import assert from 'node:assert/strict';
import {createMeshHeightQuery} from '../mesh-height-query.js';
import * as THREE from 'three';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {levelCircularGround,gradingGroundBoundaries,refinePlateauGround,refinePlateauGroundAsync,gradingGroundRefinement} from '../circular-pad-ground.js';
const require=createRequire(import.meta.url),{GARDEN}=require('../layout.js'),{TERRAIN}=require('../terrain.js'),{GradingSite}=require('../grading-site.js');
const survey=existsSync('docs/survey-terrain.js')?require('../docs/survey-terrain.js').SURVEY_TERRAIN:{points:[[-10,-10,4],[60,-10,1],[60,50,2],[-10,50,5]]};
const {site}=GradingSite.create({garden:GARDEN,terrain:TERRAIN,survey});
const ground=new THREE.PlaneGeometry(24,24,35,35);ground.rotateX(-Math.PI/2);ground.translate(30,0,11);
const position=ground.attributes.position;
for(let i=0;i<position.count;i++)position.setY(i,site.height(position.getX(i),position.getZ(i)));
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),queries=new WeakMap();
function height(mesh,x,z) {
  if(!queries.has(mesh))queries.set(mesh,createMeshHeightQuery(mesh));
  const y=queries.get(mesh)(x,z);assert(y!==null,'Every tested ground point is covered by a triangle');return y;
}
const boundaries=gradingGroundBoundaries(GARDEN,site.spec);
assert(!boundaries.some(b=>b.id.startsWith('pond-')));
const aligned=refinePlateauGround(THREE,levelCircularGround(THREE,ground,gradingGroundBoundaries(GARDEN,site.spec),site.height),site.height,gradingGroundRefinement(site.spec)),mesh=new THREE.Mesh(aligned,material);
for(let x=29;x<=31;x+=.1)for(let z=15.6;z<=16.8;z+=.1)
  assert(Math.abs(height(mesh,x,z)-site.spec.diningPaving.level)<.001,'Former basin is filled under dining pavement');
let vertexError=0;
for(let i=0;i<aligned.attributes.position.count;i++){const p=aligned.attributes.position;vertexError=Math.max(vertexError,Math.abs(p.getY(i)-site.height(p.getX(i),p.getZ(i))));}
assert(vertexError<2e-5,`Inserted mesh vertices preserve sampled ramps and basin: ${vertexError}`);
assert(aligned.index.count/3<150000,'Local refinement keeps the coarse fixture below150,000 triangles');
assert(Math.abs(height(mesh,35.6,14)-site.height(35.6,14))<.001,'Former basin is filled in actual triangles');
const source=new THREE.PlaneGeometry(24,24,35,35);source.rotateX(-Math.PI/2);source.translate(30,0,11);
for(let i=0;i<source.attributes.position.count;i++)source.attributes.position.setY(i,site.height(source.attributes.position.getX(i),source.attributes.position.getZ(i)));
let batches=0;
const batched=await refinePlateauGroundAsync(THREE,levelCircularGround(THREE,source,gradingGroundBoundaries(GARDEN,site.spec),site.height),async(xs,zs)=>{
  batches++;await new Promise(resolve=>setTimeout(resolve,1));
  return Float64Array.from(xs,(x,i)=>site.height(x,zs[i]));
},gradingGroundRefinement(site.spec));
for(const name of ['position','uv','normal'])assert.deepEqual(Array.from(batched.attributes[name].array),Array.from(aligned.attributes[name].array),`Batched sampling reproduces the ${name} attribute exactly`);
assert.deepEqual(Array.from(batched.index.array),Array.from(aligned.index.array),'Batched sampling reproduces the triangles exactly');
assert(batches>1,'Refinement samples once per depth');
