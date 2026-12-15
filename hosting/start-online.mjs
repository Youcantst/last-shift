import {spawn} from 'node:child_process';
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

async function publicLink(tunnel, pattern, local, server, {timeoutMs = 60000, registrationMessage = ''} = {}) {
  let buffered = '';
  let reportedUrl = '';
  let registered = false;
  let lastStatus;
  let candidate;
  const announced = new Promise(resolve => { candidate = resolve; });
  function log(chunk) {
    process.stdout.write(chunk);
    buffered = (buffered + chunk.toString()).slice(-8192);
    const match = buffered.match(pattern);
    if (!reportedUrl && match) {
      reportedUrl = match[0];
      candidate(reportedUrl);
    }
    registered ||= Boolean(registrationMessage && buffered.includes(registrationMessage));
  }
  tunnel.child.stdout.on('data', log);
  tunnel.child.stderr.on('data', log);
  const exited = Promise.race([
    tunnel.result.then(reason => ({error:'Tunnel stopped: ' + reason})),
    server.result.then(reason => ({error:'Game server stopped: ' + reason}))
  ]);
  const validation = new AbortController();
  const deadline = AbortSignal.any([abort.signal, validation.signal, AbortSignal.timeout(timeoutMs)]);
  const timeout = new Promise(resolve => {
    deadline.addEventListener('abort', () => resolve({error:'Timed out waiting for a working public URL.'}), {once:true});
  });
  const verified = announced.then(async url => {
    const handshakePath = '/socket.io/?EIO=4&transport=polling';
    while (!deadline.aborted) {
      try {
        const response = await fetch(url + handshakePath, {
          signal:AbortSignal.any([deadline, AbortSignal.timeout(3500)]),
          headers:{Accept:'text/plain'},
          redirect:'error'
        });
        lastStatus = response.status;
        if (response.ok) {
          if (/^0\{"sid":/.test(await response.text())) {
            const files = [
              ['/', /text\/html/i, 'id="gameModule"'],
              ['/socket.io/socket.io.js', /javascript/i, 'Socket.IO'],
              ['/app.mjs', /javascript/i, "socket.on('connect'"]
            ];
            const loaded = await Promise.all(files.map(async ([path, type, marker]) => {
              const asset = await fetch(url + path, {
                signal:AbortSignal.any([deadline, AbortSignal.timeout(14000)]),
                redirect:'error'
              });
              if (!asset.ok || !type.test(asset.headers.get('content-type') || '')) {
                await asset.body?.cancel();
                return false;
              }
              return (await asset.text()).includes(marker);
            }));
            if (loaded.every(Boolean)) return {url};
          }
        } else {
          await response.body?.cancel();
        }
      } catch {
        // The relay can announce its URL before it routes traffic.
      }
      await wait(900, undefined, {signal:deadline}).catch(() => {});
    }
    return {error:'Could not reach the game through the public URL. Local game: ' + local};
  });
  const result = await Promise.race([verified, exited, timeout]);
  const stillRunning = tunnel.child.exitCode === null && tunnel.child.signalCode === null
    && server.child.exitCode === null && server.child.signalCode === null;
  validation.abort();
  if (!result.url) {
    if (!stopping && stillRunning && registered && reportedUrl) {
      return {pendingUrl:reportedUrl, lastStatus, exited};
    }
    tunnel.child.kill();
  }
  return {...result, exited};
}

try {
  const port = await freePort();
  const local = 'http://' + loopback + ':' + port;
  const server = launch(process.execPath, ['server.mjs'], {
    env:{...process.env, PORT:String(port), HOST:loopback},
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
  const options = {stdio:['ignore', 'pipe', 'pipe']};
  let result;
  try {
    const executable = await cloudflared();
    result = await publicLink(
      launch(executable, ['tunnel', '--url', local, '--no-autoupdate'], options),
      /https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i, local, server, {registrationMessage:'Registered tunnel connection'}
    );
  } catch (error) {
    result = {error:error.message};
  }
  if (!result.url && !result.pendingUrl && !stopping) {
    console.log(result.error + ' Trying localhost.run.');
    result = await publicLink(
      launch('ssh', [
        '-T', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new',
        '-o', 'ConnectTimeout=10', '-o', 'ExitOnForwardFailure=yes',
        '-o', 'ServerAliveInterval=20', '-o', 'ServerAliveCountMax=3',
        '-R', '80:' + loopback + ':' + port, 'nokey@localhost.run'
      ], options),
      /https:\/\/[a-z0-9-]+\.(?:app\.)?lhr\.life(?![\w.-])/i, local, server, {timeoutMs:45000, registrationMessage:'tunneled with tls termination'}
    );
  }
  if (!result.url && !result.pendingUrl && !stopping) {
    console.log(result.error + ' Switching to Pinggy.');
    console.log('If Pinggy asks for a password, press Enter without typing anything.');
    const ssh = launch('ssh', [
      '-T', '-p', '443', '-o', 'BatchMode=no', '-o', 'PreferredAuthentications=password',
      '-o', 'NumberOfPasswordPrompts=1', '-o', 'StrictHostKeyChecking=accept-new',
      '-o', 'ConnectTimeout=12', '-o', 'ExitOnForwardFailure=yes',
      '-o', 'ServerAliveInterval=20', '-o', 'ServerAliveCountMax=3',
      '-R', '0:' + loopback + ':' + port, 'free.pinggy.io'
    ], {windowsHide:false, stdio:['inherit', 'pipe', 'pipe']});
    result = await publicLink(ssh, /https:\/\/[a-z0-9-]+\.(?:[a-z0-9-]+\.)*pinggy(?:\.(?:link|io|net)|-free\.link)\b/i, local, server, {timeoutMs:120000});
    if (result.url) console.log('Pinggy free links expire after 60 minutes. If the browser shows a Pinggy notice, use its continue button.');
  }
  if (stopping) process.exitCode = 0;
  else if (result.url || result.pendingUrl) {
    if (result.url) console.log('\nShare this link with your friends: ' + result.url + '\n');
    else {
      const status = result.lastStatus ? ' (last HTTP status ' + result.lastStatus + ')' : '';
      console.log('\nPublic URL (automatic check did not pass' + status + '): ' + result.pendingUrl);
      console.log('The tunnel is still running. Open the link on mobile data and check that the lobby loads before sharing.');
    }
    const disconnected = await result.exited;
    if (!stopping) throw new Error(disconnected.error + '. Restart to get a new public link.');
  } else {
    console.error('No working public link: ' + result.error);
    console.log('The local game is still running. Press Ctrl+C to stop.');
    await server.result;
  }

} catch (error) {
  if (!stopping) {
    console.error(error.message);
    process.exitCode = 1;
  }
} finally {
  stop();
}
