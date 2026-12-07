# まちかどカーショップ物語 — 公開手順メモ（v8）

## このフォルダの中身
| ファイル | 役割 |
|---|---|
| index.html | ゲーム本体（見た目のCSSも内蔵。ネット接続なしでも動作） |
| manifest.webmanifest | ホーム画面に追加したときのアプリ名・アイコン |
| sw.js | オフライン用（更新したら中の CACHE_VERSION を1つ上げる） |
| icons/ | アプリアイコン（192・512px） |
| privacy.html | プライバシーポリシーの雛形（【 】を記入してから公開） |
| _headers | Cloudflare Pages用のキャッシュ設定 |

## 1. Cloudflare Pagesで動作確認（ドラッグ＆ドロップ）
1. Cloudflareのダッシュボードにログイン
2. 「Workers & Pages」→「作成」→「Pages」→ 静的アセットのアップロード（Direct Upload）を選ぶ
3. プロジェクト名を入力（例：machikado-carshop）。これがURLの一部になります
4. このフォルダ（または同梱のZIP）をドラッグ＆ドロップして「デプロイ」
5. 発行された `https://プロジェクト名.pages.dev` をスマホで開いて確認
   - Androidの Chrome：メニュー →「ホーム画面に追加」でアプリのように起動できます
   - 広告の表示テスト：URLの末尾に `?adtest=1` を付けると、広告の代わりに「テスト表示」が出ます（本物の広告は出ません）
6. 更新するとき：同じプロジェクトで「新しいデプロイを作成」→ フォルダを再アップロード（sw.js の CACHE_VERSION を上げてから）

※ ダッシュボードの画面の名前は変わることがあります。見つからない場合は Cloudflare公式ドキュメントの「Pages Direct Upload」を参照してください。
※ アカウント不要で1時間だけ試せる「Cloudflare Drop」（cloudflare.com/drop）もあります。

## 2. Google Play版にするとき（広告収益）
Webゲームをそのまま包んでAndroidアプリにする「Capacitor」を使う想定で、広告の受け皿（AdService）を組み込み済みです。

1. パソコンに Node.js と Android Studio を用意
2. 新しいフォルダで Capacitor を初期化し、Webの中身としてこのフォルダを指定（webDir）
3. Androidプロジェクトを追加し、AdMobプラグイン（@capacitor-community/admob）を入れる
4. AdMobでアプリと広告ユニット（リワード・インタースティシャル）を作成し、
   - AndroidManifest.xml にAdMobのアプリIDを設定
   - index.html の `V8_AD_CONFIG` にある広告ユニットIDを自分のIDに差し替え（初期値はGoogle公式のテスト用ID）
5. 実機で、テスト広告が表示されてから報酬が入ることを確認

### ゲーム内の広告の出し方（設計済み）
- **リワード広告**：「販促・銀行」タブの「応援ボーナス」。1日1回、見るかどうかは遊ぶ人が選べる
- **全画面広告**：月末レポートを閉じたときだけ。3か月に1回、遊び始めて60日間は出さない
- **プレイ中のバナー広告は出さない**（のんびり遊べることを優先）
- Web版では広告は一切出ません

### Google Play公開前のチェックリスト
- [ ] プライバシーポリシーを記入し、公開URL（例：https://〜.pages.dev/privacy.html）をPlay Consoleに登録
- [ ] 「データセーフティ」フォームの回答（AdMobが収集するデータを含める）
- [ ] 「広告を含む」の申告、広告IDの利用申告
- [ ] コンテンツのレーティング（ギャンブル系ミニゲームは初期OFF。ONにできる要素があることも正直に回答）
- [ ] 新規の個人デベロッパーアカウントは、本番公開前にクローズドテストが必要（人数・期間は最新の要件をPlay Consoleで確認）
- [ ] AdMobの同意管理（EU・英国向けに配信する場合）
- [ ] アイコン・スクリーンショット・紹介文の用意

## 3. ゲームの主な設定場所（index.html内）
- `V8_AD_CONFIG`：広告ユニットID・全画面広告の頻度
- `isRelax()`：のんびりモードの判定。テンポは `dayLen`、来客は `spawnChance` / `maxVisitors` の付近
- `V8_UNLOCKS`：のんびりモードで機能が開くタイミング
- `V8_TERMS`：用語「？」の説明文
