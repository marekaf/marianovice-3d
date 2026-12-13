import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,realpathSync} from 'node:fs';
import {basename,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const inputs={'':['js','html','jpg'],'docs/':['js','html']};
const gitOptions={encoding:'utf8',stdio:['pipe','pipe','pipe']};
export const git=(cwd,...args)=>execFileSync('git',args,{...gitOptions,cwd}).trim();
export const sidecar=file=>file.replace(/\.[^./]+$/,'.model');

// Build a tree with the original blob IDs, modes and directory names, independent of commit history.
export function modelTree(repo,ref='HEAD'){
  const entries=git(repo,'ls-tree','-rz','--full-tree',ref).split('\0').filter(Boolean);
  function tree(prefix){
    const files=[];
    for(const entry of entries){
      const tab=entry.indexOf('\t');
      const path=entry.slice(tab+1);
      if(!path.startsWith(prefix))continue;
      const name=path.slice(prefix.length);
      if(!name.includes('/')&&inputs[prefix].some(ext=>name.endsWith('.'+ext))){
        files.push(entry.slice(0,tab+1)+name+'\0');
      }
    }
    if(!prefix){
      const docs=tree('docs/');
      if(docs)files.push('040000 tree '+docs+'\tdocs\0');
    }
    if(!files.length)return null;
    return execFileSync('git',['mktree','-z'],{...gitOptions,cwd:repo,input:files.join('')}).trim();
  }
  const hash=tree('');
  if(!hash)throw new Error('No model inputs at '+ref);
  return hash;
}

export function currentModelTree(repo){
  const paths=Object.entries(inputs).flatMap(([prefix,exts])=>exts.map(ext=>':(glob)'+prefix+'*.'+ext));
  const dirty=git(repo,'status','--porcelain','--untracked-files=all','--',...paths);
  if(dirty)throw new Error('Uncommitted model files:\n'+dirty);
  return modelTree(repo);
}

export function renderTree(files){
  const hashes=new Set(files.map(file=>{
    const path=sidecar(file);
    if(!existsSync(path))throw new Error(basename(file)+' has no '+basename(path)+'. Render the view again.');
    const hash=readFileSync(path,'utf8').trim();
    if(!/^[0-9a-f]{40}$/.test(hash))throw new Error(path+' needs a model tree hash.');
    return hash;
  }));
  if(hashes.size!==1)throw new Error('The renders come from different model trees.');
  return [...hashes][0];
}

// A picture is painted over a render of this checkout's model, never over an earlier picture.
export function renderInput(files,repo){
  const pictures=resolve(realpathSync(repo),'pictures')+sep;
  const final=files.find(file=>existsSync(file)&&realpathSync(file).startsWith(pictures));
  if(final)throw new Error(final+' is a finished picture. Render the view from the model.');
  const hash=renderTree(files);
  if(hash!==currentModelTree(repo))throw new Error('The renders come from another model than this checkout. Render the views again.');
  return hash;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  console.log(currentModelTree(fileURLToPath(new URL('../../',import.meta.url))));
}
