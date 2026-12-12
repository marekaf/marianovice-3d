// browser-ci {"shard":"slow-1"}
import assert from 'node:assert/strict';
import {launchChrome,readPage} from '../scripts/browser.mjs';
import {mkdir} from 'node:fs/promises';
const browser=await launchChrome();
const output=process.env.SAUNA_SCREENSHOTS||'/tmp/compact-sauna';
try {
  await mkdir(output,{recursive:true});
  const page=await browser.newPage({viewport:{width:1600,height:1100}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  // Load and frame time depend on the renderer, so every step takes the page
  // limit: launchChrome sets it from BROWSER_TIMEOUT_MS, and a run without
  // that variable gets the limit below. A wait also ends on a page error.
  if(!Number(process.env.BROWSER_TIMEOUT_MS))page.setDefaultTimeout(120000);
  const failed=new Promise((_,reject)=>page.on('pageerror',reject));
  failed.catch(()=>{});
  const orFail=wait=>Promise.race([wait,failed]);
  const until=(condition,argument)=>orFail(page.waitForFunction(condition,argument));
  await page.route('**/index.html',async route=>route.fulfill({contentType:'text/html',body:(await readPage('index.html')).replace('ViewerLoading.finish();','window.saunaCheck={THREE,scene,camera,controls,renderer,saunaGroup,saunaModel,boundaryFence,gradingOverlay,siteTerrain,walkingHeight};ViewerLoading.finish();')}));
  await page.goto(process.env.MODEL_URL||'http://127.0.0.1:8765/index.html');
  await until(()=>window.saunaCheck||document.querySelector('#viewerLoading')?.dataset.state==='error');
  assert.equal(await page.evaluate(()=>window.saunaCheck?null:document.querySelector('#loadingHint').textContent),null,'The garden must finish loading');
  await until(()=>!document.querySelector('#viewerLoading'));
  const result=await page.evaluate(()=>{
    const t=saunaCheck;t.scene.updateMatrixWorld(true);
    const roof=t.saunaGroup.userData.categories.roof,bounds=new t.THREE.Box3().setFromObject(roof);
    const point=new t.THREE.Vector3();let minimum=Infinity,vertices=0;
    roof.traverse(mesh=>{if(!mesh.isMesh)return;const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);vertices++;
        for(const segment of t.boundaryFence.segments.filter(s=>s.measured)){
          const [a,b]=[segment.start,segment.end],dx=b[0]-a[0],dz=b[1]-a[1];
          const f=Math.max(0,Math.min(1,((point.x-a[0])*dx+(point.z-a[1])*dz)/(dx*dx+dz*dz)));
          minimum=Math.min(minimum,Math.hypot(point.x-a[0]-f*dx,point.z-a[1]-f*dz));
        }
      }
    });
    let pathSamples=0,pathError=0,walkError=0;
    const ray=new t.THREE.Raycaster();
    for(const surface of t.saunaModel.walkSurfaces.filter(s=>s.points)){
      const center=surface.points.reduce(([x,z],p)=>[x+p[0]/4,z+p[1]/4],[0,0]);
      const [x,z]=center;
      const expected=surface.y+surface.fallX*(x-surface.x0)+surface.fallZ*(z-surface.z0);
      ray.set(new t.THREE.Vector3(x,10,z),new t.THREE.Vector3(0,-1,0));
      const hit=ray.intersectObject(t.saunaGroup,true)[0];
      if(!hit)throw new Error('Missing concrete slab at '+center);
      pathError=Math.max(pathError,Math.abs(hit.point.y-expected));
      walkError=Math.max(walkError,Math.abs(t.walkingHeight(x,z)-expected));
      pathSamples++;
    }
    const saunaRect=GARDEN.elements.find(e=>e.id==='sauna').parts.find(p=>p.kind==='rect');
    walkError=Math.max(walkError,Math.abs(t.walkingHeight(saunaRect.x+.5,saunaRect.y+.5)-t.saunaModel.floorHeight));
    return {roof:[bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z],minimum,vertices,pathSamples,pathError,walkError,
      saunaRise:t.saunaModel.floorHeight-t.siteTerrain.spec.deckTop,
      dimensions:t.gradingOverlay.data.dimensions.filter(d=>['saunaFacility','saunaFenceGap'].includes(d.id)).map(d=>({id:d.id,value:d.value})),
      hallBenchParts:t.saunaModel.parts.filter(p=>p.name.startsWith('hall_bench')).length,
      upperBenchParts:t.saunaModel.parts.filter(p=>p.name.startsWith('bench_upper_slat')).length,
      lowerBenchParts:t.saunaModel.parts.filter(p=>p.name.startsWith('bench_lower_slat')).length};
  });
  assert(Math.abs(result.saunaRise-.5)<1e-8,'Sauna floor is 50 cm above house floor');
  assert(result.pathSamples===25&&result.pathError<2e-6,'Rendered access slab vertices follow the graded route');
  assert(result.walkError<1e-8,'Walking support follows the access slope and raised sauna floor');
  assert(Math.abs(result.roof[0]-4.425)<1e-4&&Math.abs(result.roof[1]-2.41)<1e-4,'Rendered continuous roof must be 4.425 × 2.41 m');
  assert(result.minimum>=2-1e-4&&result.minimum<2.015,'Rendered roof must retain 2 m measured-fence clearance');
  assert(result.vertices>100&&result.hallBenchParts>0&&result.upperBenchParts>0&&result.lowerBenchParts>0,'Roof, hall bench and both sauna bench tiers must be built');
  assert.equal(result.dimensions.find(d=>d.id==='saunaFacility').value,'4,425 × 2,41 m');
  assert.equal(result.dimensions.find(d=>d.id==='saunaFenceGap').value,'2,01 m');
  for(const view of ['front','plan']){
    await page.evaluate(view=>{
      const t=saunaCheck,s=GARDEN.elements.find(e=>e.id==='saunaStore').parts.find(p=>p.kind==='rect');
      t.saunaGroup.userData.categories.roof.visible=view!=='plan';
      t.camera.up.set(0,view==='plan'?0:1,view==='plan'?-1:0);
      t.camera.position.set(s.x+(view==='plan'?2.5:7),t.saunaModel.floorHeight+(view==='plan'?12:3.3),s.y+(view==='plan'?1.25:7.3));
      t.controls.target.set(s.x+2.5,t.saunaModel.floorHeight+(view==='plan'?0:1),s.y+1.25);
      t.controls.update();t.renderer.render(t.scene,t.camera);
    },view);
    await page.screenshot({path:`${output}/${view}.png`});
  }
  const hoverPoints = await page.evaluate(() => {
    const {THREE, camera, renderer} = saunaCheck;
    const bounds = renderer.domElement.getBoundingClientRect();
    return [3.4, 5.9].map(x => {
      const point = new THREE.Vector3(x, saunaCheck.saunaModel.floorHeight + 2, 3.24).project(camera);
      return {x: bounds.left + (point.x + 1) * bounds.width / 2, y: bounds.top + (1 - point.y) * bounds.height / 2};
    });
  });
  for (const point of hoverPoints) {
    await page.mouse.move(point.x, point.y);
    assert.equal(await page.locator('#tooltip').textContent(), 'Sauna + storage · 4,425 × 2,41 m');
    assert.equal(await page.locator('#tooltip').evaluate(el => el.style.opacity), '1');
  }
  await page.goto(new URL('interior.html#sauna-plan',process.env.MODEL_URL||'http://127.0.0.1:8765/index.html').href);
  await orFail(page.locator('#interiorToolbar').waitFor());
  assert.match(await page.locator('#dims').textContent(),/4\.425 × 2\.41 m overall/);
  assert.match(await page.locator('#viewlabel').textContent(),/SAUNA \+ STORAGE/);
  await page.screenshot({path:`${output}/interior-plan.png`});
  await page.goto(new URL('grading.html', process.env.MODEL_URL || 'http://127.0.0.1:8765/index.html').href);
  for (const id of ['sauna', 'saunaStore']) {
    const title = page.locator(`[data-feature="${id}"] > title`);
    await until(id => document.querySelector(`[data-feature="${id}"] > title`), id);
    assert.equal(await title.textContent(), 'Sauna + storage · 4,425 × 2,41 m');
  }
  assert.deepEqual(errors,[]);
  console.log('Actual compact sauna:',JSON.stringify(result));
} finally {await browser.close();}
