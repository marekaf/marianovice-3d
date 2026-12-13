// usage: node scripts/pictures/check-model.mjs [--base <ref>] [--head <ref>] [--pictures <dir>] [--model-repo <dir>] [--model-ref <ref>] [--report]
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {git,modelTree,sidecar} from './model-tree.mjs';

const IMAGE=/\.(png|jpe?g|webp|avif|gif)$/i;
const HISTORICAL='pictures/garden-architect/north-eye-before.png';

// With a base, only pictures the branch adds or changes (image or stamp) must match the model;
// the others are reported as stale. Without a base every picture must match.
export function checkPictures({repo,base,head='HEAD',pictures='pictures',modelRepo=repo,modelRef=head}){
  const blobs=ref=>new Map(git(repo,'ls-tree','-rz',ref,'--',pictures).split('\0').filter(Boolean).map(entry=>{
    const tab=entry.indexOf('\t');
    return [entry.slice(tab+1),entry.slice(0,tab).split(' ')[2]];
  }));
  const now=blobs(head);
  const files=[...now.keys()].filter(path=>IMAGE.test(path));
  const expected=modelTree(modelRepo,modelRef);
  const problems=[],stale=[];
  let changed=null;
  const images=new Set(),stamped=new Set();
  if(base){
    const fork=git(repo,'merge-base',base,head);
    const before=blobs(fork);
    for(const [path,blob] of before)if(IMAGE.test(path)){images.add(blob);stamped.add(blob+' '+before.get(sidecar(path)));}
    changed=new Set(git(repo,'diff','-z','--name-only','--no-renames',fork,head,'--',pictures).split('\0').filter(Boolean));
    const touched=files.some(picture=>changed.has(picture)||changed.has(sidecar(picture)));
    // A push to main can change the model before a branch has incorporated it.
    if(touched&&modelRepo===repo){
      const upstream=modelTree(repo,base);
      if(upstream!==expected&&upstream!==modelTree(repo,fork)){
        problems.push('The base model changed. Rebase and render from the combined model.');
      }
    }
  }
  for(const picture of files){
    const path=sidecar(picture);
    const strict=!changed||changed.has(picture)||changed.has(path);
    const report=strict?problems:stale;
    // Only a render writes a stamp, so an image the base already held, under any name, keeps the stamp it had there.
    const image=now.get(picture);
    if(images.has(image)&&!stamped.has(image+' '+now.get(path))){problems.push(path+' changed and '+picture+' did not. Render the view again.');continue;}
    let stamp;
    try{stamp=git(repo,'show',head+':'+path);}
    catch{report.push(picture+': no '+path);continue;}
    if(picture===HISTORICAL){
      if(stamp!=='historical')report.push(path+' must mark the original north view as historical.');
    }else if(stamp!==expected){
      report.push(picture+': expected model tree '+expected+'. Render again from the current model.');
    }
  }
  return {checked:files.length,problems,stale};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {values}=parseArgs({options:{base:{type:'string'},head:{type:'string',default:'HEAD'},pictures:{type:'string',default:'pictures'},'model-repo':{type:'string'},'model-ref':{type:'string'},report:{type:'boolean'}}});
  if(!values.base&&!values.report){console.error('usage: check-model.mjs --base <ref> [--head <ref>], or --report');process.exit(2);}
  const repo=process.cwd();
  const {checked,problems,stale}=checkPictures({repo,base:values.base,head:values.head,pictures:values.pictures,
    modelRepo:values['model-repo']??repo,modelRef:values['model-ref']??(values['model-repo']?'HEAD':values.head)});
  for(const problem of problems)(values.report?console.log:console.error)(problem);
  for(const picture of stale)console.log('stale: '+picture);
  console.log(`${checked} pictures checked, ${problems.length} problems, ${stale.length} stale and not changed here.`);
  process.exit(problems.length&&!values.report?1:0);
}
