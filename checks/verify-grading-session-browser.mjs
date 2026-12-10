// browser-ci {"shard":"doors"}
import assert from 'node:assert/strict';
import {launchChrome,readPage} from '../scripts/browser.mjs';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {GARDEN}=createRequire(import.meta.url)('../layout.js');
const started=Date.now();
const browser=await launchChrome();
try {
  await mkdir('/tmp/grading-session',{recursive:true});
  const page=await browser.newPage({viewport:{width:1600,height:1100}}),errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error('Browser error:',error.message);});
  await page.route('**/index.html',async route=>route.fulfill({contentType:'text/html',body:(await readPage('index.html')).replace('ViewerLoading.finish();','window.gradingSession={THREE,scene,ground,cotoneasterModel,cotoneasterGroup,gardenRoutes,firepitGroup,firepitModel,siteTerrain,gradingOverlay,renderer,camera,controls,pergolaModel,greenhouseModel,houseRoof,houseRoofSpec,boundaryFence,existingGround,gar,requestRender};ViewerLoading.finish();')}));
  await page.goto(process.env.MODEL_URL||'http://127.0.0.1:8765/index.html');
  // No time limit: on CPU rendering the load takes minutes, and the runner ends a check that hangs.
  await page.waitForFunction(()=>{
    const panel=document.getElementById('viewerLoading');
    if(panel?.dataset.state==='error')throw new Error(document.getElementById('loadingHint').textContent);
    return !panel;
  },null,{timeout:0});
  console.log('Viewer ready in',Date.now()-started,'ms');
  assert.deepEqual(errors,[]);
  await page.waitForFunction(()=>window.gradingSession?.renderer.info.render.calls>0);
  const bankCover=await page.evaluate(async()=>{
    const {createMeshHeightQuery}=await import('./mesh-height-query.js'),t=gradingSession,query=createMeshHeightQuery(t.ground);
    let minLeaf=Infinity,maxLeaf=-Infinity,samples=0,leafMeshes=0;
    t.cotoneasterGroup.updateMatrixWorld(true);
    t.cotoneasterGroup.traverse(mesh=>{if(!mesh.isMesh||mesh.material.name!=='leaf')return;
      leafMeshes++;
      const p=mesh.geometry.attributes.position,point=new t.THREE.Vector3();
      for(let i=0;i<p.count;i+=137){point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);const ground=query(point.x,point.z);if(ground===null)throw new Error('Bank leaf has no rendered ground');const h=point.y-ground;minLeaf=Math.min(minLeaf,h);maxLeaf=Math.max(maxLeaf,h);samples++;}
    });
    return {roots:t.cotoneasterModel.anchors.length,rootError:Math.max(...t.cotoneasterModel.contacts.map(p=>Math.abs(p[2]-query(p[0],p[1])-.008))),minLeaf,maxLeaf,samples,leafMeshes};
  });
  console.log('Cotoneaster rendered contact:',bankCover);
  assert(bankCover.roots>0&&bankCover.rootError<1e-8,'Bank cover samples the final ground mesh');
  assert(bankCover.leafMeshes>0,'Cotoneaster material selects actual rendered leaf meshes');
  assert(bankCover.samples>500&&bankCover.minLeaf>.06&&bankCover.maxLeaf<.15,'Actual Cotoneaster leaves follow the bank surface');
  const restored=await page.evaluate(()=>{
    const t=gradingSession,d=t.houseRoofSpec,bounds=new t.THREE.Box3();
    t.scene.updateMatrixWorld(true);
    t.houseRoof.traverse(mesh=>{if(mesh.userData.roofSurface)bounds.expandByObject(mesh);});
    const dimensions=t.gradingOverlay.data.dimensions.filter(d=>['pergolaFenceGap','housePergolaGap'].includes(d.id)).map(d=>({id:d.id,distance:Math.hypot(d.to[0]-d.from[0],d.to[1]-d.from[1])}));
    const garageColors=[];for(const wall of Object.values(t.gar.walls))wall.traverse(mesh=>{if(mesh.isMesh&&mesh.material.name==='render')garageColors.push(mesh.material.color.getHexString());});
    const fencePosts=t.boundaryFence.models.flatMap(model=>model.parts.filter(part=>part.type==='cylinder'));
    return {roofBounds:[bounds.min.x,bounds.max.x,bounds.min.z,bounds.max.z],depths:[d.mainWest.normalThickness,d.mainEast.normalThickness,d.westWing.normalThickness],dimensions,measuredFenceCount:t.boundaryFence.segments.filter(s=>s.measured).length,renderedFenceCount:t.boundaryFence.models.filter(m=>t.scene.getObjectByName(m.name)).length,fenceModels:t.boundaryFence.models.length,fencePostError:Math.max(...fencePosts.map(p=>Math.abs(p.position[2]+p.height/2-t.existingGround(...p.position.slice(0,2))-2))),garageColors,garageFacade:GarageModel.facadeFinish.color};
  });
  restored.roofBounds.forEach((v,i)=>assert(Math.abs(v-[9.33,21.63,7.005,26.605][i])<1e-5,'Approved roof overhangs rendered'));
  assert.deepEqual(restored.depths,[.25,.25,.227]);
  assert.equal(restored.dimensions.length,2);
  restored.dimensions.forEach(d=>assert(Math.abs(d.distance-2)<1e-7,`${d.id} stays exactly 2 m`));
  assert.equal(restored.measuredFenceCount,14);assert.equal(restored.renderedFenceCount,restored.fenceModels);assert(restored.fencePostError<1e-8);
  assert.equal(restored.garageFacade,'#e2cec5','Approved HN3E facade retained');
  const pondGround=await page.evaluate(async()=>{
    const {createMeshHeightQuery}=await import('./mesh-height-query.js');
    const t=gradingSession;t.scene.updateMatrixWorld(true);
    const query=createMeshHeightQuery(t.ground),routeQuery=createMeshHeightQuery(t.gardenRoutes),p=t.siteTerrain.spec.pond,lawn=t.siteTerrain.spec.drawingGrades.find(p=>p.id==='main-lawn'),zone=t.gradingOverlay.data.zones.find(z=>z.id==='C');
    const contains=(x,z)=>zone.polygons.some(poly=>poly.every((a,i)=>{const b=poly[(i+1)%poly.length];return (b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0])>=-1e-8;}));
    let lawnSamples=0,lawnMissing=0,lawnError=0,routeSamples=0,routeError=0,rimError=0,rimMissing=0,worst,missingPoint;
    for(let x=21.28;x<=34.13;x+=.06)for(let z=-2;z<=19.4;z+=.06)if(contains(x,z)&&Math.abs(t.siteTerrain.height(x,z)-lawn.level)<1e-8){
      lawnSamples++;const y=query(x,z);if(y===null){const routeY=routeQuery(x,z);if(routeY===null){lawnMissing++;missingPoint??=[x,z];}else{routeSamples++;routeError=Math.max(routeError,Math.abs(routeY-t.siteTerrain.routeHeight(x,z)));}}else if(Math.abs(y-lawn.level)>lawnError){lawnError=Math.abs(y-lawn.level);worst=[x,z,y];}
    }
    for(let i=0;i<720;i++){const a=i*Math.PI/360,y=query(p.cx+p.rx*Math.cos(a),p.cz+p.rz*Math.sin(a));if(y===null)rimMissing++;else rimError=Math.max(rimError,Math.abs(y-p.edge));}
    return {lawnSamples,lawnMissing,lawnError,worst,routeSamples,routeError,missingPoint,rimSamples:720,rimMissing,rimError,triangles:(t.ground.geometry.index?.count??t.ground.geometry.attributes.position.count)/3};
  });
  console.log('Actual pond/C terrain:',JSON.stringify(pondGround));
  assert(pondGround.lawnSamples>20000&&!pondGround.lawnMissing&&pondGround.lawnError<.001,`Actual C plateau transitions stay within1mm: ${JSON.stringify(pondGround)}`);
  assert(!pondGround.rimMissing&&pondGround.rimError<2e-5,`Actual pond rim stays at the filled grade: ${JSON.stringify(pondGround)}`);
  const pergolaGround=await page.evaluate(()=>{
    const t=gradingSession,p=t.pergolaModel.groundPatch,vertices=t.ground.geometry.attributes.position;
    let count=0,error=0;
    for(let i=0;i<vertices.count;i++)if(vertices.getX(i)>p.x+.1&&vertices.getX(i)<p.x+p.w-.1&&vertices.getZ(i)>p.y+.1&&vertices.getZ(i)<p.y+p.d-.1){count++;error=Math.max(error,Math.abs(vertices.getY(i)-p.level));}
    return {count,error};
  });
  assert(pergolaGround.count>100&&pergolaGround.error<1e-5,`Rendered soil is level beneath the pergola: ${JSON.stringify(pergolaGround)}`);
  const drainageGround=await page.evaluate(async()=>{
    const t=gradingSession,ray=new t.THREE.Raycaster();let samples=0,missing=0,maximumError=0,worst;
    const {createMeshHeightQuery}=await import('./mesh-height-query.js'),groundHeight=createMeshHeightQuery(t.ground);
    const covered=GARDEN.elements.find(e=>e.id==='westDrainageStrip').meta.grading.coveredCrossings;
    for(const strip of t.siteTerrain.spec.drainageStrips??[])for(let x=strip.x0+.0001;x<strip.x1;x+=.1)for(let z=strip.z0+.0001;z<strip.z1;z+=.1){
      if(covered.some(p=>x>=p.x&&x<=p.x+p.w&&z>=p.y&&z<=p.y+p.d))continue;
      ray.set(new t.THREE.Vector3(x,strip.level+1,z),new t.THREE.Vector3(0,-1,0));
      const actual=groundHeight(x,z);samples++;
      if(actual===null)missing++;else {const error=Math.abs(actual-t.siteTerrain.height(x,z));if(error>maximumError){maximumError=error;worst=[x,z,actual,t.siteTerrain.height(x,z)];}}
    }
    let coveredSamples=0,coveredMissing=0,coveredError=0,soilContactSamples=0,minimumRenderedClearance=Infinity;
    const slabs=[];t.scene.traverse(o=>{if(o.name==='garden-stepping-slab'||o.name==='paving-joint-shoulder')slabs.push(o);});
    for(const p of covered)for(let i=1;i<20;i++){
      const x=p.x+p.w*i/20,z=p.y+p.d/2;
      ray.set(new t.THREE.Vector3(x,t.siteTerrain.spec.deckTop+1,z),new t.THREE.Vector3(0,-1,0));
      const hits=p.routeId==='Quiet garden approach'?ray.intersectObject(t.gardenRoutes,false):ray.intersectObjects(slabs,false);
      if(p.routeId==='Quiet garden approach'&&hits.length){const soil=groundHeight(x,z);if(soil!==null){soilContactSamples++;minimumRenderedClearance=Math.min(minimumRenderedClearance,hits[0].point.y-soil);}}
      coveredSamples++;if(!hits.length)coveredMissing++;else {const support=hits[0].object.userData.support,edge=support&&(x<support.x0||x>support.x1||z<support.z0||z>support.z1);const finish=t.siteTerrain.routeHeight(x,z);if(edge){if(hits[0].point.y<t.siteTerrain.height(x,z)-.002||hits[0].point.y>finish+.002)coveredError=Infinity;}else coveredError=Math.max(coveredError,p.routeId==='Quiet garden approach'?Math.abs(hits[0].point.y-finish):Math.max(0,hits[0].point.y-finish,finish-.018-hits[0].point.y));}
    }
    return {samples,missing,maximumError,worst,coveredSamples,coveredMissing,coveredError,soilContactSamples,minimumRenderedClearance};
  });
  console.log('Actual E ground and crossing:',JSON.stringify(drainageGround));
  assert(drainageGround.soilContactSamples===19&&drainageGround.minimumRenderedClearance>=.02-2e-5,'Independent ground and route meshes retain2cm separation at the crossing');
  assert(drainageGround.coveredSamples>=38&&!drainageGround.coveredMissing&&drainageGround.coveredError<.002,`Covered crossings preserve their walkway surfaces: ${JSON.stringify(drainageGround)}`);
  assert(drainageGround.samples>1000&&!drainageGround.missing&&drainageGround.maximumError<.001,`Actual drainage mesh stays below the terrace: ${JSON.stringify(drainageGround)}`);
  assert(restored.garageColors.length&&restored.garageColors.every(color=>color==='e2cec5'),'Actual garage facade meshes use HN3E');
  const firepitSurface=await page.evaluate(()=>{
    const t=gradingSession,part=GARDEN.elements.find(e=>e.id==='firePit').parts.find(p=>p.kind==='circle');
    t.scene.updateMatrixWorld(true);
    const apron=t.firepitGroup.getObjectByName('Firepit_structure_gravel');
    const bounds=new t.THREE.Box3().setFromObject(apron),ray=new t.THREE.Raycaster();
    let samples=0,groundSamples=0,routeSamples=0,apronError=0,supportError=0,missing=0;
    const failures=[];
    for(let ring=0;ring<=10;ring++)for(let i=0;i<(ring?64:1);i++){
      const radius=part.r*.9999*ring/10,angle=i*Math.PI*2/64,x=part.cx+Math.cos(angle)*radius,z=part.cy+Math.sin(angle)*radius;
      ray.set(new t.THREE.Vector3(x,10,z),new t.THREE.Vector3(0,-1,0));
      const top=ray.intersectObject(apron,false)[0],ground=ray.intersectObject(t.ground,false)[0],route=ray.intersectObject(t.gardenRoutes,false)[0];
      samples++;
      if(!top||(!ground&&!route)){missing++;continue;}
      const eastDrop=.015*(x-part.cx);
      apronError=Math.max(apronError,Math.abs(top.point.y-(1.965-eastDrop)));
      const surface=ground??route,expected=(ground?1.865:1.965)-eastDrop;
      const error=Math.abs(surface.point.y-expected);
      supportError=Math.max(supportError,error);
      if(error>1e-4&&failures.length<5)failures.push({x,z,kind:ground?'ground':'route',height:surface.point.y,expected});
      if(ground)groundSamples++;else routeSamples++;
    }
    return {bounds:[bounds.min.x,bounds.max.x,bounds.min.z,bounds.max.z,bounds.max.y],circle:part,samples,groundSamples,routeSamples,apronError,supportError,missing,failures};
  });
  const fireCircle=GARDEN.elements.find(e=>e.id==='firePit').parts.find(p=>p.kind==='circle');
  const fireBounds=[fireCircle.cx-fireCircle.r,fireCircle.cx+fireCircle.r,fireCircle.cy-fireCircle.r,fireCircle.cy+fireCircle.r,1.965+.015*fireCircle.r];
  assert(firepitSurface.bounds.every((value,i)=>Math.abs(value-fireBounds[i])<1e-4),'Actual firepit apron retains its 8 m diameter and eastward fall');
  assert(firepitSurface.samples>600&&firepitSurface.groundSamples===firepitSurface.samples&&firepitSurface.routeSamples===0,`The apron excludes paths and retains soil beneath every sample: ${JSON.stringify(firepitSurface)}`);
  assert(firepitSurface.missing===0&&firepitSurface.apronError<1e-4&&firepitSurface.supportError<1e-4,`Actual firepit disk follows its grade and has ground support: ${JSON.stringify(firepitSurface)}`);
  const surfaces=await page.evaluate(()=>{
    const t=gradingSession,north=t.scene.getObjectByName('north-facade-gravel').geometry.attributes.position;
    const west=[],east=[];let northError=0;
    for(let i=0;i<north.count;i++){northError=Math.max(northError,Math.abs(north.getY(i)-t.siteTerrain.height(north.getX(i),north.getZ(i))-.07));if(Math.abs(north.getX(i)-10.48)<1e-4)west.push(north.getY(i));if(Math.abs(north.getX(i)-21.28)<1e-4)east.push(north.getY(i));}
    const pad=t.scene.getObjectByName('heat-pump-pad'),bottom=pad.position.y-pad.geometry.parameters.height/2;
    let padGap=0;
    for(const dx of [-pad.geometry.parameters.width/2,0,pad.geometry.parameters.width/2])for(const dz of [-pad.geometry.parameters.depth/2,0,pad.geometry.parameters.depth/2])padGap=Math.max(padGap,bottom-t.siteTerrain.height(pad.position.x+dx,pad.position.z+dz));
    const lid=t.scene.getObjectByName('waterSource-lid');
    const tankLid=t.scene.getObjectByName('rainTank-lid');
    const paving=t.scene.getObjectByName('driveway-paving').geometry.attributes.position,pavingErrors=[];
    for(let i=0;i<paving.count;i++)if(paving.getX(i)>21.5&&paving.getX(i)<34&&paving.getZ(i)>26.7&&paving.getZ(i)<30.2)pavingErrors.push(paving.getY(i)-SiteTerrain.drivewayFinish(t.siteTerrain.spec,paving.getX(i),paving.getZ(i)));
    const compost=t.scene.getObjectByName('composter'),posts=compost.children.slice(0,4);
    const removedScreens=[];t.scene.traverse(object=>{if(object.name.startsWith("garden_screen_32.4_5.63_")||object.name.startsWith("garden_screen_15.7_28.05_"))removedScreens.push(object.name);});
    return {removedScreens,northError,northWest:west,northEast:east,padGap,pavingErrors,bedFinish:t.scene.getObjectByName('Raised beds').position.y,lidOffset:lid.position.y-t.siteTerrain.height(lid.position.x,lid.position.z),waterLocation:[lid.position.x,lid.position.z],tankLocation:[tankLid.position.x,tankLid.position.z],compostCorners:posts.map(p=>[p.position.x,p.position.z])};
  });
  assert.deepEqual(surfaces.removedScreens,[],"Firepit and guest bathroom screens are absent from the rendered scene");
  assert(surfaces.northWest.length&&surfaces.northEast.length);
  assert(surfaces.northError<.001,'North gravel follows the soil and terrace bedding transition');
  assert(surfaces.northWest.some(h=>Math.abs(h-2.385)<1e-4),'North gravel covers the 396.85 m west soil anchor');
  assert(surfaces.northEast.every(h=>Math.abs(h-1.935)<1e-4),'North gravel finishes 7 cm above the 396.40 m east ground');
  const southGrade=await page.evaluate(()=>{
    const t=gradingSession,south=t.scene.getObjectByName('south-facade-gravel'),ray=new t.THREE.Raycaster();
    let samples=0,missing=0,error=0;
    for(let z=26.44;z<=27.44;z+=.04)for(let x=10.49;x<=16.2;x+=.1) {
      ray.set(new t.THREE.Vector3(x,5,z),new t.THREE.Vector3(0,-1,0));
      const hit=ray.intersectObject(south,false)[0];samples++;
      if(!hit){missing++;continue;}
      error=Math.max(error,Math.abs(hit.point.y-t.siteTerrain.height(x,z)-SiteTerrain.southGravelDepth(t.siteTerrain.spec,x,z)));
    }
    const ends=[10.4801,21.2799].map(x=>{
      ray.set(new t.THREE.Vector3(x,5,26.4301),new t.THREE.Vector3(0,-1,0));
      return {actual:ray.intersectObject(south,false)[0]?.point.y,expected:t.siteTerrain.height(x,26.4301)+SiteTerrain.southGravelDepth(t.siteTerrain.spec,x,26.4301)};
    });
    return {samples,missing,error,ends,soilAnchors:[[10.48,27],[20.9,27]].map(([x,z])=>TERRAIN.bpv(t.siteTerrain.height(x,z)))};
  });
  assert(southGrade.soilAnchors.every((height,i)=>Math.abs(height-[396.85,396.45][i])<1e-7),'South facade soil retains the designer’s absolute elevations');
  assert(southGrade.samples>1400&&southGrade.missing===0&&southGrade.error<.001,`Actual south gravel maintains the full-width west-to-east fall outside the service spur: ${JSON.stringify(southGrade)}`);
  assert(southGrade.ends.every(({actual,expected})=>Math.abs(actual-expected)<.001),'South gravel endpoints follow the terrace and driveway bedding transitions');
  assert(surfaces.padGap<1e-5,'Heat pump bearing pad reaches the graded soil');
  assert(surfaces.pavingErrors.length&&surfaces.pavingErrors.every(error=>Math.abs(error)<1e-5),'Rendered A paving follows the graded apron finish');
  assert(Math.abs(surfaces.bedFinish-2.965)<1e-6,'Raised beds share the 397.50 m west platform finish');
  assert(Math.abs(surfaces.lidOffset-.01)<1e-6,'Water lid follows the filled terrain');
  assert.deepEqual(surfaces.waterLocation,[41.25,23.45]);
  assert.deepEqual(surfaces.tankLocation,[37.13,17.8],'Rainwater tank lid is separate from the water-supply lid');
  const lidClearance=await page.evaluate(async()=>{
    const {createMeshHeightQuery}=await import('./mesh-height-query.js'),t=gradingSession;
    const pathHeight=createMeshHeightQuery(t.gardenRoutes),lid=t.scene.getObjectByName('rainTank-lid');
    let samples=0,overlaps=0;
    for(let r=0;r<=.6;r+=.05)for(let i=0;i<72;i++){
      samples++;if(pathHeight(lid.position.x+Math.cos(i*Math.PI/36)*r,lid.position.z+Math.sin(i*Math.PI/36)*r)!==null)overlaps++;
    }
    return {samples,overlaps};
  });
  assert(lidClearance.samples>=900&&lidClearance.overlaps===0,`Actual paths clear the rainwater lid and its margin: ${JSON.stringify(lidClearance)}`);
  console.log('Actual rainwater lid path clearance:',JSON.stringify(lidClearance));
  const compost=GARDEN.elements.find(e=>e.id==='compost').parts.find(p=>p.kind==='rect');
  assert.deepEqual([compost.x,compost.y,compost.w,compost.d],[-1.25,.7,1,2]);
  const toolStore=GARDEN.elements.find(e=>e.id==="toolStore").parts.find(p=>p.kind==="rect");
  assert.equal(toolStore.x-compost.x-compost.w,.5,"Composter stands beside the plastic box");
  assert.deepEqual(surfaces.compostCorners,[[compost.x,compost.y],[compost.x+compost.w,compost.y],[compost.x,compost.y+compost.d],[compost.x+compost.w,compost.y+compost.d]],'Composter keeps its rotated footprint at the layout position');
  await page.click('[data-panel="more"]');
  await page.locator('#panel-more > details > summary').click();
  await page.locator('#terrainPreview summary').click();
  await page.check('#gradingAreas');
  const featureHints={B:'Brána, revizní kanalizační šachta',C:'Pergola, ohniště, jezírko, lavička',D:'Posezení, venkovní kuchyň',N:'Rovný pás 1,00 m před východní hranou, Navazující svah 40 %; konce navázat na cestu a přístřešek',G:'Dřevostavba sauny, vířivka, vyvýšené záhony, skleník',H:'Podzemní dešťová nádrž',L:'Skalník (Cotoneaster)',I:'Přístřešek na popelnice',O:'Plastový úložný box, kompostér'};
  assert.equal(await page.locator('#terrainPreview [data-zone-features]').count(),9);
  for(const [id,hint] of Object.entries(featureHints)){
    const row=page.locator(`#terrainPreview [data-zone-features="${id}"]`);
    assert.equal(await row.textContent(),hint);assert(await row.isVisible());
  }
  assert.equal(await page.evaluate(()=>gradingSession.gradingOverlay.group.visible),true);
  assert(await page.evaluate(()=>!!gradingSession.gradingOverlay.group.getObjectByName('grading-downhill-east-garage')),'P has its downhill arrow in the 3D overlay');
  const terrainMarks=await page.evaluate(()=>{
    const names=[];gradingSession.gradingOverlay.group.traverse(object=>names.push(object.name));
    return Object.fromEntries(['bank','downhill','flat','preserve'].map(kind=>[kind,names.filter(name=>name.startsWith('grading-'+kind+'-')).length]));
  });
  assert(terrainMarks.bank>=2&&terrainMarks.downhill>=9&&terrainMarks.flat>=4&&terrainMarks.preserve===0,`Terrain instructions are present without selective fence marks: ${JSON.stringify(terrainMarks)}`);
  assert.deepEqual(await page.evaluate(()=>{const names=[];gradingSession.gradingOverlay.group.traverse(object=>{if(object.name.startsWith("grading-flat-"))names.push(object.name);});return [...new Set(names)].sort();}),["grading-flat-C","grading-flat-D","grading-flat-G","grading-flat-east-terrace-apron"]);
  assert.deepEqual(await page.evaluate(()=>gradingSession.gradingOverlay.data.zones.map(z=>z.id)),[...'ABCDEFGHIJKLMNOP']);
  assert.equal(await page.evaluate(()=>{let count=0;gradingSession.gradingOverlay.group.traverse(o=>{if(o.name.startsWith('grading-bank-spot-'))count++;});return count;}),0,'Removed height references must not remain in the 3D overlay');
  assert(!/\d · (Severní|Východní) (pata|hrana)/.test(await page.locator('#terrainPreview').textContent()),'The 3D legend must not retain the removed height rows');
  await page.check('#gradingDimensions');
  await page.selectOption('#terrainMode','existing');
  assert.equal(await page.evaluate(()=>gradingSession.gradingOverlay.group.visible),false);
  await page.selectOption('#terrainMode','proposed');
  await page.click('[data-panel="views"]');
  await page.click('[data-view="top"]');
  await page.screenshot({path:'/tmp/grading-session/3d-areas.png'});
  await page.click('[data-panel="more"]');
  await page.uncheck('#gradingAreas');
  await page.click('[data-panel="views"]');
  await page.click('[data-view="bedroomView"]');
  const pergolaBounds=await page.evaluate(()=>{const t=gradingSession,b=new t.THREE.Box3().setFromObject(t.scene.getObjectByName(t.pergolaModel.name));return {minX:b.min.x,maxX:b.max.x,maxZ:b.max.z};});
  assert(pergolaBounds.minX>=21.28-1e-6&&pergolaBounds.maxX<=34.13&&pergolaBounds.maxZ<7.18,'Pergola remains in C north of the house');
  await page.screenshot({path:'/tmp/grading-session/bedroom-view.png'});
  await page.click('[data-panel="layers"]');await page.uncheck('#toggleTrees');await page.keyboard.press('Escape');
  for(const [name,position,target] of [
    ['terrain-east',[38,13,36],[21,1.9,14]],
    ['terrain-west',[0,10,24],[8,2.2,12]],
    ['north-bank',[38,10,-4],[27,1.9,9]],
    ['tank-fill',[46,9,30],[39,1,24]],
  ]){
    await page.evaluate(({position,target})=>{const t=gradingSession;t.camera.position.set(...position);t.controls.target.set(...target);t.controls.update();t.renderer.render(t.scene,t.camera);},{position,target});
    await page.screenshot({path:`/tmp/grading-session/${name}.png`});
  }
  assert.deepEqual(errors,[]);
  console.log('3D grading: work areas, dimensions, existing-ground separation and bedroom preset pass; screenshots captured');
} finally {await browser.close();}
