(()=>{
const $=document.getElementById.bind(document),key='BookHunter6.'+location.pathname;
let token='',cfg,files,last,dirty=false,busy=false,rev,expires=0;
const fmt=n=>n?new Date(n+32400000).toISOString().slice(5,16).replace('T',' ').replace('-','/'):'未確認';
const info=x=>$('sync').textContent=x;
const msg=x=>$('feedback').textContent=x;
const names=['alerts','recovery','pickup'];
for(let i=1;i<=24;i++)$('hours').add(new Option(i+'時間ごと',i));
try{$('cid').value=localStorage.getItem(key+'id')||'';last=JSON.parse(localStorage.getItem(key+'last'))}catch{}
const cacheKey='BookHunter.status.'+new URL('.',location.href).pathname;
let pending='',timer,remote,source='',statusWindow=null;
const autoKey='BookHunter.autoStatus.'+new URL('.',location.href).pathname;
try{$('autoStatus').checked=localStorage.getItem(autoKey)!=='off'}catch{}
$('autoStatus').onchange=()=>{
 try{localStorage.setItem(autoKey,$('autoStatus').checked?'on':'off')}catch{}
};
const report=x=>$('transfer').textContent=x;
function clean(d){
 if(!d||typeof d.kind!=='string'||!d.kind||d.kind.length>40||!Number.isSafeInteger(d.at)||d.at<1e12||d.at>Date.now()+120000)return;
 const out={at:d.at,kind:d.kind,offline:d.offline===true,bad:d.bad===true};
 for(const k of ['checked','success','due','count','lastTotal','total']){
  const v=d[k];
  if(v==null)continue;
  if(!Number.isSafeInteger(v)||v<0||v>(['count','lastTotal','total'].includes(k)?1000:Date.now()+864000000))return;
  out[k]=v
 }
 return out
}
try{
 const v=JSON.parse(localStorage.getItem(cacheKey));
 if(v&&v.url===webApp&&webApp){remote=clean(v.data);source=v.manual?'貼り付け':'Google Apps'}
}catch{}
function stopTransfer(){
 clearTimeout(timer);pending='';statusWindow=null
}
function accept(raw,manual=false){
 const data=clean(raw);
 if(!data){report('報告を確認できません。最新の状態を取得してください。');return false}
 if(remote&&remote.at>data.at){report('保存済みの報告の方が新しいため、表示を維持しました。');return false}
 stopTransfer();remote=data;source=manual?'貼り付け':'Google Apps';
 report('受信しました。最終報告 '+fmt(data.at));
 try{localStorage.setItem(cacheKey,JSON.stringify({url:webApp,data,manual}))}catch{report('受信しましたが、この端末には保存できません。')}
 $('pastePanel').open=false;show();return true
}
window.addEventListener('message',e=>{
 const m=e.data;
 if(!pending||m?.type!=='BH-status-1'||m.key!==pending||
   !/^https:\/\/(?:script\.google\.com|[a-z0-9-]+(?:\.script)?\.googleusercontent\.com)$/.test(e.origin))return;
 const opened=statusWindow;
 if(accept(m.data)){
  try{e.source?.postMessage({type:'BH-received',key:m.key},e.origin)}catch{}
  // The Apps Script sandbox may prevent its iframe closing the top window.
  try{if(opened&&!opened.closed)opened.close()}catch{}
 }
});
window.addEventListener('bh-link',()=>{
 stopTransfer();remote=null;report('');$('transferBox').hidden=!webApp;
 try{localStorage.removeItem(cacheKey)}catch{}
 show()
});
$('transferBox').hidden=!webApp;
$('server').querySelector('summary').addEventListener('click',e=>{
 if(e.isTrusted&&!e.defaultPrevented&&!$('server').open&&$('autoStatus').checked&&webApp){
  e.preventDefault();
  $('server').open=true;
  requestStatus()
 }
});
$('getStatus').onclick=requestStatus;
function requestStatus(){
 if(!webApp)return;
 if(pending&&statusWindow&&!statusWindow.closed){
  report('取得中です。Googleの画面を確認してください。');return
 }
 stopTransfer();pending=crypto.randomUUID();
 report('Googleの画面で確認中。自動で戻らない場合は状態をコピーして貼り付けてください。');
 timer=setTimeout(()=>{stopTransfer();report('受信未確認。Googleの画面で「状態をコピー」して下の欄へ貼り付けてください。')},90000);
 try{statusWindow=window.open(webApp+'#bhstatus='+pending,'_blank')}catch{}
 if(!statusWindow)report('Googleの画面が開かなければ再取得してください。手動での貼り付けもできます。')
};
$('pasteStatus').oninput=e=>{
 const s=e.target.value.trim();e.target.value='';
 if(!s)return;
 try{
  if(!s.startsWith('BH1:')||s.length>650)throw Error();
  accept(JSON.parse(s.slice(4)),true)
 }catch{report('BookHunterの「状態をコピー」で取得した内容を貼り付けてください。')}
};
async function show(){
 let push;try{push=await serverData()}catch{}
 const d=[remote,push,last].filter(Boolean).sort((a,b)=>b.at-a.at)[0];
 if(!d){$('health').textContent='報告待ち';$('detail').textContent=webApp?'最新状態を取得してください。':'監視設定を連携すると最新状態を取得できます。';$('originStatus').textContent='';return}
 $('originStatus').textContent='日本時間・'+(d===remote?source:d===push?'プッシュ通知':'Drive')+' の最終報告';
 const late=!!d.at&&Date.now()-d.at>300000;
 $('health').textContent=late?'更新遅延・稼働未確認':d.offline?'Drive読込異常':d.kind==='正常'?'巡回成功':d.kind;
 $('health').style.color=late||d.offline||d.bad||!['正常','時間外','待機'].includes(d.kind)?'#a04720':'#08675f';
 $('detail').textContent=['最終報告 '+fmt(d.at)+' '+d.kind,d.offline?'設定を取得できず前回設定を使用中':'',d.reason,d.checked?'巡回 '+fmt(d.checked)+'　'+(d.count??'—')+'/'+(d.lastTotal??d.total??"—")+'冊':'巡回記録なし','全件取得成功 '+fmt(d.success),d.due?'報告時の次回予定 '+fmt(d.due):'',late?'5分以上前の報告です。最新状態を取得してください。':''].filter(Boolean).join('\n')
}
show();navigator.serviceWorker?.addEventListener('message',show);
let authorizing=false,authSeq=0;
function valid(){return !!token&&Date.now()<expires}
function badge(){
 $('connect').textContent=valid()?'Driveの状態を再確認':expires?'Google ドライブに再接続':'Google ドライブに接続';
 $('connection').textContent=valid()?'認証有効・残り約'+Math.ceil((expires-Date.now())/60000)+'分':expires?'認証期限切れ。再接続してください。':'未接続';
}
function expired(){token='';expires=1;badge();return Error('認証期限切れ。再接続してください。')}
async function api(path,opt={}){
 const reading=!opt.method||opt.method==='GET';
 for(let i=0;i<3;i++){
  if(!valid())throw expired();
  let r;
  try{
   r=await fetch('https://www.googleapis.com/'+path,{...opt,cache:'no-store',headers:{Authorization:'Bearer '+token,...opt.headers},signal:AbortSignal.timeout(18000)});
   if(r.ok)return await r.json()
  }catch(e){
   if(!reading)throw Error('保存結果が不明です。再読込して確認してください。');
   if(i===2||navigator.onLine===false)throw Error('通信中断。接続が戻ったら状態を更新してください。');
   r=null
  }
  if(r?.status===401)throw expired();
  if(r&&(!reading||i===2||![408,429,500,502,503,504].includes(r.status)))throw Error('Drive エラー '+r.status);
  info('通信を再試行中（'+(i+1)+'/2）');
  await new Promise(resolve=>setTimeout(resolve,1000*(i+1)))
 }
}
async function find(name,parent='root'){
 if(!/^[\w-]+$/.test(parent))throw Error('IDエラー');
 const r=await api('drive/v3/files?'+new URLSearchParams({q:"trashed=false and name='"+name+"' and '"+parent+"' in parents",fields:'nextPageToken,files(id)'}));
 if(r.files?.length!==1||r.nextPageToken)throw Error(name+' が見つからないか重複しています。SRVの設定とアカウントを確認してください。');
 return r.files[0].id
}
const read=id=>api('drive/v3/files/'+encodeURIComponent(id)+'?alt=media');
function judge(cap,stock,amount,pickup){
 if(!Number.isSafeInteger(cap)||cap<1||cap>9999999)return '通知のみ';
 if(stock==='在庫なし')return '在庫待ち';
 if(stock!=='在庫あり'||!/^[1-9][0-9]*$/.test(String(amount))||!Number.isSafeInteger(Number(amount)))return '判定保留';
 if(Number(amount)>cap)return '上限超過・通知のみ';
 if(pickup!=='店舗受取可の表示あり')return '店舗受取を要確認・通知のみ';
 return '条件一致（模擬）'
}
const opened=new Set();
function rules(b,status,title){
 const box=node('details','','rule'),summary=node('summary','');
 box.open=opened.has(b.id);
 box.ontoggle=()=>{if(box.isConnected){if(box.open)opened.add(b.id);else opened.delete(b.id)}};
 const cap=b.simMaxYen;
 const active=Number.isSafeInteger(cap)&&cap>0&&cap<=9999999;
 const result=!b.on?'監視停止中':!active?'通知のみ':!status?'初回巡回待ち':judge(cap,...status);
 summary.append(node('span',active?'上限 '+cap.toLocaleString('ja-JP')+'円':'購入条件'),node('strong',result,result.startsWith('条件一致')?'match':''));
 box.append(summary);
 if(b.on&&status&&last?.checked)box.append(node('small','判定元　'+fmt(last.checked)+' の巡回記録（日本時間）'));
 box.append(action(active?'上限を変更':'上限価格を設定',()=>{
 const raw=prompt(title+'\n商品価格の上限（円・整数）を入力してください。注文は行いません。',active?String(cap):'');
 if(raw===null)return;
 const val=raw.normalize('NFKC').trim();
 if(!/^[1-9][0-9]{0,6}$/.test(val))return alert('1〜9999999の整数を入力してください。');
 b.simMaxYen=Number(val);opened.add(b.id);change();draw()
 }));
 if(active){
 box.append(action('通知のみに戻す',()=>{delete b.simMaxYen;change();draw()}));
 const demo=node('div','','examples');
 demo.append(node('strong','仮の在庫・価格で試算'));
 for(const [price,pick] of [[cap,true],[cap+1,true],[cap,false]]){
 const label=price.toLocaleString('ja-JP')+'円・受取'+(pick?'可':'不明');
 demo.append(node('small',label+' → '+judge(cap,'在庫あり',price,pick?'店舗受取可の表示あり':'未判定')))
 }
 box.append(demo)
 }
 if(active&&b.on)box.append(node('small','Windows 判定　'+(dirty?'保存後の巡回待ち':last?.scanRev===rev?(last.results?.[b.id]||'未確認'):'次回巡回待ち')));
 return box
}
function draw(){
 const note=last?.loginNote;
 $('login8').textContent='Edge 手動確認履歴　'+(note?.at?fmt(note.at)+' '+note.label:'未記録')+'（現在の状態は未確認）';
 $('out8').textContent=last?.version!=='0.8'?'Windows 0.8 の報告待ち':dirty?'変更は未保存です':last.rev!==rev?'Windows 反映待ち':'Windows 模擬結果　'+last.exercise;
 const list=$('list6');list.replaceChildren();
 $('qty').textContent=cfg.books.filter(b=>b.on).length+' / '+cfg.books.length+'冊';
 cfg.books.forEach((b,i)=>{
 const title=(b.auto&&last?.names?.[b.id])||b.name;
 const row=node('section',''),a=node('a',title+' ↗');a.href=inbox.link(b.id);a.target='_blank';a.rel='noopener noreferrer';
 const status=last?.rows?.[b.id];
 row.append(a,node('small',b.on?(status?status.slice(0,3).map((x,i)=>i===1?(x?x+'円':''):x).filter(Boolean).join('・'):'初回巡回待ち'):'一時停止中'),
 action(b.on?'一時停止に変更する':'監視を再開する',()=>{b.on=!b.on;change();draw()}),
 
 ...(!b.auto?[action('書名',()=>{const name=prompt('商品ページの書名（先頭一致）',b.name)?.trim();if(name&&name.length<=180){b.name=name;change();draw()}})]:[]),
 action('削除',()=>{if(confirm(title+' を監視一覧から削除しますか？')){cfg.books.splice(i,1);change();draw()}},'danger'));
 row.append(rules(b,status,title));list.append(row)
 })
}
function change(){dirty=true;msg('変更は未保存です。');info('編集中・変更を保存してください');$('out8').textContent='未保存・試験結果待ち'}
$('edit').oninput=e=>{if(!['url6'].includes(e.target.id))change()};
$('add6').onclick=()=>{
 const id=$('url6').value.trim().match(/^(?:https:\/\/shopping\.bookoff\.co\.jp\/used\/)?([0-9]{10})\/?(?:[?#].*)?$/)?.[1];
 if(!id)return msg('中古商品URLまたは10桁の商品番号を入力してください。');
 if(cfg.books.some(b=>b.id===id))return msg('この商品は登録済みです。');
 if(cfg.books.length>=100)return msg('登録上限は100冊です。');
 if(!['0.6.2','0.8'].includes(last?.version))return msg('Windowsを0.6.2に更新後、状態を更新してください。');
 cfg.books.push({id,name:'商品番号 '+id,auto:true,on:true});$('url6').value='';change();draw()
};
async function status(){
 last=await read(files.status);
 try{localStorage.setItem(key+'last',JSON.stringify(last))}catch{}
 await show();
 if(dirty)info('編集中・変更は未保存です');else info((last.rev===rev?'Windows 反映済み':'Windows 反映待ち')+' ｜ '+fmt(last.at));
 if(!dirty&&cfg)draw()
}
async function fill(){
 const d=await read(files.cfg);
 if(!Array.isArray(d.books)||!d.rev)throw Error('設定形式エラー');
 cfg=d;rev=d.rev;dirty=false;$('case8').value=d.exercise08||'';
 $('from').value=d.start;$('until').value=d.end;$('minutes').value=d.minutes;$('hours').value=d.hours;
 names.forEach(k=>$(k).checked=d[k]);$('edit').hidden=false;$('reload').hidden=false;
 msg('');draw();await status()
}
async function run(fn){
 if(busy||authorizing)return;
 busy=true;$('edit').disabled=true;
 try{await fn()}catch(e){const x='同期未確認　'+e.message;info(x);msg(x)}
 finally{busy=false;$('edit').disabled=false}
}
async function resume(){
 const folder=await find('BookHunter');
 const next={cfg:await find('Settings.json',folder),status:await find('Status.json',folder)};
 if(files&&files.cfg!==next.cfg){
  token='';expires=1;badge();
  throw Error('接続先が異なります。元のアカウントを選び直してください。')
 }
 files=next;
 if(dirty){
  if((await read(files.cfg)).rev!==rev)throw Error('別画面で設定が変更されています。編集内容を確認してください。');
  await status();info('再接続済み・変更は未保存です');msg('内容を確認して変更を保存してください。')
 }else await fill()
}
function connect(choose=false){
 if(busy||authorizing)return;
 if(valid()&&!choose)return run(cfg&&files?status:resume);
 const id=$('cid').value.trim();
 if(!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id))return info('Mobile 用のクライアント ID を入力してください');
 if(!window.google?.accounts?.oauth2)return info('Google認証を読み込めません。通信状態を確認してください。');
 const n=++authSeq;
 authorizing=true;info('Googleの認証を待っています');
 const timer=setTimeout(()=>end('認証待ちが終了しました。もう一度接続してください。'),120000);
 function end(message){
  if(n!==authSeq||!authorizing)return false;
  clearTimeout(timer);authorizing=false;if(message)info(message);return true
 }
 try{
 google.accounts.oauth2.initTokenClient({client_id:id,scope:'https://www.googleapis.com/auth/drive.file',include_granted_scopes:false,
 error_callback:()=>end('認証が中断されました。もう一度接続してください。'),
 callback:a=>{
  if(!end())return;
  if(!a.access_token)return info('アカウントを選び直してください。');
  token=a.access_token;expires=Date.now()+(Number(a.expires_in||3600)-30)*1000;badge();
  try{localStorage.setItem(key+'id',id)}catch{}
  run(resume)
 }}).requestAccessToken({prompt:choose?'select_account':''})
 }catch{end('認証を開始できません。もう一度接続してください。')}
}
$('connect').onclick=()=>connect();
$('choose').onclick=()=>connect(true);
$('reload').onclick=()=>valid()?run(status):connect();
$('undo6').onclick=()=>{if(!dirty||confirm('未保存の変更を破棄しますか？'))run(fill)};
$('run8').onclick=()=>{if(!busy)$('save6').click()};
$('save6').onclick=()=>run(async()=>{
 const start=$('from').value,end=$('until').value,minutes=Number($('minutes').value),hours=Number($('hours').value);
 if($('url6').value)return msg('先に「監視対象に追加」を押すか入力を消してください。');
 if(!start||!end||start>=end||!Number.isInteger(minutes)||minutes<1||minutes>1440)return msg('開始・終了時刻と1〜1440分の間隔を確認してください。');
 if(cfg.books.some(b=>/^[=+@-]|[\p{C}]/u.test(b.name)))return msg('書名の記号や制御文字を確認してください。');
 if(cfg.books.filter(b=>b.on).length>minutes*10)return msg('巡回間隔を延ばしてください。1分あたり最大10冊です。');
 if((await read(files.cfg)).rev!==rev)throw Error('別画面で変更済み。再読込してください。');
 const next={...cfg,exercise08:$('case8').value,start,end,minutes,hours,rev:crypto.randomUUID()};
 names.forEach(k=>next[k]=$(k).checked);
 await api('upload/drive/v3/files/'+files.cfg+'?uploadType=media',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)});
 if((await read(files.cfg)).rev!==next.rev)throw Error('保存結果を確認できません。再読込してください。');
 cfg=next;rev=next.rev;dirty=false;info('Windows 反映待ち');msg('Drive に保存しました。上部で反映状況を確認できます。');draw()
});
function check(){show();badge();if(files&&cfg&&valid()&&!document.hidden&&!busy&&!authorizing)run(status)}
badge();window.addEventListener('online',check);
setInterval(check,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
})();
