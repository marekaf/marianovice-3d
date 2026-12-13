// The model commit a picture was rendered from, kept in <picture stem>.model next to it.
// usage: node scripts/pictures/model-commit.mjs   prints the last commit that changed the model
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {basename} from 'node:path';
import {fileURLToPath} from 'node:url';

// What the viewers load. Scripts, checks, pictures and Markdown are not the model.
export const MODEL_PATHS=[':(glob)*.js',':(glob)*.html',':(glob)*.jpg',':(glob)docs/*.js',':(glob)docs/*.html'];

export const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
export const sidecar=file=>file.replace(/\.[^./]+$/,'')+'.model';

export function modelCommit(repo){
  const dirty=git(repo,'status','--porcelain','--untracked-files=no','--',...MODEL_PATHS);
  if(dirty)throw new Error(`Commit the model before rendering. Uncommitted model files:\n${dirty}`);
  return git(repo,'log','-1','--format=%H','--',...MODEL_PATHS);
}

// A picture made from another picture keeps the commit of the render behind it.
export function renderCommit(files){
  const commits=new Set(files.map(file=>{
    const path=sidecar(file);
    if(!existsSync(path))throw new Error(`${file} has no ${basename(path)}. Render it with render-view.mjs from the current model.`);
    return readFileSync(path,'utf8').trim();
  }));
  if(commits.size>1)throw new Error(`The renders come from different model commits: ${[...commits].join(', ')}`);
  return [...commits][0];
}

// Model commits reachable from refs but not from commit; null when commit is not in the history of refs[0].
export function newerModelCommits(repo,commit,refs){
  try{git(repo,'merge-base','--is-ancestor',commit,refs[0]);}catch{return null;}
  return git(repo,'log','--format=%h %s',...refs,`^${commit}`,'--',...MODEL_PATHS).split('\n').filter(Boolean);
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  try{console.log(modelCommit(fileURLToPath(new URL('../../',import.meta.url))));}catch(error){console.error(error.message);process.exit(1);}
}
