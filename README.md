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

- ホストPCでNode.js 24 LTSを入れ、ZIPを展開して `Start-Last-Shift.cmd` を開きます。初回は依存関係をインストールします。友達はブラウザでプレイできます。
- まずホストPCで [http://localhost:3000](http://localhost:3000) を開いて起動を確認します。別の回線から遊ぶには、ルーター経由で外から届く公開URLを用意します。ルーターの構成や契約回線により、直接公開できない場合があります。
- 近接ボイスを使う場合は、有効な証明書のあるHTTPSのURLを用意します。LAN用アドレスやlocalhostは自宅の外では使えません。
- 公開前に `GAME_ADMIN_CODE` を自分専用の値に設定します。ホストPCは起動したままスリープを無効にし、ゲームサーバーのウィンドウを開いたままにします。

公開用HTTPSの設定例は `hosting/Caddyfile.example` にあります。Caddyを使う場合、公開ホスト名を自宅回線の公開アドレスに向け、ルーターからホストPCの80/443番に転送します。Node.jsは `HOST=127.0.0.1` で起動すれば、3000番はPC内だけで受け付けます。公開後は自宅Wi-Fiを切ったスマホからHTTPSのURLを開いて確認します。公開アドレスやポート転送は利用中の回線に依存します。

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
