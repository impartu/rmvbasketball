// Run against a loopback-only preview, with Playwright on NODE_PATH and Chrome installed.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base='http://127.0.0.1:8743/';
const original=fs.readFileSync(__dirname+'/../genesis/index.html','utf8');
const resources=s=>Array.from(s.matchAll(/data-resource-id="([^"]+)" data-resource-name="([^"]+)" href="([^"]+)"/g),m=>m.slice(1));
const preview=fs.readFileSync(__dirname+'/../genesis-preview/index.html','utf8');
assert.equal(resources(original).length,13);
assert.equal(resources(preview).length,13);
assert.equal(preview.slice(preview.indexOf('// Genesis resource-click')),original.slice(original.indexOf('// Genesis resource-click')));
console.log('13 sample resources and original GA listener present');
const csv=(...rows)=>rows.map(row=>row.map(s=>'"'+s.replaceAll('"','""')+'"').join(',')).join('\r\n');
const schedule=note=>csv(['Status','Tournament','Starts','Ends','Notes','Venue','Schedule Modified','Source'],
  ['Confirmed','Example Invitational','Sat, Nov 14','Sun, Nov 15',note,'Example City HS','2026-11-11T08:15:00-08:00','private "source"\nsecond line'],
  ['OFF','','Sat, Dec 26','Sun, Dec 27','','','',''],
  ['Tentative','New Year','Sat, Jan 2','Sun, Jan 3','','Pending','','']);
const note='Example Invitational, 9U Pool A. Example City High School, 123 Demo Road, Example City, CA 00000 (not Old Gym). Sat 11/14: 12:15pm vs Example Falcons (Court 1); 2:05pm vs Example Bears (Court 1). Sun 11/15: 8:00am vs Example Otters (Court 2); 9:50am semifinal (tentative, if top 4: 1st vs 4th Court 2, 2nd vs 3rd Court 1); final 11:40am Court 2.';
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const context=await browser.newContext({viewport:{width:375,height:812},timezoneId:'America/New_York'});
 const p=await context.newPage(),errors=[];
 p.setDefaultTimeout(4500);
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 await p.clock.setFixedTime(new Date('2026-11-11T20:30Z'));
 let response=schedule(note);
 await p.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin===new URL(base).origin)return route.continue();
   if(url.hostname==='example.invalid'){
     const body=url.searchParams.get('gid')==='101'?'Record,Trophies\n10-2,5':response;
     return route.fulfill({status:body?200:503,body,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'text/csv'}});
   }
   if(url.hostname.includes('googletagmanager'))errors.push('GA network request');
   return route.abort();
 });
 await p.addInitScript(()=>{navigator.share=async v=>{window.shared=v.text}});
 const ready=async()=>p.waitForFunction(()=>!document.querySelector('[data-action="refresh"]').disabled);
 const action=a=>p.locator('[data-action="'+a+'"]:visible').last().click();
 const content=id=>p.locator('#'+id).innerText();
 const refresh=async()=>{await action('refresh');await ready()};
 await p.goto(base+'?fixtures');await ready();
 assert.match(await content('sync'),/8:15 AM PT/);
 assert.match(await content('hero'),/12:15 PM PT/);
 assert.match(await p.locator('.primary').first().getAttribute('href'),/123/);
 await action('day');
 assert.match(await content('week'),/Top four only/);
 await p.locator("#week .game").nth(1).evaluate(el=>el.scrollIntoView({block:"center"}));
 await p.locator('#week .game').filter({hasText:/Semifinal/}).click();
 assert.match(await content('detail'),/Semifinal/);
 await p.locator('dialog [data-action=calendar]').click();
 const file=decodeURIComponent(await p.locator('[download]').getAttribute('href'));
 assert.match(file,/STATUS:TENTATIVE/);assert.match(file,/20261115T095000/);
 assert.match(file,/20261115T105000/);
 assert.match(await p.locator('[data-action=google_calendar]').getAttribute('href'),/America%2FLos_Angeles/);
 await action('close');
 await action('shareweek');assert.match(await p.evaluate(()=>window.shared),/If Genesis wins/);
 await action('season');assert.match(await content('detail'),/New Year/);assert.doesNotMatch(await content('detail'),/Dec 26/);await action('close');
 await action('trends');assert.match(await content('detail'),/97 rebounds/);await action('close');
 await p.locator('.story').first().click();assert.match(await content('detail'),/35-18/);await action('close');
 await p.evaluate(()=>{document.addEventListener('click',e=>e.preventDefault(),{once:true});document.querySelector('[data-resource-id=sample_1] b').click()});
 const events=await p.evaluate(()=>dataLayer.map(a=>[a[1],a[2]]));
 assert(events.some(([k,v])=>k==='genesis_resource_click'&&v.resource_name==='Sample 1'&&!v.destination_url.includes('?')));
 assert(events.some(([k,v])=>k==='genesis_dashboard_action'&&v.feature==='calendar'));
 console.log('Pacific time, scenarios, calendar, directions, share text, recaps and GA queue OK');
 response=schedule(note.replace('12:15pm','12:45pm').replace('Court 1','Court 3'));
 await refresh();assert.match(await content('hero'),/12:45 PM PT/);assert.match(await content('hero'),/Court 3/);
 assert.match(await content('sync'),/changed/);
 const last=await p.evaluate(()=>localStorage.getItem('genesis:season-26:schedule-v1'));
 assert(!last.includes('private')&&!last.includes('9U Pool A'));
 for(const bad of ['', 'Starts,Ends\n1,2', '"truncated']){
   response=bad;await refresh();assert.match(await content('sync'),/failed/);assert.match(await content('hero'),/12:45/);
   assert.equal(await p.evaluate(()=>localStorage.getItem('genesis:season-26:schedule-v1')),last);
 }
 response=schedule('unexpected note <img src=x onerror=alert(1)>');await refresh();
 assert.doesNotMatch(await content('hero'),/12:45|12:15|unexpected/);assert.match(await content('week'),/Game details changed/);
 const structured=games=>csv(['Starts','Ends','Venue','Tournament','Status','Notes','Public Games','Public Address'],
 ['2026-11-14','2026-11-15','Example gym','Example Open','Tentative','',JSON.stringify(games),'Example address']);
 response=structured([{date:'2026-11-14',time:'14:05',opponent:'Example team',court:'4'}]);await refresh();
 assert.match(await content('hero'),/2:05 PM PT/);assert.match(await content('hero'),/Tentative/);
 response=structured([{date:'2026-11-14',time:'25:25',opponent:'Example team',court:'4'}]);await refresh();
 assert.match(await content('week'),/could not be verified/);
 response=schedule(note);
 await p.clock.setFixedTime(new Date('2026-11-14T21:01Z'));await refresh();
 assert.match(await content('hero'),/EXAMPLE BEARS/i);
 await p.clock.setFixedTime(new Date('2026-11-16T09:01Z'));await refresh();
 assert.match(await content('hero'),/NEW YEAR/i);
 console.log('Changed time/court, malformed notes, failures, last good cache and season rollover OK');
 await p.goto(base+'?sample');await action('activity');await action('vote');
 assert.match(await content('detail'),/2 of 10/);
 await action('close');await action('create');await action('new');assert.match(await content('detail'),/Family meetup/);
 await p.reload();assert.match(await content('detail'),/Family meetup/);
 assert.deepEqual(errors,[]);console.log('Local demo creation, vote, deep link and no GA traffic OK');
 }finally{await browser.close()}
})()
