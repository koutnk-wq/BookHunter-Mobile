const assert=require('node:assert/strict');
let user='me',writes=0,data={rev:'a',keep:true};
const Session={getActiveUser:()=>({getEmail:()=>user}),getEffectiveUser:()=>({getEmail:()=>'me'})};
const item={isTrashed:()=>false,getFilesByName:()=>iter(),getId:()=>'id',getBlob:()=>({getDataAsString:()=>JSON.stringify(data)}),setContent:s=>{writes++;data=JSON.parse(s)}};
function iter(){let n=1;return {hasNext:()=>n>0,next:()=>{n--;return item}}}
const DriveApp={getRootFolder:()=>({getFoldersByName:()=>iter()})},Utilities={getUuid:()=>'b'},LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
loadStatus();loadConfig();assert.equal(writes,0);
let d={start:'08:00',end:'18:00',minutes:1,hours:0,books:[],alerts:true,recovery:true,pickup:true};
user='other';assert.throws(()=>saveConfig('id','a',d));user='me';
assert.throws(()=>saveConfig('id','x',d));assert.throws(()=>saveConfig('id','a',{...d,minutes:0}));
assert.equal(saveConfig('id','a',d),'b');assert.equal(writes,1);assert(data.keep);console.log('ok')
