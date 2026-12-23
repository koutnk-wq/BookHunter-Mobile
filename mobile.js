const el=id=>document.getElementById(id);
const tabs=[...document.querySelectorAll('nav button')];
let mode=0,shown=[],seq=0;
function node(tag,str,cls=''){
 const n=document.createElement(tag);n.textContent=str;n.className=cls;return n
}
function action(label,fn,cls){
 const b=node('button',label,cls);b.onclick=fn;return b
}
function card(row){
 const a=node('article','',row.read?'':'unread');
 const top=node('div','','line');
 const date=new Date(row.time).toLocaleString('ja-JP',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
 top.append(node('strong',(row.read?'':'● ')+(row.test?'テスト':'本番'),row.test?'test':''),node('time',date));
 const f=node('footer','');
 const href=inbox.link(row.id);
 if(href){
  const link=node('a','商品を開く ↗');link.href=href;link.target='_blank';link.rel='noopener noreferrer';
  link.onclick=()=>refresh('read',[row.uid]);f.append(link)
 }
 if(!row.read)f.append(action('既読にする',()=>refresh('read',[row.uid])));
 else f.append(node('small','既読'));
 f.append(action('削除',()=>{if(confirm('この通知を履歴から削除しますか？'))refresh('delete',[row.uid])},'danger'));
 a.append(top,node('h2',row.book),node('p',row.head,row.pickup==='受取要確認'?'warn':''),f);return a
}
async function refresh(act='list',ids=[]){
 const ticket=++seq;
 try{
  const rows=await inbox.data(act,ids);
  if(ticket!==seq)return;
  el('error').textContent='';
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===i)));
  shown=rows.filter(r=>[true,!r.read,!r.test,r.test][mode]);
  el('count').textContent='未読 '+rows.filter(r=>!r.read).length;
  el('readAll').textContent=mode?'表示分を既読':'すべて既読';
  el('readAll').disabled=!shown.some(r=>!r.read);
  el('erase').disabled=!shown.length;
  el('feed').replaceChildren(...shown.map(card));
  if(!shown.length){
   const empty=node('div','','empty'),img=new Image(54,54);img.src='icon.png';img.alt='';
   empty.append(img,node('h2',mode?'該当する通知はありません':'まだ通知はありません'),node('small',mode?'別のタブで履歴を確認できます。':'更新後に受け取った通知がここに残ります。'));
   el('feed').append(empty)
  }
  await inbox.badge(rows)
 }catch{el('error').textContent='履歴を保存・表示できません。端末の空き容量をご確認ください。'}
}
tabs.forEach((b,i)=>b.onclick=()=>{mode=i;refresh()});
el('readAll').onclick=()=>refresh('read',shown.map(x=>x.uid));
el('erase').onclick=()=>{
 const ids=shown.map(r=>r.uid);
 if(confirm('「'+tabs[mode].textContent+'」の'+ids.length+'件を削除しますか？ 元に戻せません。'))refresh('delete',ids)
};
el('settings').onclick=()=>el('panel').showModal();
el('close').onclick=()=>el('panel').close();
el('panel').onclose=()=>{el('out').value='';el('result').hidden=true;el('copy').textContent='登録情報をコピー'};
addEventListener('pageshow',()=>refresh());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
navigator.serviceWorker?.addEventListener('message',()=>refresh());
refresh();
const tell=(a,b)=>{el("state").textContent=a;el("info").textContent=b;el("status").textContent=a};
async function boot(){
 if(!navigator.standalone&&!matchMedia("(display-mode: standalone)").matches){
  el("status").textContent="Safariからホーム画面に追加して開いてください。";return
 }
 if(typeof publicKey==="undefined")throw Error('既存のpublic.jsを確認してください。');
 const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
 await navigator.serviceWorker.ready;
 await reg.update().catch(()=>{});
 const prior=await reg.pushManager.getSubscription();
 const btn=el("start");
 function ready(){
  tell('通知先を作成済み','すでにSRVとペアリング済みの場合は再登録不要です。');
  btn.textContent='登録情報を表示'
 }
 if(prior)ready();else tell('通知の設定が必要です','通知を許可してからSRVに登録してください。');
 btn.hidden=false;
 btn.onclick=async()=>{
  try{
   if(await Notification.requestPermission()!=="granted")throw Error('設定で通知を許可してください。');
   const s=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
   ready();el("out").value=JSON.stringify(s);el("result").hidden=false
  }catch(e){tell("設定を確認",e.message)}
 };
 el("copy").onclick=async()=>{
  try{await navigator.clipboard.writeText(el("out").value);el("copy").textContent="コピーしました"}
  catch{el("out").select()}
 }
}
boot().catch(e=>tell("準備できません",e.message));

const shelfKey="BookHunter-list-"+location.pathname;
function renderBooks(list){
 const pairs=Object.entries(list);
 if(!pairs.length||pairs.length>100||pairs.some(([id,t])=>!inbox.link(id)||typeof t!=="string"||!t.trim()||t.length>240))throw Error();
 el("shelf").replaceChildren(...pairs.map(([id,title])=>{
  const a=node("a",title+" ↗"); a.href=inbox.link(id);a.target="_blank";a.rel="noopener noreferrer";return a
 }));
 el("books").querySelector("summary").textContent="監視対象の本（端末の一覧 "+pairs.length+"冊）"
}
try{const prev=localStorage.getItem(shelfKey);if(prev)renderBooks(JSON.parse(prev))}catch{}
el("loadBooks").onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>100000)throw Error();
  const list=JSON.parse(await file.text());renderBooks(list);
  localStorage.setItem(shelfKey,JSON.stringify(list));
  el("bookStatus").textContent="一覧を保存しました"
 }catch{el("bookStatus").textContent="保存できません。Books.json を確認してください。"}
 e.target.value="";
};
