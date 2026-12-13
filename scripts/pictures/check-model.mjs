// usage: node scripts/pictures/check-model.mjs --base <ref> [--head <ref>] [--pictures <dir>] [--model-repo <dir>] [--model-ref <ref>]
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {git,modelTree,sidecar} from './model-tree.mjs';

const IMAGE=/\.(png|jpe?g|webp|avif|gif)$/i;
const HISTORICAL='pictures/garden-architect/north-eye-before.png';

export function checkPictures({repo,base,head='HEAD',pictures='pictures',modelRepo=repo,modelRef=head}){
  const files=git(repo,'ls-tree','-rz','--name-only',head,'--',pictures).split('\0').filter(path=>IMAGE.test(path));
  const expected=modelTree(modelRepo,modelRef);
  const problems=[];
  // A push to main can change the model before a branch has incorporated it.
  if(modelRepo===repo&&base){
    const upstream=modelTree(repo,base);
    if(upstream!==expected&&upstream!==modelTree(repo,git(repo,'merge-base',base,head))){
      problems.push('The base model changed. Rebase and render from the combined model.');
    }
  }
  for(const picture of files){
    const path=sidecar(picture);
    let stamp;
    try{stamp=git(repo,'show',head+':'+path);}
    catch{problems.push(picture+': no '+path);continue;}
    if(picture===HISTORICAL){
      if(stamp!=='historical')problems.push(path+' must mark the original north view as historical.');
    }else if(stamp!==expected){
      problems.push(picture+': expected model tree '+expected+'. Render again from the current model.');
    }
  }
  return {checked:files.length,problems};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {values}=parseArgs({options:{base:{type:'string'},head:{type:'string',default:'HEAD'},pictures:{type:'string',default:'pictures'},'model-repo':{type:'string'},'model-ref':{type:'string'}}});
  if(!values.base){console.error('usage: check-model.mjs --base <ref> [--head <ref>]');process.exit(2);}
  const repo=process.cwd();
  const {checked,problems}=checkPictures({repo,base:values.base,head:values.head,pictures:values.pictures,
    modelRepo:values['model-repo']??repo,modelRef:values['model-ref']??(values['model-repo']?'HEAD':values.head)});
  for(const problem of problems)console.error(problem);
  console.log(`${checked} pictures checked, ${problems.length} problems.`);
  process.exit(problems.length?1:0);
}
