// Shared by the window and service worker. No subscription data in this store.
const inbox = (() => {
 const dbName = 'BookHunter-inbox-'+new URL('.',location.href).pathname;
 const link = id => typeof id==='string' && /^[0-9]{10}$/.test(id) ? 'https://shopping.bookoff.co.jp/used/'+id : '';
 function decode(m){
  const t=String(m.title||''), b=String(m.body||'');
  const test=!link(m.id)||t.startsWith('【模擬');
  const price=b.match(/([\d,]+)円/);
  const kind=t.includes('初回在庫あり')?'初回在庫あり':t.includes('表示変更')?'受取変更':t.includes('入荷検知')?'入荷':'接続テスト';
  const pickup=b.includes('店舗受取可の表示あり')?'店舗受取可':b.includes('要確認')?'受取要確認':'';
  const head=[kind,price?Number(price[1].replaceAll(',','')).toLocaleString('ja-JP')+'円':'',pickup].filter(Boolean).join('｜');
  const book=kind==='接続テスト'?b:t.split('｜').slice(1).join('｜')||t;
  return {uid:crypto.randomUUID(),time:Date.now(),read:false,test,book,head,pickup,kind,id:test?'':m.id};
 }
 function data(action='list',item){
  return new Promise((resolve,reject)=>{
   const r=indexedDB.open(dbName,1);
   r.onupgradeneeded=()=>r.result.createObjectStore('events',{keyPath:'uid'});
   r.onerror=()=>reject(r.error);
   r.onsuccess=()=>{
    const db=r.result,tx=db.transaction('events',action==='list'?'readonly':'readwrite'),store=tx.objectStore('events');
    let rows=[];
    tx.oncomplete=()=>{db.close();resolve(rows)};
    tx.onabort=()=>{db.close();reject(tx.error)};
    if(action==='add')store.add(item);
    const req=store.getAll();
    req.onsuccess=()=>{
     const list=req.result.sort((a,b)=>b.time-a.time);
     for(const [i,row] of list.entries()){
      if((action==='add'&&i>=500)||(action==='delete'&&item.includes(row.uid))){store.delete(row.uid);continue}
      if(action==='read'&&item.includes(row.uid)){row.read=true;store.put(row)}
      rows.push(row)
     }
    }
   }
  })
 }
 async function badge(rows){
  if(!/iPhone|iPad|iPod/.test(navigator.userAgent))return;
  const n=rows.filter(x=>!x.read).length;
  try{if(n)await navigator.setAppBadge?.(n);else await navigator.clearAppBadge?.()}catch{}
 }
 return {decode,link,data,badge}
})();

function serverData(msg){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open('BookHunter-health-'+new URL('.',location.href).pathname,1);
 req.onupgradeneeded=()=>req.result.createObjectStore('status');
 req.onerror=()=>reject(req.error);
 req.onsuccess=()=>{
 const db=req.result,tx=db.transaction('status',msg?'readwrite':'readonly'),s=tx.objectStore('status'),r=s.get('last');
 let current;
 r.onsuccess=()=>{current=r.result;if(msg&&(!current||msg.at>current.at)){current=msg;s.put(msg,'last')}};
 tx.oncomplete=()=>{db.close();resolve(current)};
 tx.onabort=()=>reject(tx.error);
 };
 });
}
