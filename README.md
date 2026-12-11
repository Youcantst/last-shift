# LAST SHIFT

最大24人で遊べる3Dの推理ゲーム。1人でマップを歩けるフリーモードもあります。

## 起動

1. [Node.js 24 LTS](https://nodejs.org/) をインストールします。
2. ZIPを展開し、`LAST-SHIFT` フォルダーでターミナルを開きます。
3. 次のコマンドを順に実行します。初回の依存関係のインストールにはインターネット接続が必要です。

   ```sh
   npm ci --omit=dev
   npm start
   ```

4. WebGLに対応したブラウザで [http://localhost:3000](http://localhost:3000) を開きます。サーバーを止めるにはターミナルで Ctrl+C を押します。

同じネットワークの端末から参加する場合は、起動したPCのLANアドレスを使います（例 `http://192.168.1.10:3000`）。別のネットワークの友達と遊ぶ場合は、公開したNode.jsサーバーのURLを共有してください。ルームコードを使う場合も、全員が同じサーバーへ接続します。

## Windows PCで友達に公開する

1. ホストPCにNode.js 24 LTSを入れ、最新版のZIPを展開します。
2. `Start-Last-Shift-Online.cmd` を開きます。初回は依存関係と公式のCloudflare Tunnelをダウンロードします。
3. 黒い画面に表示される `Share this link with your friends` のHTTPS URLを共有します。スマホの5Gや別のWi-Fiからも、同じURLをブラウザで開いて参加できます。

CloudflareがHTTP 429を返すなど、トンネルを確立できない場合は、WindowsのOpenSSHクライアント（`ssh.exe`）でPinggyに自動で切り替えます。Pinggyからパスワードを求められたら、何も入力せずEnterを押します。公開URL経由でゲームサーバーに接続できた後に共有用リンクを表示します。Cloudflareのトンネルが登録済みで自動確認が通らなかった場合は、トンネルを開いたまま確認用URLを表示します。スマホ回線からロビーを開けることを確認してから共有してください。Pinggyの無料リンクは60分で切れるので、続けるときは起動し直して新しいリンクを共有してください。

Quick Tunnelは無料の一時公開用です。起動し直すとURLが変わる場合があります。遊ぶ間はホストPCをスリープさせず、黒い画面を開いたままにします。Ctrl+Cで終了します。
管理者パネルを使う場合は、起動前に自分専用の `GAME_ADMIN_CODE` を指定します。未指定時は公開セッション専用のランダム値を使います。通常のPC内起動には `Start-Last-Shift.cmd` を使えます。

公開用HTTPSの設定例は `hosting/Caddyfile.example` にあります。Caddyを使う場合、公開ホスト名を自宅回線の公開アドレスに向け、ルーターからホストPCの80/443番に転送します。Node.jsは `HOST=127.0.0.1` で起動すれば、3000番はPC内だけで受け付けます。公開後は自宅Wi-Fiを切ったスマホからHTTPSのURLを開いて確認します。公開アドレスやポート転送は利用中の回線に依存します。

## Who I AM

Last Shiftのロビーで、準備OKの上にあるモード切替から **Who I AM** を選びます。2人で1対1、4人で2対2になります。ホストが準備OKを押すと、同じパーティーのメンバーと対戦が始まります。試合終了後はLast Shiftのロビーに戻ります。

## FPSの操作

貨物ヤード・水処理プラント・鉄道整備区・採石場・製油所から選べます。試合中も左上の画質メニューで低・中・高を切り替えられます。復活は空いている地面を選び、生存中の味方がいるときは近くを優先します。

1対1は2分間のキル数勝負です。倒されると3秒で復活し、時間切れでキル数が多い側が勝利します。同数なら引き分けです。

オーバーシールドは最大90で、通常シールドと体力より先にダメージを受けます。最後に被弾してから5秒待つと、0.1秒ごとに1ずつ戻ります。

- WASDで移動、前方向への移動中にShiftでダッシュ、Spaceでジャンプ。Fは移動中にスライディング、停止中にしゃがみの切り替え。
- 左クリックで発射、右クリックで照準、Rで装填。武器は1～3またはホイールで切り替え。
- 試合開始時に回復アイテムを1個所持。ダメージを受けた後、Eまたは画面の回復ボタンで5秒かけて最大70回復します。体力を優先し、残りはシールドに使います。回復中は武器を使えず、被弾すると5秒の計測がリセットされます。
- スマホでは左スティックで移動しながら、画面の空いている部分をドラッグして照準を動かせます。発射ボタンを押したまま指を動かすこともできます。

## 操作

- WASDで移動、Shiftで走る、マウスで視点操作。
- Rで一人称／三人称を切り替え。Eで端末や通報を操作。
- インポスターは左クリックでキル、Tで停電、Fでバナナ化。
- Nでマップと参加者一覧。会議中はFで発言、6のあとに7でエモート。
- スマホでは移動パッドと画面内の操作ボタンを使用。

## Renderに公開する場合

このリポジトリをRenderのBlueprintに接続すると、`render.yaml` の設定でNode.jsサーバーを起動できます。作成されたWeb ServiceのURLを参加者に共有してください。ルームと試合の状態はサーバーのメモリに保存されるため、再起動すると進行中の試合は終了します。

## アニメーション

キャラクターの移動とジェスチャーには、KinemIQ Free Animation Pack の Quaternius モーション（CC0）を使用しています。元の FBX は `tools/bake-motion.py` でゲーム用の関節角に変換できます。

## 近接ボイスチャット

「ボイス設定」で、マイクのミュート／オープンマイクと、他プレイヤーの音声のオン／オフを切り替えられます。利用には対応ブラウザと、HTTPS（ローカル開発では localhost）が必要です。音声は WebRTC を優先し、直接つながらない相手にはゲームサーバー経由で中継します。音声は保存しません。

### STREETLINE

`/build-lab/` opens the first-person town arena. Create an A or B team room, or join a public room by selecting a team. A round starts when both teams are represented. New players during a round spectate until the next one.

The F2 panel in either mode accepts the shared game passcode by default. The optional server environment variable `GAME_ADMIN_CODE` overrides it.
