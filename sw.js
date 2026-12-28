const CACHE='idpack-v12';
const SHELL=['./','index.html','app.js','style.css','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('idpack-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
// stale-while-revalidate：App 殼與 OpenCV.js（首次載入後可離線使用）
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method==='POST'&&new URL(req.url).pathname.endsWith('/share-target')){
    e.respondWith((async()=>{
      try{
        const files=(await req.formData()).getAll('photos');
        const box=await caches.open('share-inbox'),t=Date.now();
        await Promise.all(files.map((f,i)=>box.put('shared/'+t+'-'+String(i).padStart(3,'0'),
          new Response(f,{headers:{'Content-Type':f.type,'X-Name':encodeURIComponent(f.name||'shared.jpg')}}))));
      }catch(err){console.warn(err);}
      return Response.redirect('./index.html?shared=1',303);
    })());
    return;
  }
  if(req.method!=='GET')return;
  // 模型與推論引擎很大且不常變：快取優先。更換這些檔案時要改 assets-v1 名稱
  if(/\/(vendor|models)\//.test(req.url)){
    e.respondWith(caches.open('assets-v1').then(async c=>{
      const hit=await c.match(req);if(hit)return hit;
      const res=await fetch(req);if(res.ok)c.put(req,res.clone());return res;
    }));
    return;
  }
  e.respondWith(caches.match(req,{ignoreSearch:req.mode==='navigate'}).then(hit=>{
    const net=fetch(req).then(res=>{
      if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(CACHE).then(c=>c.put(req,cp));}
      return res;
    }).catch(()=>hit);
    return hit||net;
  }));
});
