import assert from 'node:assert/strict';
import {chmodSync,mkdirSync,mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {checkPictures} from '../scripts/pictures/check-model.mjs';
import {git,currentModelTree,modelTree,renderInput,renderTree} from '../scripts/pictures/model-tree.mjs';

const root=mkdtempSync(join(tmpdir(),'picture-model-'));
process.env.GIT_AUTHOR_NAME=process.env.GIT_COMMITTER_NAME='Test';
process.env.GIT_AUTHOR_EMAIL=process.env.GIT_COMMITTER_EMAIL='test@example.invalid';

function repo(name){
  const dir=join(root,name);
  mkdirSync(dir);
  git(dir,'init','-q','-b','main');
  return dir;
}
function commit(dir,files,message){
  for(const [path,text] of Object.entries(files)){
    mkdirSync(dirname(join(dir,path)),{recursive:true});
    writeFileSync(join(dir,path),text);
  }
  git(dir,'add','-A');
  git(dir,'-c','commit.gpgsign=false','commit','-q','-m',message);
  return git(dir,'rev-parse','HEAD');
}

try{
  const dir=repo('model');
  const source={'layout.js':'pond 2.4\n','docs/view.html':'garden\n'};
  const first=commit(dir,source,'model the pond');
  const hash=currentModelTree(dir);
  assert.equal(hash,git(dir,'rev-parse','HEAD^{tree}'),'The stamp is a real Git tree');
  commit(dir,{'README.md':'garden\n','docs/notes.md':'notes','scripts/gen.js':'tool'},'notes and tools');
  assert.equal(currentModelTree(dir),hash);
  writeFileSync(join(dir,'layout.js'),'pond 3\n');
  assert.throws(()=>currentModelTree(dir),/Uncommitted model files/);
  git(dir,'checkout','-q','layout.js');

  const render=join(root,'render.png');
  assert.throws(()=>renderTree([render]),/has no render\.model/);
  writeFileSync(join(root,'render.model'),hash+'\n');
  assert.equal(renderTree([render]),hash);
  assert.equal(renderInput([render],dir),hash);
  mkdirSync(join(dir,'pictures'));
  writeFileSync(join(dir,'pictures','final.png'),'png');
  writeFileSync(join(dir,'pictures','final.model'),hash+'\n');
  assert.throws(()=>renderInput([join(dir,'pictures','final.png')],dir),/finished picture/);
  symlinkSync(join(dir,'pictures','final.png'),join(root,'linked.png'));
  writeFileSync(join(root,'linked.model'),hash+'\n');
  assert.throws(()=>renderInput([join(root,'linked.png')],dir),/finished picture/);
  rmSync(join(dir,'pictures'),{recursive:true});
  writeFileSync(join(root,'render.model'),first+'\n');
  assert.throws(()=>renderInput([render],dir),/another model than this checkout/);
  writeFileSync(join(root,'render.model'),hash+'\n');
  writeFileSync(join(root,'other.model'),first+'\n');
  assert.throws(()=>renderTree([render,join(root,'other.png')]),/different model trees/);

  const views={'pictures/jezírko.jpg':'jpg','pictures/jezírko.model':hash+'\n',
    'pictures/garden-architect/north-eye-before.png':'original',
    'pictures/garden-architect/north-eye-before.model':'historical\n'};
  const check=(base='main')=>checkPictures({repo:dir,base});
  git(dir,'checkout','-q','-b','pictures');
  commit(dir,views,'add pictures');
  assert.deepEqual(check(),{checked:2,problems:[],stale:[]});
  const parent=git(dir,'rev-parse','HEAD');
  git(dir,'checkout','-q','-b','stack-top');
  commit(dir,{'docs/view.html':'different'},'change model above pictures');
  const modelOnly=check(parent);
  assert.equal(modelOnly.checked,2);
  assert.deepEqual(modelOnly.problems,[],'A change without pictures passes on a newer model');
  assert.equal(modelOnly.stale.length,1);
  assert.match(modelOnly.stale[0],/jezírko.jpg: expected model tree/);
  const stack=check();
  assert.equal(stack.problems.length,1,'A picture changed lower in the stack must match the model at its top');
  assert.match(stack.problems[0],/jezírko.jpg: expected model tree/);
  const updated=modelTree(dir);
  const refreshed={'pictures/jezírko.jpg':'new','pictures/jezírko.model':updated+'\n'};
  commit(dir,refreshed,'render from new model');
  assert.deepEqual(check(),{checked:2,problems:[],stale:[]});

  git(dir,'checkout','-q','main');
  commit(dir,{...views,...refreshed,'docs/view.html':'different'},'land as one commit');
  assert.equal(currentModelTree(dir),updated);
  assert.deepEqual(check('stack-top'),{checked:2,problems:[],stale:[]});
  git(dir,'checkout','-q','pictures');
  assert.match(check().problems[0],/base model changed/);
  git(dir,'checkout','-q','main');
  commit(dir,{'pictures/unmarked.png':'png','pictures/false.jpg':'jpg','pictures/false.model':'historical',
    'pictures/old.webp':'webp','pictures/old.model':first},'add missing and invalid stamps');
  git(dir,'checkout','-q','-b','model-only');
  commit(dir,{'layout.js':'pond 3\n'},'change the model only');
  const unchanged=check();
  assert.deepEqual(unchanged.problems,[],'A model change without pictures passes');
  assert.equal(unchanged.stale.length,4,'Every unchanged picture on the older model is reported stale');
  git(dir,'checkout','-q','-b','restamp');
  commit(dir,{'pictures/jezírko.model':modelTree(dir)+'\n'},'stamp without rendering');
  assert.deepEqual(check().problems,['pictures/jezírko.model changed and pictures/jezírko.jpg did not. Render the view again.']);
  chmodSync(join(dir,'pictures/jezírko.jpg'),0o755);
  commit(dir,{},'change only the mode of the picture');
  assert.equal(check().problems.length,1,'A mode change is not a new picture');
  git(dir,'mv','pictures/jezírko.jpg','pictures/pond.jpg');
  git(dir,'mv','pictures/jezírko.model','pictures/pond.model');
  commit(dir,{},'rename the picture and its stamp');
  assert.deepEqual(check().problems,['pictures/pond.model changed and pictures/pond.jpg did not. Render the view again.'],'A rename is not a new picture');
  git(dir,'checkout','-q','main');
  assert.deepEqual(check().problems,[]);
  const invalid=checkPictures({repo:dir});
  assert.equal(invalid.checked,5);
  assert.equal(invalid.problems.length,3);
  assert(invalid.problems.some(p=>p.includes('no pictures/unmarked.model')));
  assert(invalid.problems.some(p=>p.includes('false.jpg')));
  assert(invalid.problems.some(p=>p.includes('old.webp')));

  const house=repo('house');
  commit(house,{'outputs/renders/garage/north.png':'png','outputs/renders/garage/north.model':hash},'add garage render');
  const separate=modelRef=>checkPictures({repo:house,pictures:'outputs/renders',modelRepo:dir,modelRef});
  assert.deepEqual(separate(first).problems,[]);
  assert.match(separate('main').problems[0],/north.png: expected model tree/);
}finally{
  rmSync(root,{recursive:true,force:true});
}
