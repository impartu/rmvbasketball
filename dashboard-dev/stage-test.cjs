// Authenticate only after verifying an exact local artifact, even when checking HTTPS.
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {keyFile,git}=require('./seal.cjs');
const {output,privateInput}=require('./build.cjs');
const bytes=fs.readFileSync(path.join(output,'index.html'));
const site='https://rmvbasketball.com/genesis-preview/';
const online=process.argv.includes('--live');
(async()=>{
 const srv=http.createServer((req,res)=>{
   if(req.url!=='/genesis-preview/'){res.writeHead(404);res.end();return}
   res.setHeader('Content-Type','text/html; charset=utf-8');res.end(bytes);
 });
 if(!online)await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));
 const url=online?site:'http://127.0.0.1:'+srv.address().port+'/genesis-preview/';
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(12000);
  const errors=[],sheets=[],thirdParty=[];
  page.on('pageerror',e=>errors.push(e.name));
  page.on('request',r=>{
    const u=new URL(r.url());
    if(u.protocol==='data:')return;
    if(/googletagmanager|google-analytics|doubleclick/.test(u.hostname))errors.push('unexpected GA');
    if(u.origin!==new URL(url).origin)thirdParty.push(u.hostname);
    if(u.hostname==='docs.google.com')sheets.push(u.searchParams.get('gid'));
  });
  page.on('console',m=>{if(m.type()==='error')console.log('Browser error:',m.text().slice(0,120))});
  const response=await page.goto(url);
  assert.equal(response.status(),200);
  assert.equal(page.url(),url);
  assert.ok((await response.body()).equals(bytes),'Unrecognized deployment. Refusing to enter key');
  assert.equal(await page.locator('#hero').count(),0);
  assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);
  await page.fill('#key','A'.repeat(43));await page.click('#unlock button');
  await page.waitForFunction(()=>document.querySelector('#message').textContent.includes('Could not'));
  assert.deepEqual(thirdParty,[]);
  console.log('Locked page, wrong-key rejection, no external requests OK');
  await page.fill('#key',fs.readFileSync(keyFile,'utf8').trim());
  await page.click('#unlock button');
  await page.waitForSelector('#hero');
  await page.waitForFunction(()=>document.querySelector('#sync').textContent.includes('Last sync'));
  await page.waitForFunction(()=>!document.querySelector('.data-note'));
  assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);
  assert.equal(await page.locator('#resources [data-resource-id]').count(),13);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.equal(await page.evaluate(()=>document.querySelector('.brand img').naturalWidth),900);
  assert.deepEqual(sheets.sort(),privateInput('preview-inputs').gids.sort());
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
  await page.click('[data-action=trends]');
  const source=privateInput('team-stats');
  const rebounds=source.slice(0,4).reduce((sum,row)=>sum+row[0],0);
  assert.ok((await page.locator('#detail').innerText()).includes(rebounds+' rebounds'));
  assert.ok(await page.evaluate(()=>dataLayer.some(e=>e[1]==='genesis_dashboard_action')));
  await page.click('[data-action=close]');
  await page.click('#lock-preview');
  await page.waitForSelector('#unlock');
  assert.equal(await page.locator('#hero').count(),0);
  assert.deepEqual(errors,[]);
  if(!online){
    const receipt={head:git('rev-parse','HEAD'),blob:git('hash-object',path.join(output,'index.html'))};
    fs.writeFileSync(path.join(output,'../validated.json'),JSON.stringify(receipt));
  }
  console.log('Unlocked, both live feeds, aggregate stats, resources, mobile rendering, analytics isolation and relock OK');
 }finally{
   if(browser)await browser.close();
   srv.close();
 }
})().catch(err=>{console.error(err.name,err.message.slice(0,220));process.exitCode=1});
