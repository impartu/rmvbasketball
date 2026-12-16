// Standalone Node.js. Keep keys out of Git, URLs, logs and browser storage.
const {randomBytes,createCipheriv,createDecipheriv}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim();
const keyFile=path.resolve(root,git('rev-parse','--git-dir'),'Genesis preview key.txt');
function key(){
  const s=fs.readFileSync(keyFile,'utf8').trim();
  if(!/^[A-Za-z0-9_-]{43}$/.test(s))throw Error('Missing or invalid key');
  return Buffer.from(s,'base64url');
}
function seal(data){
  const iv=randomBytes(12);
  const c=createCipheriv('aes-256-gcm',key(),iv);
  return Buffer.concat([iv,c.update(data),c.final(),c.getAuthTag()]).toString('base64');
}
function open(value){
  const b=Buffer.from(value,'base64');
  const c=createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));
  c.setAuthTag(b.subarray(-16));
  return Buffer.concat([c.update(b.subarray(12,-16)),c.final()]).toString();
}
module.exports={seal,open,keyFile,root,git};
