// Synthetic layout smoke test. Launch from a separate local directory, outside public assets.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const os=require('node:os'), path=require('node:path'), fs=require('node:fs');
const dest=fs.mkdtempSync(path.join(os.tmpdir(),'genesis-layout-'));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
   const page=await browser.newPage();
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{
     if(/googletagmanager|google-analytics/.test(r.url()))errors.push('GA request in preview');
   });
   await page.goto('http://127.0.0.1:8743/',{waitUntil:'networkidle'});
   await page.waitForFunction(()=>!document.querySelector('[data-action=refresh]').disabled);
   console.log('Example preview',await page.locator('#hero').innerText(),await page.locator('#sync').innerText());
   assert.match(await page.locator('#sync').innerText(),/Sample schedule/);

   for(const [width,height] of [[1440,1000],[320,568],[360,800],[375,812],[390,844],[430,932],[768,1024],[820,1100]]){
     await page.setViewportSize({width,height});
     await page.evaluate(()=>document.fonts.ready);
     const dims=await page.evaluate(()=>({
        width:document.documentElement.scrollWidth,
        short:[...document.querySelectorAll('a,button')].filter(e=>e.offsetHeight && e.offsetHeight<44).map(e=>e.textContent)
     }));
     assert.equal(dims.width,width);
     assert.deepEqual(dims.short,[]);
     console.log(width,height,'OK');
     await page.screenshot({path:path.join(dest,width+'.png')});
   }
   await page.setViewportSize({width:390,height:844});
   for(const name of ['pulse','resources']){
     await page.locator('nav a[href="#'+name+'"]').click();
     await page.screenshot({path:path.join(dest,name+'.png')});
   }
   console.log(dest);
   assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})()
