importScripts('./inbox.js?v=051');
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
async function update(action,item){
 const rows=await inbox.data(action,item);
 await inbox.badge(rows);
 for(const win of await clients.matchAll({type:'window'}))win.postMessage('inbox');
}
self.addEventListener('push',e=>{
 const m=e.data.json();
 if(m.server===5){e.waitUntil(Promise.all([self.registration.showNotification(m.title,{body:m.body,tag:m.bad?'fault-'+m.at:'srv-status',data:{}}),serverData(m).then(async()=>{for(const w of await clients.matchAll({type:'window'}))w.postMessage('health')})]));return}
 const row=inbox.decode(m);
 const title=(row.test?'【模擬】':'')+row.head;
 e.waitUntil(Promise.all([
  self.registration.showNotification(title,{body:row.book,tag:row.uid,data:{uid:row.uid,id:row.id}}),
  update('add',row)
 ]))
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 const info=e.notification.data||{};
 const url=inbox.link(typeof info==='string'?info:info.id);
 const open=async()=>{
  if(url)return clients.openWindow(url);
  const wins=await clients.matchAll({type:'window'});
  const app=wins.find(w=>w.url.startsWith(self.registration.scope));
  return app?app.focus():clients.openWindow(self.registration.scope);
 };
 e.waitUntil(Promise.all([open(),info.uid?update('read',[info.uid]):null]))
});
