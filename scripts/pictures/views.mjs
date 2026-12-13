import {readFile} from 'node:fs/promises';

const point=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);

export async function loadViews(file,only=[]){
  const cameras=JSON.parse(await readFile(file,'utf8'));
  const names=only.length?[...new Set(only)]:Object.keys(cameras);
  if(!names.length)throw Error('No matching view');
  const views=names.map(name=>{
    const v=cameras[name];
    if(!v||!point(v.look)||!point(v.eye??v.pos)||(v.eye!==undefined&&v.pos!==undefined)
      ||(v.fov!==undefined&&!(Number.isFinite(v.fov)&&v.fov>0&&v.fov<180))
      ||(v.interior!==undefined&&(!['house','loft'].includes(v.interior)||!v.eye))){
      throw Error('Invalid or missing camera: '+name);
    }
    return [name,v];
  });
  if(views.some(([,v])=>Boolean(v.interior)!==Boolean(views[0][1].interior))){
    throw Error('Select interior and garden cameras separately');
  }
  return views;
}
