self.addEventListener("push",e=>{
 const m=e.data.json();
 e.waitUntil(self.registration.showNotification(m.title,{body:m.body,data:m.id,tag:m.id||"test"}))
});
self.addEventListener("notificationclick",e=>{
 e.notification.close();
 const id=e.notification.data;
 const url=["0020133022","0016861200"].includes(id)?"https://shopping.bookoff.co.jp/used/"+id:self.registration.scope;
 e.waitUntil(clients.openWindow(url))
});
