const el=id=>document.getElementById(id);
const tell=(a,b)=>{el("state").textContent=a;el("info").textContent=b};
async function boot(){
 if(!navigator.standalone&&!matchMedia("(display-mode: standalone)").matches)return;
 if(typeof publicKey==="undefined") throw Error("公開鍵がありません。setup.cmd 実行後に Mobile を再配置してください。");
 await navigator.serviceWorker.register("./sw.js");
 const reg=await navigator.serviceWorker.ready;
 const prior=await reg.pushManager.getSubscription();
 tell(prior?"通知先を作成済み":"通知を設定","SRVとの接続はテスト通知で確認します。");
 const btn=el("start");btn.hidden=false;
 if(prior)btn.textContent="登録情報を表示";
 btn.onclick=async()=>{
 try{
 if(await Notification.requestPermission()!=="granted")throw Error("設定で通知を許可してください。");
 const s=prior||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
 el("out").value=JSON.stringify(s); el("result").hidden=false;btn.hidden=true;
 tell("通知先を作成済み","初回はSRVでの登録が必要です。");
 }catch(e){tell("設定を確認",e.message)}
 };
 el("copy").onclick=async()=>{
 try{await navigator.clipboard.writeText(el("out").value);el("copy").textContent="コピーしました"}
 catch{el("out").select()}
 }
}
boot().catch(e=>tell("準備できません",e.message));
