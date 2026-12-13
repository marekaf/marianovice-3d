import assert from 'node:assert/strict';
import {buildLivingSeating} from '../living-seating.js';
import {createRequire} from 'node:module';
import * as THREE from 'three';
import {buildLivingFurniture,buildLivingTV,prepareLivingData} from '../docs/living-interior.js';
const model=buildLivingSeating(),parts=model.parts;
const bounds=ps=>[0,1,2].map(a=>[Math.min(...ps.map(p=>p.position[a]-p.size[a]/2)),Math.max(...ps.map(p=>p.position[a]+p.size[a]/2))]);
const size=ps=>bounds(ps).map(([a,b])=>b-a);
const close=(a,b)=>a.forEach((v,i)=>assert(Math.abs(v-b[i])<1e-8));
const {HOUSE_INTERIOR:house}=createRequire(import.meta.url)('../house-interior.js');
const tv=buildLivingTV(THREE,house.furniture.find(f=>f.label==='TV'));
assert(!prepareLivingData(house).furniture.some(f=>f.label==='TV'));
for(const [input,gap] of [[0,.064],[.28,.28],[.51,.51],[1,.51]]){
  tv.setDistance(input);
  tv.root.updateMatrixWorld();
  const screen=new THREE.Box3().setFromObject(tv.screen);
  close([screen.min.x,screen.max.x,screen.min.y,screen.max.y,screen.max.z],[7.611,9.05,.72,1.54,12.8-gap]);
}
close(size(parts.filter(p=>p.name.startsWith('copenhagen_'))),[2.92,2.10,.85]);
for(let i=0;i<2;i++)close(size(parts.filter(p=>p.name.startsWith('cocoon_'+i+'_'))),[.38,.38,.35]);
assert(parts.every(p=>p.size.every(n=>n>0)));
const sofa=bounds(parts.filter(p=>p.name.startsWith('copenhagen_')));
assert(sofa[0][1]<9.65&&sofa[1][1]<12.80,'Seating clears the room walls');
const poufs=parts.filter(p=>p.name.startsWith('cocoon_'));
close(sofa.flat(),[6.30,9.22,9.60,11.70,.013,.863]);
close(bounds(poufs).slice(0,2).flat(),[9.24,9.62,10.85,11.68]);
close(size(parts.filter(p=>p.name==='copenhagen_three_seater_base')),[2.02,.88,.18]);
const furniture=buildLivingFurniture().parts;
const part=name=>furniture.find(p=>p.name===name);
close(bounds([part('dining_table_top')]).flat(),[6.1,8.3,7.7,8.7,.715,.75]);
close(bounds([part('coffee_table_top')]).slice(0,2).flat(),[6.85,8.02,10.73,11.33]);
close(bounds([part('side_table_top')]).slice(0,2).flat(),[5.90,6.30,9.60,10.55]);
for(const [i,x] of [6.40,7.01,7.62].entries()){
  const seat=part('bar_stool_'+i+'_seat');
  close([seat.position[0],seat.position[1],seat.radiusTop],[x,6.78,.20]);
}
for(const [i,x] of [6.59,7.20,7.81].entries()){
  const backs=[0,1].map(side=>part('dining_chair_'+(2*i+side)+'_back'));
  close(backs.map(p=>p.position[0]),[x,x]);
  close(bounds(backs)[1],[7.55,8.85]);
}
console.log('Ordered sofa modules and two poufs match their external dimensions');
