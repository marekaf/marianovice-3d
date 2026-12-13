import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {OfficeFurniture}=require('../docs/office-furniture.js');
const {OfficeRooms}=require('../docs/office-rooms.js');
const {HOUSE_INTERIOR:house}=require('../house-interior.js');
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function bounds(part){
  if(part.vertices)return [0,1,2].map(i=>[Math.min(...part.vertices.map(v=>v[i])),Math.max(...part.vertices.map(v=>v[i]))]);
  if(part.start)return [0,1,2].map(i=>[Math.min(part.start[i],part.end[i])-Math.max(part.width,part.depth)/2,Math.max(part.start[i],part.end[i])+Math.max(part.width,part.depth)/2]);
  return part.position.map((v,i)=>[v-part.size[i]/2,v+part.size[i]/2]);
}
const local=part=>bounds(part).map(([a,b],i)=>[(a-[.45,12.45,0][i])*100,(b-[.45,12.45,0][i])*100]);
const overlap=(a,b)=>a.every(([lo,hi],i)=>Math.min(hi,b[i][1])-Math.max(lo,b[i][0])>1e-8);
for(const standing of [false,true])for(const g8Position of ['rig','desk']){
  const model=OfficeFurniture.build('1.05',{standing,g8Position});
  const get=name=>{const part=model.parts.find(p=>p.name===name);assert(part,name);return part;};
  const extent=(name,wanted)=>local(get(name)).forEach((range,i)=>range.forEach((v,j)=>close(v,wanted[i][j])));
  extent('liftor_top',[[0,160],[0,80],standing?[109.5,112]:[71.5,74]]);
  extent('autonomous_top',[[160,295],[5,79],[71.5,74]]);
  extent('autonomous_foot_1',[[259.7,266.7],[9,75],[0,2]]);
  extent('autonomous_crossbar',[[163.5,263.2],[40,44],[64,68]]);
  extent('recart_rail_0',[[266.4,397],[12.5,20.3],[2.6,10.4]]);
  extent('recart_rail_1',[[266.4,397],[62.7,70.5],[2.6,10.4]]);
  extent('recart_upright_0',[[299.6,307.4],[12.5,20.3],[10.4,70.7]]);
  extent('recart_wheel_deck',[[307.4,353.6],[18,65],[41.3,43.3]]);
  extent('recart_pedal_deck',[[266.4,299.6],[18,65],[10.4,24]]);
  extent('g8_panel',g8Position==='rig'?[[300,312.81],[.8,82.16],[85,121.35]]:[[189,270.36],[22,34.81],[82,118.35]]);
  assert.equal(model.g8Position,g8Position);
  assert(!model.parts.some(p=>p.name.startsWith('g8_wall_')));
  const pole=get('lx_pole');
  close(pole.position[0]-.45,2.8);close(pole.position[1]-12.45,.08);
  close(pole.position[2]-pole.height/2,.74);close(pole.position[2]+pole.height/2,.94);
  const pc=model.footprints.find(f=>f.name==='gaming_pc');
  close(pc.x0-.45,1.65);close(pc.x1-.45,1.88);close(pc.z0-12.45,.15);close(pc.z1-12.45,.61);
  close(local(get('gaming_pc_foot_0_0'))[2][0],74);close(local(get('gaming_pc_case'))[2][1],121);
  assert(!overlap(bounds(get('gaming_pc_case')),bounds(get('g8_panel'))),'PC and monitor have separate footprints');
  for(const name of ['lx_clamp_upper','lx_clamp_back','lx_clamp_lower'])
    assert(!overlap(bounds(get(name)),bounds(get('autonomous_top'))),`${name} does not enter the top`);
  extent('eton_mat',[[227,397],[0,103],[0,.5]]);
  extent('eket_0_bottom',[[23.5,58.5],[0,35],[180,181.8]]);
  extent('eket_9_top',[[338.5,373.5],[0,35],[213.2,215]]);
  close(local(get('dell_panel'))[0][1]-local(get('dell_panel'))[0][0],121.6);
  close(local(get('dell_panel'))[2][0],standing?122:84);
  assert(!model.parts.some(p=>/^(rudsta_|lounge_)/.test(p.name)));
  assert(!model.footprints.some(p=>p.name.startsWith('rudsta_')));
  extent('clement_chair_seat',[[21.5,71.5],[222,275],[38,47]]);
  extent('clement_chair_back_shell',[[15,78],[278,305],[38,112]]);
  extent('clement_footstool_cushion',[[20,73],[168,212],[31,39]]);
  const lounge=model.footprints.filter(p=>p.name.startsWith('clement_'));
  const chair=model.footprints.find(p=>p.name==='glider');
  for(const a of lounge){
    assert(!overlap([[a.x0,a.x1],[a.z0,a.z1]],[[chair.x0,chair.x1],[chair.z0,chair.z1]]),'Lounge leaves the desk chair clear');
    assert(a.x0>=.45&&a.x1<=4.45&&a.z0>=12.45&&a.z1<=15.55);
  }
  const rig=model.parts.filter(p=>/^(recart_|p1000_|alpha_|gt_neo_)/.test(p.name)&&p.type!=='cylinder');
  const desk=model.parts.filter(p=>p.name.startsWith('autonomous_'));
  for(const a of rig)for(const b of desk)assert(!overlap(bounds(a),bounds(b)),`${a.name} intersects ${b.name}`);
  assert(overlap([bounds(get('recart_pedal_deck'))[0],bounds(get('recart_pedal_deck'))[1]],bounds(get('autonomous_top'))),'Pedal deck extends beneath the top');
  close(local(get('recart_pedal_deck'))[0][0]-local(get('autonomous_column_1'))[0][1],.2);
  close(local(get('recart_rail_0'))[2][0]-local(get('autonomous_foot_1'))[2][1],.6);
  for(const part of model.parts){
    assert(!/lego|sorting|south_storage|south_display|wall_cubby/.test(part.name));
    if(part.type==='box'){
      assert(part.size.every(v=>Number.isFinite(v)&&v>0),part.name);
      const b=local(part);
      assert(b[0][0]>=-1e-8&&b[0][1]<=400+1e-8&&b[1][0]>=-1e-8&&b[1][1]<=310+1e-8,`${part.name} leaves the room`);
    }
  }
}
const room=OfficeRooms.build(house,'1.05',{doorOpen:true});
close(room.bounds.x1-room.bounds.x0,4);close(room.bounds.z1-room.bounds.z0,3.1);close(room.clearHeight,2.52);
close(room.window.width,1.6);close(room.window.z-room.bounds.z0,1.8);close(room.window.height,2.27);
assert.equal(room.window.movingHalf,'north');
close(room.door.width,.9);close(room.door.z-room.bounds.z0,1.60);
const leaf=room.parts.find(p=>p.name==='opening_W26_0_leaf');
const leafBounds=local(leaf);
close(leafBounds[0][0],320);close(leafBounds[0][1],400);close(leaf.position[1]-room.bounds.z0,1.2);
for(const part of OfficeFurniture.build('1.05').parts.filter(p=>/^(recart_|g8_|autonomous_)/.test(p.name)&&p.type==='box'))
  assert(!overlap(bounds(part),bounds(leaf)),`${part.name} touches the open door`);
const study=OfficeFurniture.build('1.08').parts;
assert(study.some(p=>p.name==='sofa_base'));
const deskTop=study.find(p=>p.name==='work_desk_top');
assert.equal(deskTop.material,'black');
assert.deepEqual(deskTop.size.slice(0,2),[1.6,.8]);
console.log('Office 1.05: both G8 desk-arm states, PC, dimensions, door/window and under-top pedal clearance pass (2 mm column / 6 mm foot, estimated geometry).');
