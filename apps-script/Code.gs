function owner_(){
  const email=Session.getActiveUser().getEmail();
  if(!email || email!==Session.getEffectiveUser().getEmail())throw Error('所有者でログインしてください。');
}
function doGet(){
  owner_();
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('BookHunter Mobile')
    .addMetaTag('viewport','width=device-width,initial-scale=1');
}
function one_(items){
  if(!items.hasNext())throw Error('Driveの対象がありません');
  const item=items.next();
  if(items.hasNext()||item.isTrashed())throw Error('Driveの対象が重複または削除されています');
  return item;
}
function file_(settings){
  owner_();
  const folder=one_(DriveApp.getRootFolder().getFoldersByName('BookHunter'));
  return one_(folder.getFilesByName(settings?'Settings.json':'Status.json'));
}
function json_(file){
  return JSON.parse(file.getBlob().getDataAsString().replace(/^\uFEFF/,''));
}
function loadConfig(){
  const f=file_(true);
  return {id:f.getId(),data:json_(f)};
}
function loadStatus(){return json_(file_(false))}
function saveConfig(id,rev,d){
  const lock=LockService.getScriptLock();
  lock.waitLock(5000);
  try{
    const f=file_(true),old=json_(f);
    if(id!==f.getId()||!rev||old.rev!==rev)throw Error('設定が変更済みです。再読込してください。');
    const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if(!clock.test(d.start)||!clock.test(d.end)||d.start>=d.end||
       !Number.isInteger(d.minutes)||d.minutes<1||d.minutes>1440||
       !Number.isInteger(d.hours)||d.hours<0||d.hours>24||
       !Array.isArray(d.books)||d.books.length>100||d.books.filter(b=>b.on).length>d.minutes*10||
       new Set(d.books.map(b=>b.id)).size!==d.books.length||
       d.books.some(b=>!/^\d{10}$/.test(b.id)||typeof b.on!=='boolean'||typeof b.name!=='string'||!b.name.trim()||/^[=+@-]|[\u0000-\u001f]/.test(b.name))||
       ['alerts','pickup','recovery'].some(k=>typeof d[k]!=='boolean'))throw Error('設定値を確認してください');
    for(const k of ['start','end','minutes','hours','alerts','pickup','recovery','exercise08','books'])old[k]=d[k];
    old.rev=Utilities.getUuid();
    f.setContent(JSON.stringify(old));
    if(json_(f).rev!==old.rev)throw Error('保存結果が不明です。再読込してください。');
    return old.rev;
  }finally{lock.releaseLock()}
}
