// browser-ci {"shard":"entrance"}
import assert from 'node:assert/strict';
import {launchChrome} from '../scripts/browser.mjs';
import {createRequire} from 'node:module';
import {buildUtilityEquipment} from './utility-equipment.js';
const {HOUSE_INTERIOR:data}=createRequire(import.meta.url)('../house-interior.js');
const before=JSON.stringify(data),result=buildUtilityEquipment(data),room=data.rooms.find(r=>r.id==='1.02');
assert.equal(JSON.stringify(data),before);
const rack=result.equipment.find(e=>e.name==='UniFi 12U wall rack'),board=result.equipment.find(e=>e.name==='Electrical distribution board');
assert.equal(rack.wallId,'W28');
assert.equal(board.wallId,'W28');
const rackWall=data.intWalls.find(w=>w.id==='W28');
for(const item of [rack,board])assert(item.bounds.x0>=rackWall.a[0]&&item.bounds.x1<=rackWall.b[0],`${item.name} lies along its wall`);
assert(Math.abs(rack.bounds.x1-room.x1+.05)<1e-8);
assert(Math.abs(rack.bounds.z0-room.z0-.02)<1e-8);
assert(Math.abs(board.bounds.x0+board.bounds.x1-rack.bounds.x0-rack.bounds.x1)<1e-8);
assert(Math.abs(rack.bounds.x1-rack.bounds.x0-.598)<1e-8);
assert(Math.abs(rack.bounds.z1-rack.bounds.z0-.600)<1e-8);
assert(Math.abs(rack.bounds.y0-board.bounds.y1-.10)<1e-8);
const alarm=result.equipment.find(e=>e.name==='Jablotron control enclosure');
assert(Math.abs(alarm.bounds.x0-8.95-.15)<1e-8,'Jablotron sits 150 mm beside the utility entrance opening');
assert.equal(alarm.bounds.y0,1.47);
assert(board.bounds.y1<rack.bounds.y0);
const overlap=(a,b)=>a.x0<b.x1-1e-8&&a.x1>b.x0+1e-8&&a.z0<b.z1-1e-8&&a.z1>b.z0+1e-8&&a.y0<b.y1-1e-8&&a.y1>b.y0+1e-8;
const bounds=p=>{
  const size=p.size?[...p.size]:[p.radiusTop*2,p.radiusTop*2,p.height];
  if(p.type==='cylinder'&&p.axis==='x')[size[0],size[2]]=[size[2],size[0]];
  if(p.type==='cylinder'&&p.axis==='y')[size[1],size[2]]=[size[2],size[1]];
  return {x0:p.position[0]-size[0]/2,x1:p.position[0]+size[0]/2,z0:p.position[1]-size[1]/2,z1:p.position[1]+size[1]/2,y0:p.position[2]-size[2]/2,y1:p.position[2]+size[2]/2};
};
const moved=result.models.filter(m=>['UniFi 12U wall rack','Electrical distribution board','Utility service accessories','Jablotron control enclosure'].includes(m.name));
const others=result.models.filter(m=>!moved.includes(m));
const door={x0:8.05,x1:8.95,z0:15.8,z1:16.7,y0:0,y1:2.1};
for(const model of moved)for(const p of model.parts){
  const b=bounds(p);
  assert(p.position.every(Number.isFinite));
  assert(b.x0>=room.x0&&b.x1<=room.x1&&b.z0>=room.z0-1e-8&&b.z1<=room.z1&&b.y0>=0&&b.y1<=data.clearH,p.name);
  assert(!overlap(b,door),`${p.name} blocks door clearance`);
  for(const other of others)for(const q of other.parts)assert(!overlap(b,bounds(q)),`${p.name} intersects ${q.name}`);
  for(const f of data.furniture.filter(f=>f.room==='1.02'))assert(!overlap(b,{...f,y0:f.y0??0,y1:(f.y0??0)+f.h}),`${p.name} intersects ${f.label}`);
}
for(let i=0;i<moved.length;i++)for(let j=i+1;j<moved.length;j++)for(const p of moved[i].parts)for(const q of moved[j].parts)assert(!overlap(bounds(p),bounds(q)),`${p.name} intersects ${q.name}`);
const conflicts=others.filter(m=>m.parts.some(q=>overlap({...rack.service,y0:rack.bounds.y0,y1:rack.bounds.y1},bounds(q))));
assert.deepEqual(conflicts.map(m=>m.name),['Bosch Vent 5000 C reference'],'Only the ventilation unit reaches into the 800 mm rack service space');
const vent=result.equipment.find(e=>e.name==='Bosch Vent 5000 C reference').bounds;
assert(Math.abs(vent.z0-room.z0-1.315)<1e-8&&Math.abs(vent.z1-vent.z0-.785)<1e-8&&Math.abs(vent.x1-room.x1)<1e-8&&Math.abs(vent.x1-vent.x0-.595)<1e-8,'D.1.4.4b_101 puts the 785 x 595 mm unit on the east wall, 1315 mm from the north wall');
assert(Math.abs(vent.z0-rack.bounds.z1-.695)<1e-8,'The unit starts 695 mm in front of the rack');
const rackModel=result.models.find(m=>m.name===rack.name),glass=rackModel.parts.find(p=>p.name==='rack_door_glass');
const rackPart=name=>bounds(rackModel.parts.find(p=>p.name===name));
const hingeSide=rackPart('rack_door_side_0'),lockSide=rackPart('rack_door_side_1'),lock=rackPart('rack_lock');
assert.equal(rack.door.hinge,'left','rack.md: the glass door is hinged on the left');
assert(hingeSide.x1<lockSide.x0&&lock.x0>(rack.bounds.x0+rack.bounds.x1)/2,'Seen from the room the hinge is on the west, the lock on the east');
const leafLength=lockSide.x1-hingeSide.x0,front=Math.max(hingeSide.z1,lockSide.z1),leafY=[hingeSide.y0,hingeSide.y1];
assert(Math.abs(leafLength-.554)<1e-8);
const obstacles=[...result.models.filter(m=>m!==rackModel).flatMap(m=>m.parts.map(q=>({name:q.name,...bounds(q)}))),
  ...data.furniture.filter(f=>f.room==='1.02').map(f=>({name:f.label,...f,y0:f.y0??0,y1:(f.y0??0)+f.h}))];
