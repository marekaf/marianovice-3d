// Fails when a picture a branch adds or changes was rendered from a model older than main's.
// usage: node scripts/pictures/check-model.mjs --base <ref> [--head <ref>] [--pictures <dir>] [--model-repo <dir>] [--model-ref <ref>]
// With --model-repo the pictures live in another repository and the model is that checkout at --model-ref.
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {git,newerModelCommits,sidecar} from './model-commit.mjs';

const IMAGE=/\.(png|jpe?g|webp)$/i;

export function checkPictures({repo,base,head='HEAD',pictures='pictures',modelRepo=repo,modelRefs=[head,base]}){
  const changed=git(repo,'diff','-z','--name-only','--diff-filter=AMR',`${base}...${head}`,'--',pictures).split('\0').filter(path=>IMAGE.test(path));
  const problems=[];
  for(const picture of changed){
    let commit;
    try{commit=git(repo,'show',`${head}:${sidecar(picture)}`);}
    catch{problems.push(`${picture}: no ${sidecar(picture)}. Commit the marianovice-3d model commit the picture was rendered from there; gen.mjs writes it.`);continue;}
    if(!/^[0-9a-f]{40}$/.test(commit)){problems.push(`${picture}: ${sidecar(picture)} does not hold a full commit hash.`);continue;}
    const newer=newerModelCommits(modelRepo,commit,modelRefs);
    if(newer===null)problems.push(`${picture}: model commit ${commit} is not in the history of the branch or of main. Render again from main.`);
    else if(newer.length)problems.push(`${picture}: rendered from model ${commit.slice(0,9)}, and main changed the model since:\n${newer.map(line=>`  ${line}`).join('\n')}\n  Render the picture again from main's model; in marianovice-3d rebase on main first.`);
  }
  return {checked:changed.length,problems};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {values}=parseArgs({options:{base:{type:'string'},head:{type:'string',default:'HEAD'},pictures:{type:'string',default:'pictures'},'model-repo':{type:'string'},'model-ref':{type:'string'}}});
  if(!values.base){console.error('usage: check-model.mjs --base <ref> [--head <ref>] [--pictures <dir>] [--model-repo <dir>] [--model-ref <ref>]');process.exit(2);}
  const repo=process.cwd();
  const separate=values['model-repo']!==undefined;
  const {checked,problems}=checkPictures({repo,base:values.base,head:values.head,pictures:values.pictures,
    modelRepo:separate?values['model-repo']:repo,
    modelRefs:separate?[values['model-ref']??'HEAD']:[values.head,values.base]});
  for(const problem of problems)console.error(problem);
  console.log(`${checked} changed pictures checked, ${problems.length} stale or without a model commit.`);
  process.exit(problems.length?1:0);
}
