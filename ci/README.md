# BookHunter Mobile 公開手順

Windowsの巡回・購入待機を止める必要はありません。操作は普段使うPCで行います。Google側で編集中の変更は先に確認し、自動更新中は同時編集しないでください。

1. [GitHub Environments](https://github.com/koutnk-wq/BookHunter-Mobile/settings/environments) で bookhunter を作成し Deployment branches and tags を Selected branches and tags にして Branch の main だけを許可。利用できない場合はここで停止。mainの書込権限は信頼できる本人だけに限定。ワークフローを変更できる人は認証情報を利用できるためです。
2. [Apps Script 設定](https://script.google.com/home/usersettings) で Google Apps Script API を有効化。[Google Cloud](https://console.cloud.google.com/apis/library/script.googleapis.com) でデプロイ専用プロジェクトを選ぶか作成し、Google Apps Script API を有効化。既存の通知用や監視用OAuth設定は変更しません。
3. Google Auth Platform でアプリ名と連絡先を設定。個人用は外部、テストユーザーに自分を登録。データアクセスは https://www.googleapis.com/auth/script.projects と https://www.googleapis.com/auth/script.deployments の2つ。これらは本人の他のスクリプトにも及ぶ権限です。クライアント作成でデスクトップアプリを選びJSONをPC上の同期対象外に保存。テスト公開中は更新トークンが通常7日で失効するので、継続利用前に公開ステータスと権限を確認し再認証してください。ウェブアプリ自体のアクセスは常に自分のみ。
4. PCにPython 3と [GitHub CLI](https://cli.github.com/) を用意。ターミナルで gh auth login を実行し github.com へ本人としてログイン。このリポジトリの ci/login.py をダウンロードし内容を確認。保存場所で Windows は python login.py 、Mac は python3 login.py を実行。JSONのパス、Apps Script のプロジェクト設定のスクリプトID、デプロイを管理にある既存のデプロイIDを順番に入力。Googleの画面で本人が承認。対象が正しい場合だけ YES を入力。gh が5つの値を環境シークレットに登録します。秘密情報はチャットやリポジトリに貼らないでください。
5. [Actions](https://github.com/koutnk-wq/BookHunter-Mobile/actions/workflows/mobile-gas.yml) で Run workflow → main → check。Googleには書き込みません。Private deployment verified を確認。ファイルはコード.gs（またはCode.gs）、Index.html、appsscript.json の3つ。本人限定で自分として実行。エラー時は対象ID、未公開の編集、マニフェストを確認し、公開範囲を広げないでください。
6. 差分を確認して Run workflow → main → deploy。同じ内容なら更新しません。今後の自動化は [Repository variables](https://github.com/koutnk-wq/BookHunter-Mobile/settings/variables/actions) で GAS_AUTO を true に設定。対象ファイルまたはci・workflow更新時にテストが通れば自動公開。停止は変数削除。古い実行の再実行は避けてください。
7. 復旧はまず GAS_AUTO を削除して進行中の処理がないか確認。Apps Script のデプロイを管理で既存デプロイを編集し、ログの previous version に戻す。公開版とエディタの内容が異なる時は手動で照合し、GitHubも修正するまで自動化は停止。途中失敗時は公開版と下書きを別々に確認します。利用終了時はGoogleの接続許可を取り消し、環境シークレットを削除。
