// Compose a preview-only commit without checking out, merging or pushing main.
// Publishing requires a separate explicit non-force push of the inspected SHA.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const {root,git}=require('./seal.cjs');
const {output}=require('./build.cjs');
const branch='codex/genesis-dashboard',file='genesis-preview/index.html';
const base=git('rev-parse','refs/remotes/origin/main');
const head=git('rev-parse','HEAD');
assert.equal(git('branch','--show-current'),branch);
assert.equal(git('status','--porcelain'),'','Commit and review all changes before preparing a preview');
assert.equal(git('rev-parse','refs/remotes/origin/'+branch),head,'Push only the reviewed dev branch first');
assert.equal(git('remote','get-url','--push','origin'),'https://github.com/impartu/rmvbasketball.git');
assert.equal(git('show',base+':CNAME'),'rmvbasketball.com');
const existing=git('ls-tree','-r','--name-only',base,'--','genesis-preview');
assert.ok(!existing || existing===file,'Unexpected files under preview path');
const dir=fs.mkdtempSync(path.join(root,'.git','release-'));
const run=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',env:{...process.env,GIT_INDEX_FILE:path.join(dir,'index')}}).trim();
run('read-tree',base);
let message='Genesis hub: publish encrypted preview from '+head.slice(0,12);
if(process.argv[2]==='--rollback'){
  const sha=process.argv[3];
  assert.match(sha,/^[a-f0-9]{40}$/);
  run('merge-base','--is-ancestor',sha,base);
  const old=git('ls-tree','-r','--name-only',sha,'--','genesis-preview');
  if(old){
    assert.equal(old,file);
    const previous=git('show',sha+':'+file);
    assert.ok(previous.includes('crypto.subtle.decrypt')&&previous.includes('noindex,nofollow'));
    run('update-index','--add','--cacheinfo','100644',git('rev-parse',sha+':'+file),file);
  }else run('update-index','--force-remove',file);
  message='Genesis hub: restore preview path to '+sha.slice(0,12);
}else{
  assert.equal(process.argv.length,2);
  const target=path.join(output,'index.html');
  const receipt=JSON.parse(fs.readFileSync(path.join(output,'../validated.json'),'utf8'));
  const blob=git('hash-object','-w',target);
  assert.deepEqual(receipt,{head,blob},'Build and test this exact artifact first');
  run('update-index','--add','--cacheinfo','100644',blob,file);
}
const tree=run('write-tree');
assert.equal(run('diff','--name-only',base,tree),file);
assert.equal(run('rev-parse',base+':genesis'),run('rev-parse',tree+':genesis'));
const candidate=run('commit-tree',tree,'-p',base,'-m',message);
console.log({base,candidate});
console.log(run('diff','--stat',base,candidate));
console.log('Local only. Review before publishing. Do not merge the development branch.');
