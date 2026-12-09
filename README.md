# LAST SHIFT

最大12人で遊べる3Dの推理ゲーム。1人でマップを歩けるフリーモードもあります。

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

The F2 development panel in either mode uses the server environment variable `GAME_ADMIN_CODE`. Set the value privately in the host's environment to enable unlocking. The repository and browser bundle contain no default key.
