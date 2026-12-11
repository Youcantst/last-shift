import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {mkdir, rename, rm, stat} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {setTimeout as wait} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const loopback = '127.0.0.1';
const children = [];
const abort = new AbortController();
let stopping = false;
function stop() {
  stopping = true;
  abort.abort();
  for (const child of children) child.kill();
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
process.once('exit', stop);

async function cloudflared() {
  const architecture = {x64:'amd64', arm64:'amd64', ia32:'386'}[process.arch];
  if (process.platform !== 'win32' || !architecture) {
    throw new Error('Use Start-Last-Shift-Online.cmd on the hosting Windows PC.');
  }
  const directory = join(process.env.LOCALAPPDATA || tmpdir(), 'LastShift');
  await mkdir(directory, {recursive:true});
  const path = join(directory, 'cloudflared-' + architecture + '.exe');
  if (await stat(path).then(file => file.isFile(), () => false)) return path;
  const download = path + '.' + process.pid + '.download';
  const url = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-' + architecture + '.exe';
  console.log('Downloading Cloudflare Tunnel from the official GitHub release...');
  try {
    const response = await fetch(url, {signal:abort.signal});
    if (!response.ok || !response.body) throw new Error('Cloudflare download returned HTTP ' + response.status);
    await pipeline(Readable.fromWeb(response.body), createWriteStream(download), {signal:abort.signal});
    await rename(download, path);
    return path;
  } finally {
    await rm(download, {force:true});
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const listener = createServer().once('error', reject);
    listener.listen(0, loopback, () => {
      const {port} = listener.address();
      listener.close(error => error ? reject(error) : resolve(port));
    });
  });
}

function launch(command, args, options) {
  const child = spawn(command, args, {cwd:project, windowsHide:true, ...options});
  children.push(child);
  const result = new Promise(resolve => {
    child.once('error', error => resolve(error.message));
    child.once('close', (code, signal) => resolve('exit ' + (signal || code)));
  });
  return {child, result};
}

try {
  const executable = await cloudflared();
  const port = await freePort();
  const local = 'http://' + loopback + ':' + port;
  // Public sessions never fall back to the legacy shared administrator code.
  const admin = process.env.GAME_ADMIN_CODE?.trim() || randomBytes(24).toString('hex');
  const server = launch(process.execPath, ['server.mjs'], {
    env:{...process.env, PORT:String(port), HOST:loopback, GAME_ADMIN_CODE:admin},
    stdio:['ignore', 'inherit', 'inherit']
  });
  const ready = (async () => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const response = await fetch(local + '/socket.io/socket.io.js', {signal:AbortSignal.timeout(850)}).catch(() => null);
      await response?.body?.cancel();
      if (response?.ok) return null;
      await wait(250, undefined, {signal:abort.signal});
    }
    return 'The local game server did not respond.';
  })();
  const serverError = await Promise.race([ready, server.result]);
  if (serverError) throw new Error(serverError);
  console.log('Local game: ' + local);
  console.log('Waiting for a public HTTPS link. Keep this window open.');
  const delays = [30000, 60000, 120000];
  for (let attempt = 0; !stopping; attempt++) {
    const tunnel = launch(executable, ['tunnel', '--url', local, '--no-autoupdate'], {
      stdio:['ignore', 'pipe', 'pipe']
    });
    let link = '';
    let buffered = '';
    let rateLimited = false;
    function log(chunk) {
      process.stdout.write(chunk);
      if (link) return;
      buffered = (buffered + chunk.toString()).slice(-8192);
      rateLimited ||= /(?:status(?: code)?[ :]+|HTTP[ /]+)429\b/i.test(buffered);
      const match = buffered.match(/https:\/\/[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com\b/i);
      if (!match) return;
      link = match[0];
      console.log('\nShare this link with your friends: ' + link + '\n');
    }
    tunnel.child.stdout.on('data', log);
    tunnel.child.stderr.on('data', log);
    const exited = await Promise.race([
      tunnel.result.then(reason => ({source:'Tunnel', reason})),
      server.result.then(reason => ({source:'Game server', reason}))
    ]);
    if (stopping) break;
    if (exited.source !== 'Tunnel' || link || !rateLimited) {
      throw new Error(exited.source + ' stopped: ' + exited.reason);
    }
    const delay = delays[attempt];
    if (delay === undefined) {
      throw new Error('Cloudflare is still limiting new public links (HTTP 429). No public link was issued. Try again later.');
    }
    console.log('Cloudflare is limiting new links (HTTP 429). Retrying in ' + delay/1000 + ' seconds...');
    const stopped = await Promise.race([wait(delay, undefined, {signal:abort.signal}), server.result]);
    if (!stopping && stopped) throw new Error('Game server stopped: ' + stopped);
  }
} catch (error) {
  if (!stopping) {
    console.error(error.message);
    process.exitCode = 1;
  }
} finally {
  stop();
}
