// Generate an encrypted static preview. Never upload the source directory.
const fs=require('node:fs');
const path=require('node:path');
const {seal,open,root}=require('./seal.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const privateInput=name=>JSON.parse(open(fs.readFileSync(path.join(root,'.git',name+'.sealed'),'utf8')));
const src=path.join(root,'genesis-preview');
const output=path.join(root,'.git','staging','genesis-preview');
function replaceOnce(text,pattern,replacement){
  if((text.match(new RegExp(pattern,'g'))||[]).length!==1)throw Error('Unexpected template: '+pattern);
  return text.replace(pattern,()=>replacement);
}
function build(){
  if(!fs.lstatSync(path.join(root,'.git')).isDirectory())throw Error('Use a standard development clone');
  const boxes=privateInput('team-stats');
  if(boxes.length!==8||!boxes.every(r=>r.length===4&&r.every(n=>Number.isInteger(n)&&n>=0)))throw Error('Invalid totals');
  let html=fs.readFileSync(path.join(src,'index.html'),'utf8');
  html=replaceOnce(html,/const sampleStats=true;\s+const boxes=.*?;/,'const sampleStats=false;\nconst boxes='+JSON.stringify(boxes)+';');
  const cfg=privateInput('preview-inputs');
  for(const name of ['event','syntax','venue','dataSource','results','weekends']){
    const start='/* BEGIN '+name+' */',end='/* END '+name+' */';
    const i=html.indexOf(start),j=html.indexOf(end);
    if(i<0||j<=i||!cfg[name])throw Error('Check fixture '+name);
    html=html.slice(0,i)+cfg[name]+html.slice(j+end.length);
  }
  html=replaceOnce(html,/<section id="resources">[\s\S]*?<\/section>/,cfg.resources);
  html=replaceOnce(html,/<aside id="sample-only".*?<\/aside>/,'');
  html=replaceOnce(html,/const demo = .*?;/,'const demo = false;');
  html=html.replaceAll("{Record:'10-2',Trophies:'2'}","{Record:'"+cfg.summary+"',Trophies:'"+cfg.trophies+"'}");
  html=html.replace("read('101'","read('"+cfg.gids[0]+"'").replace("read('102'","read('"+cfg.gids[1]+"'");
  const contract=s=>Array.from(s.matchAll(/data-resource-id="([^"]+)" data-resource-name="([^"]+)" href="([^"]+)"/g),m=>m.slice(1));
  const expected=contract(fs.readFileSync(path.join(root,'genesis','index.html'),'utf8'));
  if(expected.length!==13||JSON.stringify(contract(html))!==JSON.stringify(expected))throw Error('Review production link changes');
  html=replaceOnce(html,/<head>/,'<head><meta name="referrer" content="no-referrer">');
  html=replaceOnce(html,/<title>.*?<\/title>/,'<title>Preview · Genesis Family Hub</title>');
  html=replaceOnce(html,/<body id="home">/,'<body id="home"><div style="background:#191a20;color:white;text-align:center;font-size:13px;line-height:44px">Private preview · Analytics off <button style="display:inline;padding:0 12px;color:white;text-decoration:underline" id="lock-preview">Lock</button></div>');
  html=replaceOnce(html,/const hub='[^']+';/,"const hub='https://rmvbasketball.com/genesis-preview/';");
  html=replaceOnce(html,/const cacheKey='[^']+';/,
    "const cacheKey='preview'; const localStorage={getItem(){return null},setItem(){}};\n"+
    "document.getElementById('lock-preview').onclick=()=>location.reload();\n"+
    "addEventListener('pageshow',event=>{if(event.persisted)location.reload()});");
  // Prevent production tracking and persistence even when a preview shares the origin.
  if(/googletagmanager|google-analytics|G-855PPNGNJT|window\.localStorage|sessionStorage|<script[^>]+src=/i.test(html)||
     !html.includes('noindex,nofollow')||!html.includes('Private preview')||html.includes('example.invalid'))throw Error('Preview isolation check failed');
  // Everything including the artwork travels in one revision for atomic rollback.
  for(const [name,type] of [['logo.png','png'],['icon-32.png','png'],['icon-192.png','png'],['apple-touch-icon.png','png'],['ball.webp','webp']]){
    const uri='data:image/'+type+';base64,'+fs.readFileSync(path.join(src,name)).toString('base64');
    html=html.replaceAll('"'+name+'"','"'+uri+'"').replaceAll('url('+name+')','url('+uri+')');
  }
  const sealed=seal(html);
  if(open(sealed)!==html)throw Error('Payload verification failed');
  const artifact=replaceOnce(read('gate.html'),/PREVIEW_PAYLOAD/,sealed);
  if(!artifact.includes('noindex,nofollow')||/https:\/\/docs.google.com\/spreadsheets|G-855PPNGNJT|google-analytics|data-resource-id/.test(artifact))throw Error('Unexpected public data');
  fs.mkdirSync(output,{recursive:true,mode:0o700});
  fs.writeFileSync(path.join(output,'index.html'),artifact);
  console.log('Encrypted preview ready in .git/staging/genesis-preview/ ('+Buffer.byteLength(artifact)+' bytes)');
}
if(require.main===module)build();
module.exports={build,output,privateInput};