for(let degrees=0;degrees<=90;degrees++)for(let s=0;s<=leafLength+1e-9;s+=.01){
  const angle=degrees*Math.PI/180,x=hingeSide.x0+s*Math.cos(angle),z=front+s*Math.sin(angle);
  assert(x>room.x0&&x<room.x1&&z<room.z1,`Rack door leaves the room at ${degrees} degrees`);
  for(const o of obstacles)assert(!(x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1&&leafY[0]<o.y1&&leafY[1]>o.y0),`Rack door hits ${o.name} at ${degrees} degrees`);
}
assert(Math.abs(data.clearH-Math.max(...rackModel.parts.map(p=>bounds(p).y1))-.255)<1e-8,'Highest rack component leaves 255 mm to the ceiling');
for(const[i,size]of[.51,.004,.563].entries())assert(Math.abs(glass.size[i]-size)<1e-8);
assert.equal(rackModel.parts.find(p=>p.name==='rack_router_screen').axis,'y');
for(const [name,u] of [['rack_ups_2u',1],['rack_unas_pro_4',3],['rack_patch_panel',5],['rack_switch_pro_max',6],['rack_dream_machine_pro',7],['rack_pdu',10]]){
  const part=rackModel.parts.find(p=>p.name===name);
  assert(Math.abs(part.position[2]-part.size[2]/2-(rack.bounds.y0+.053+(u-1)*.04445))<1e-8,name);
}
assert(!rackModel.parts.some(p=>/modem|cable_manager|shelf_12/.test(p.name)));
assert(rackModel.parts.some(p=>p.name==='rack_ms_a2'));
const ports=rackModel.parts.filter(p=>/^rack_port_5_/.test(p.name));
assert.equal(ports.length,24);
for(let i=1;i<ports.length;i++)assert(Math.abs(ports[i].position[0]-ports[i-1].position[0]-.0168)<1e-8);
const sockets=result.models.find(m=>m.name==='Utility service accessories').parts.filter(p=>/^rack_socket_\d$/.test(p.name));
assert(sockets.every(p=>p.position[2]>rack.bounds.y1&&Math.abs(p.position[1]-room.z0)<.05));
assert(!overlap({...rack.service,y0:rack.bounds.y0,y1:rack.bounds.y1},door));
assert(result.notes.some(note=>note.includes('rack glass door hinges on its left')));
console.log('Utility rack and board share the north wall and clear the door; the left-hinged rack door swings 90 degrees clear.');
if(process.env.UTILITY_RACK_BROWSER==='1'){
  const browser=await launchChrome();
  try{
    const page=await browser.newPage({viewport:{width:1500,height:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const url=new URL(process.env.INTERIOR_URL??'http://127.0.0.1:8765/interior.html');
    url.hash='house-utilityRack';
    await page.goto(url.href,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.DEBUG?.utilityFitout);
    const report=await page.evaluate(async()=>{
      const THREE=await import('three'),house=DEBUG.hou,fit=DEBUG.utilityFitout;
      house.root.updateMatrixWorld(true);
      const rack=fit.group.getObjectByName('UniFi 12U wall rack'),box=new THREE.Box3().setFromObject(rack);
      const min=house.root.worldToLocal(box.min.clone()),max=house.root.worldToLocal(box.max.clone());
      const origin=house.root.localToWorld(new THREE.Vector3(10,house.dims.floorY+1.98,16.75));
      const hit=new THREE.Raycaster(origin,new THREE.Vector3(0,0,-1)).intersectObject(rack,true)[0];
      return{min:min.toArray(),max:max.toArray(),glassFacingRoom:hit?.object.name==='rack_door_glass',visible:rack.visible};
    });
    assert(report.visible&&report.glassFacingRoom);
    assert(report.min[0]>=9.701&&report.max[0]<=10.301);
    assert(Math.abs(report.min[2]-15.82)<1e-5&&report.max[2]<=16.435);
    assert(Math.abs(report.max[1]-2.265)<1e-5,'Rendered rack top leaves 255 mm below the 2.52 m ceiling');
    assert.deepEqual(errors,[]);
    await page.screenshot({path:`/tmp/utility-rack-north-wall-${process.pid}.png`});
    console.log('Utility rack browser checks passed: north-wall geometry and glass door face into room, no runtime errors.');
  }finally{await browser.close();}
}
