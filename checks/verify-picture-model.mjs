import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {checkPictures} from '../scripts/pictures/check-model.mjs';
import {git,modelCommit,renderCommit} from '../scripts/pictures/model-commit.mjs';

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
  const first=commit(dir,{'layout.js':'pond 2.4\n','README.md':'garden\n'},'model the pond');
  assert.equal(modelCommit(dir),first);
  commit(dir,{'README.md':'garden and house\n','package.json':'{}\n'},'docs only');
  assert.equal(modelCommit(dir),first,'Markdown and package files are not the model');
  writeFileSync(join(dir,'layout.js'),'pond 3\n');
  assert.throws(()=>modelCommit(dir),/Uncommitted model files/);
  git(dir,'checkout','-q','layout.js');

  writeFileSync(join(root,'render.png'),'png');
  assert.throws(()=>renderCommit([join(root,'render.png')]),/has no render\.model/,'An old picture without a model commit is not a render');
  writeFileSync(join(root,'render.model'),`${first}\n`);
  assert.equal(renderCommit([join(root,'render.png')]),first);

  git(dir,'branch','fresh');
  git(dir,'checkout','-q','-b','picture');
  commit(dir,{'pictures/pond-v1.jpg':'jpg','pictures/pond-v1.model':`${first}\n`},'add pond picture');
  assert.deepEqual(checkPictures({repo:dir,base:'main'}),{checked:1,problems:[]});

  git(dir,'checkout','-q','main');
  commit(dir,{'docs/garden-constraints.md':'notes\n'},'docs on main');
  git(dir,'checkout','-q','picture');
  assert.deepEqual(checkPictures({repo:dir,base:'main'}).problems,[],'A change on main outside the model keeps the picture current');

  git(dir,'checkout','-q','main');
  commit(dir,{'sauna-model.js':'no hot tub\n'},'remove the hot tub');
  git(dir,'checkout','-q','picture');
  const stale=checkPictures({repo:dir,base:'main'});
  assert.equal(stale.problems.length,1);
  assert.match(stale.problems[0],/pictures\/pond-v1\.jpg: rendered from model .* remove the hot tub/s);

  git(dir,'checkout','-q','-b','no-sidecar','fresh');
  commit(dir,{'pictures/sauna-v1.jpg':'jpg'},'add picture without model commit');
  assert.match(checkPictures({repo:dir,base:'main'}).problems[0],/no pictures\/sauna-v1\.model/);

  git(dir,'checkout','-q','-b','unknown','fresh');
  commit(dir,{'pictures/sauna-v2.jpg':'jpg','pictures/sauna-v2.model':`${'1'.repeat(40)}\n`},'add picture from a lost commit');
  assert.match(checkPictures({repo:dir,base:'main'}).problems[0],/is not in the history/);

  git(dir,'checkout','-q','-b','sibling','fresh');
  const sibling=commit(dir,{'layout.js':'pond 5\n'},'move the pond on another branch');
  git(dir,'checkout','-q','-b','from-sibling','fresh');
  commit(dir,{'pictures/jezírko.jpg':'jpg','pictures/jezírko.model':`${sibling}\n`},'add picture rendered on another branch');
  const fromSibling=checkPictures({repo:dir,base:'main'});
  assert.equal(fromSibling.checked,1,'A non-ASCII picture name is checked');
  assert.match(fromSibling.problems[0],/jezírko\.jpg: model commit .* is not in the history/,'A render from a branch the picture branch does not hold is not current');

  git(dir,'checkout','-q','-b','own-change','fresh');
  const pictureHead=commit(dir,{'pictures/pond-v2.jpg':'jpg','pictures/pond-v2.model':`${first}\n`},'add picture');
  git(dir,'checkout','-q','-b','stack-top');
  commit(dir,{'layout.js':'pond 4\n'},'move the pond after rendering');
  assert.equal(checkPictures({repo:dir,base:pictureHead}).checked,0,'The immediate parent hides the picture change');
  assert.match(checkPictures({repo:dir,base:'fresh'}).problems[0],/move the pond after rendering/,'A model change above a picture in the stack makes it stale');
  commit(dir,{'pictures/pond-v2.jpg':'new jpg','pictures/pond-v2.model':`${modelCommit(dir)}\n`},'render the new pond');
  assert.deepEqual(checkPictures({repo:dir,base:'fresh'}),{checked:1,problems:[]});

  const house=repo('house');
  commit(house,{'README.md':'house\n'},'start');
  git(house,'checkout','-q','-b','render');
  commit(house,{'outputs/renders/garage/north.png':'png','outputs/renders/garage/north.model':`${first}\n`,'outputs/renders/garage/README.md':'garage\n'},'add garage render');
  const separate=pictureModel=>checkPictures({repo:house,base:'main',pictures:'outputs/renders',modelRepo:dir,modelRefs:[pictureModel]});
  assert.deepEqual(separate('fresh').problems,[]);
  assert.match(separate('main').problems[0],/outputs\/renders\/garage\/north\.png: .*remove the hot tub/s);
}finally{
  rmSync(root,{recursive:true,force:true});
}
