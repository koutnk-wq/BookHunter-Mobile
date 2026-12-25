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
function draw(){
 const list=$('list6');list.replaceChildren();
 $('qty').textContent=cfg.books.filter(b=>b.on).length+' / '+cfg.books.length+'冊';
 cfg.books.forEach((b,i)=>{
 const row=node('section',''),a=node('a',b.name+' ↗');a.href=inbox.link(b.id);a.target='_blank';a.rel='noopener noreferrer';
 const status=last?.rows?.[b.id];
 row.append(a,node('small',b.on?(status?status.filter(Boolean).map((x,i)=>i===1?x+'円':x).join('・'):'未確認'):'一時停止中'),
 action(b.on?'一時停止':'再開',()=>{b.on=!b.on;change();draw()}),
 action('書名',()=>{const name=prompt('商品ページの書名（先頭一致）',b.name)?.trim();if(name&&name.length<=180){b.name=name;change();draw()}}),
 action('削除',()=>{if(confirm(b.name+' を監視一覧から削除しますか？')){cfg.books.splice(i,1);change();draw()}},'danger'));
 list.append(row)
 })
}
function change(){dirty=true;msg('変更は未保存です。');info('編集中')}
$('edit').oninput=e=>{if(!['name6','url6'].includes(e.target.id))change()};
$('add6').onclick=()=>{
 const id=$('url6').value.trim().match(/^(?:https:\/\/shopping\.bookoff\.co\.jp\/used\/)?([0-9]{10})\/?(?:[?#].*)?$/)?.[1],name=$('name6').value.trim();
 if(!id||!name||cfg.books.some(b=>b.id===id)||cfg.books.length>=100)return msg('URL、書名、重複、上限100冊を確認してください。');
 cfg.books.push({id,name,on:true});$('name6').value=$('url6').value='';change();draw()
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
 cfg=d;rev=d.rev;dirty=false;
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
$('save6').onclick=()=>run(async()=>{
 const start=$('from').value,end=$('until').value,minutes=Number($('minutes').value),hours=Number($('hours').value);
 if($('name6').value||$('url6').value)return msg('先に「監視対象に追加」を押すか入力を消してください。');
 if(!start||!end||start>=end||!Number.isInteger(minutes)||minutes<1||minutes>1440)return msg('開始・終了時刻と1〜1440分の間隔を確認してください。');
 if(cfg.books.some(b=>/^[=+@-]|[\p{C}]/u.test(b.name)))return msg('書名の記号や制御文字を確認してください。');
 if(cfg.books.filter(b=>b.on).length>minutes*10)return msg('巡回間隔を延ばしてください。1分あたり最大10冊です。');
 if((await read(files.cfg)).rev!==rev)throw Error('別画面で変更済み。再読込してください。');
 const next={...cfg,start,end,minutes,hours,rev:crypto.randomUUID()};
 names.forEach(k=>next[k]=$(k).checked);
 await api('upload/drive/v3/files/'+files.cfg+'?uploadType=media',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)});
 if((await read(files.cfg)).rev!==next.rev)throw Error('保存結果を確認できません。再読込してください。');
 cfg=next;rev=next.rev;dirty=false;info('Windows 反映待ち');msg('Drive に保存しました。上部で反映状況を確認できます。');draw()
});
function check(){show();if(files&&token&&!document.hidden&&!busy)run(status)}
setInterval(check,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
})();
