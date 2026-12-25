(()=>{
const $=document.getElementById.bind(document),key='BookHunter6.'+location.pathname;
let token='',cfg,files,last,dirty=false,busy=false,rev,expires=0;
const fmt=n=>n?new Date(n+32400000).toISOString().slice(5,16).replace('T',' ').replace('-','/'):'未確認';
const info=x=>$('sync').textContent=x;
const msg=x=>$('feedback').textContent=x;
const names=['alerts','recovery','pickup'];
for(let i=1;i<=24;i++)$('hours').add(new Option(i+'時間ごと',i));
try{$('cid').value=localStorage.getItem(key+'id')||'';last=JSON.parse(localStorage.getItem(key+'last'))}catch{}
async function show(){
 let push;try{push=await serverData()}catch{}
 const d=push&&(!last||push.at>last.at)?push:last;if(!d)return;
 const late=!!d.at&&Date.now()-d.at>300000;
 $('health').textContent=late?'更新遅延・稼働未確認':d.offline?'Drive読込異常':d.kind==='正常'?'巡回成功':d.kind;
 $('health').style.color=late||d.offline||d.bad||!['正常','時間外','待機'].includes(d.kind)?'#a04720':'#08675f';
 $('detail').textContent=['最終報告 '+fmt(d.at)+' '+d.kind,d.offline?'設定を取得できず前回設定を使用中':'',d.reason,d.checked?'巡回 '+fmt(d.checked)+'　'+d.count+'/'+(d.lastTotal??d.total??7)+'冊':'巡回記録なし','全件取得成功 '+fmt(d.success),d.due?'報告時の次回予定 '+fmt(d.due):'',late?'5分以上更新なし。Driveに再接続して確認してください。':''].filter(Boolean).join('\n')
}
show();navigator.serviceWorker?.addEventListener('message',show);
async function api(path,opt={}){
 if(!token||Date.now()>expires)throw Error('再接続してください');
 const r=await fetch('https://www.googleapis.com/'+path,{...opt,cache:'no-store',headers:{Authorization:'Bearer '+token,...opt.headers},signal:AbortSignal.timeout(18000)});
 if(!r.ok)throw Error(r.status===401?'認証期限切れ。再接続してください':'Drive エラー '+r.status);
 return r.json()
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
 if(!dirty)info((last.rev===rev?'Windows 反映済み':'Windows 反映待ち')+' ｜ '+fmt(last.at));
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
 if(busy)return;
 busy=true;$('edit').disabled=true;
 try{await fn()}catch(e){const x='同期未確認　'+e.message;info(x);msg(x)}
 finally{busy=false;$('edit').disabled=false}
}
$('connect').onclick=()=>{
 if(busy||dirty&&!confirm('未保存の変更を破棄して接続し直しますか？'))return;
 const id=$('cid').value.trim();
 if(!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id))return info('Mobile 用のクライアント ID を入力してください');
 if(!window.google?.accounts?.oauth2)return info('Google認証を読み込めません。Safariで開き直してください。');
 info('Googleの認証を待っています');
 token='';files=null;$('edit').hidden=true;$('reload').hidden=true;
 google.accounts.oauth2.initTokenClient({client_id:id,scope:'https://www.googleapis.com/auth/drive.file',include_granted_scopes:false,
 error_callback:()=>info('Safariでこのページを直接開いてください。'),
 callback:a=>run(async()=>{
 if(!a.access_token)throw Error('Googleアカウントを確認してください');
 token=a.access_token;expires=Date.now()+(Number(a.expires_in||3600)-30)*1000;
 try{localStorage.setItem(key+'id',id)}catch{}
 const folder=await find('BookHunter');
 files={cfg:await find('Settings.json',folder),status:await find('Status.json',folder)};
 await fill()
 })}).requestAccessToken({prompt:'select_account'})
};
$('reload').onclick=()=>run(status);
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
function check(){show();if(files&&token&&!document.hidden&&!busy)run(status)}
setInterval(check,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
})();
