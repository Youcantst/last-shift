import * as T from '/vendor/three.module.js'
const $ = (id) => document.getElementById(id),
  s = io('/who')
let movieStart = performance.now(),
  movieOffset = 0
const movieAge = () =>
  Math.max(0, (performance.now() - movieStart) / 1000 + movieOffset)
let state,
  stream,
  peers = new Map()
const emit = (e, v) => s.emit(e, v)
const button = (parent, label, fn) => {
  const b = document.createElement('button')
  b.textContent = label
  b.onclick = fn
  parent.append(b)
  return b
}
const line = (parent, x) => {
  const d = document.createElement('div')
  d.textContent = x
  parent.append(d)
}
const notice = (x) => {
  const d = document.createElement('div')
  d.className = 'notice'
  d.textContent = x
  $('toast').append(d)
  setTimeout(() => d.remove(), 3000)
}
s.on('notice', notice)
const auth = Object.fromEntries(new URLSearchParams(location.hash.slice(1)))
function back() {
  if (parent === window) location.assign('/')
  else parent.postMessage({ type: 'who-return' }, location.origin)
}
$('whoReturn').onclick = () => {
  s.emit('whoLeave')
  back()
}
s.on('connect', () =>
  s.emit('whoJoin', auth, (error) => {
    if (error) {
      notice(error)
      setTimeout(back, 1500)
    }
  }),
)
s.on('whoEnd', back)
const draftTimers = new Map()
function entry(label, event, max = 100) {
  const d = state.draft?.[event],
    i = document.createElement('input')
  i.placeholder = label
  i.maxLength = max
  i.value = d?.text || ''
  i.dataset.kind = event
  $('controls').append(i)
  let composing = false
  const flush = () => {
    clearTimeout(draftTimers.get(event))
    emit('draft', { kind: event, text: i.value })
  }
  const queue = () => {
    if (composing) return
    clearTimeout(draftTimers.get(event))
    draftTimers.set(event, setTimeout(flush, 300))
  }
  i.oncompositionstart = () => {
    composing = true
    clearTimeout(draftTimers.get(event))
  }
  i.oncompositionend = () => {
    composing = false
    queue()
  }
  i.oninput = queue
  const btn = button(
    $('controls'),
    '承認 ' + (d?.ids?.length || 0) + '/' + state.rules.mode / 2,
    () => {
      if (composing) return
      flush()
      emit('approve', event)
    },
  )
  btn.dataset.approve = event
}
function voteLabel(v) {
  return (
    v +
    ' ' +
    Object.values(state.ballot || {}).filter((x) => x === v).length +
    '/' +
    state.rules.mode / 2
  )
}
let lastRoll = 0,
  rollTimer,
  lastKey = ''
s.on('state', (r) => {
  if (!state || state.phase !== r.phase || state.cinemaAt !== r.cinemaAt) {
    movieStart = performance.now()
    movieOffset = Math.max(
      0,
      Math.min(
        1,
        r.serverNow && r.phaseAt ? (r.serverNow - r.phaseAt) / 1000 : 0,
      ),
    )
  }
  state = r
  const lobby = ['lobby', 'waiting'].includes(r.phase)
  for (const i of $('controls').querySelectorAll('[data-kind]')) {
    const d = r.draft?.[i.dataset.kind]
    if (document.activeElement !== i) i.value = d?.text || ''
    const b = $('controls').querySelector(
      '[data-approve="' + i.dataset.kind + '"]',
    )
    if (b)
      b.textContent = '承認 ' + (d?.ids?.length || 0) + '/' + r.rules.mode / 2
  }
  $('loading').hidden = r.phase !== 'connecting'
  $('topic').textContent = lobby ? '' : r.topic
  $('secret').textContent = lobby
    ? ''
    : '相手の正体：' +
      (r.otherAnswer || '未設定') +
      '　自分：' +
      (r.reveal?.[1 - r.team] || '？？？')
  $('members').textContent = r.players
    .filter((p) => $('scope').value === 'party' || lobby || p.team === r.team)
    .map((p) => p.name)
    .join(' / ')
  $('history').textContent = lobby
    ? ''
    : r.history
        .slice(-3)
        .map((h) => h.name + '：' + h.text)
        .join('\n')
  const key = JSON.stringify([
    r.phase,
    r.turn,
    r.pending,
    r.readyAnswer,
    r.played,
    r.deadline,
    r.roll,
    r.votes,
    r.voted,
    r.ok,
    r.okMe,
    r.spectator,
    r.ballot,
    r.guessText,
    r.hintUsed,
    r.surrender,
  ])
  if (key !== lastKey) {
    lastKey = key
    const focus = document.activeElement?.dataset.kind,
      caret = document.activeElement?.selectionStart
    $('controls').replaceChildren()
    const msg = (x) => {
      const el = document.createElement('div')
      el.className = 'statusCard'
      el.textContent = x
      $('controls').append(el)
    }
    if (r.phase === 'roll') {
      msg('再抽選 ' + r.votes + '/' + r.active)
      if (!r.spectator) {
        button($('controls'), r.voted ? '投票取消' : '再抽選', () =>
          emit('rollVote'),
        )
        button($('controls'), 'このお題で開始 ' + r.ok + '/' + r.active, () =>
          emit('rollOK'),
        )
      }
    }
    if (r.phase === 'rpsWind') msg('じゃんけん…')
    if (r.phase === 'rpsShow')
      msg(
        (r.hands || [])
          .map((h) => ({ rock: '✊', paper: '✋', scissors: '✌️' })[h])
          .join(' VS '),
      )
    if (r.spectator && ['choose', 'rps', 'play'].includes(r.phase))
      msg('観戦中')
    else if (r.phase === 'choose') {
      if (r.readyAnswer) msg('相手チームを待っています')
      else entry('相手チームの正体', 'answer')
    }
    if (!r.spectator && r.phase === 'rps') {
      if (r.played) msg('相手チームを待っています')
      else
        for (const [l, h] of [
          ['✊ グー', 'rock'],
          ['✌ チョキ', 'scissors'],
          ['✋ パー', 'paper'],
        ])
          button($('controls'), l, () => emit('hand', h))
    }
    if (!r.spectator && r.phase === 'play') {
      if (r.turn === r.team) {
        if (r.pending) msg('回答待ち')
        else {
          entry('質問（20文字）', 'ask', 20)
          entry('正体を当てる', 'guess')
        }
      } else if (r.pending) {
        msg(r.pending)
        for (const a of [
          'はい',
          '部分的にそう',
          'いいえ',
          'わからない',
          'どちらでもない',
        ])
          button($('controls'), voteLabel(a), () => emit('reply', a))
      } else msg('相手チームのターン')
    }
    if (r.phase === 'judge') {
      msg('推測：' + r.guessText)
      if (!r.spectator && r.turn !== r.team) {
        msg('設定した正体：' + r.otherAnswer)
        for (const v of ['正解', '不正解'])
          button($('controls'), voteLabel(v), () => emit('judge', v))
      } else msg('判定待ち')
    }
    if (r.phase === 'aborted')
      msg('チームメンバーが抜けました。ゲームが終了します')
    if (!r.spectator && ['play', 'judge'].includes(r.phase))
      button(
        $('controls'),
        '降参 ' + r.surrender + '/' + r.rules.mode / 2,
        () => {
          if (confirm('本当に降参しますか？')) emit('surrender')
        },
      )
    if (r.spectator && r.phase === 'play')
      button($('controls'), '拍手', () => emit('gesture', 'clap'))
    if (!r.spectator && r.phase === 'play')
      button($('controls'), '考える', () => emit('gesture', 'think'))
    if (r.phase === 'arrival') msg('対戦会場へ移動中')
    if (r.phase === 'reveal') {
      msg('答え合わせ')
      msg('青チームの正体：' + r.reveal?.[1])
      msg('赤チームの正体：' + r.reveal?.[0])
    }
    if (r.phase === 'end') {
      msg(
        r.players
          .filter((p) => p.team === r.winner)
          .map((p) => p.name)
          .join('、') + ' の勝利！',
      )
      r.stats.forEach((a, i) =>
        msg(
          'チーム ' +
            (i + 1) +
            ' 質問 ' +
            a.questions +
            ' / 回答 ' +
            a.replies +
            ' / 推測 ' +
            a.guesses,
        ),
      )
    }
    if (focus) {
      const el = [...$('controls').querySelectorAll('input')].find(
        (i) => i.dataset.kind === focus,
      )
      if (el) {
        el.focus()
        el.setSelectionRange(caret, caret)
      }
    }
  }
  if (r.phase === 'roll' && lastRoll !== r.roll) {
    lastRoll = r.roll
    animateRoll(r)
  }
  layout()
  refreshPaper()
  voiceSync()
  speech(r)
  updateExtras(r)
})
setInterval(() => {
  $('timer').textContent =
    ['rps', 'rpsWind', 'rpsShow', 'reveal', 'end'].includes(state?.phase) &&
    state?.deadline
      ? Math.max(
          0,
          Math.ceil((state.deadline - state.serverNow) / 1000 - movieAge()),
        ) + ' 秒'
      : ''
}, 200)
$('scope').onchange = () => {
  if (state)
    $('members').textContent = state.players
      .filter(
        (p) =>
          $('scope').value === 'party' ||
          state.phase === 'lobby' ||
          p.team === state.team,
      )
      .map((p) => p.name)
      .join(' / ')
}
$('send').onclick = () => {
  emit('chat', { scope: $('scope').value, text: $('message').value })
  $('message').value = ''
}
$('message').onkeydown = (e) => {
  if (e.key === 'Enter') $('send').click()
}
s.on('chat', (d) => {
  line($('messages'), '[' + d.scope + '] ' + d.name + '：' + d.text)
  while ($('messages').children.length > 100) $('messages').firstChild.remove()
  $('messages').scrollTop = $('messages').scrollHeight
})
function allowed(id) {
  return state?.players.some(
    (p) =>
      p.id === id &&
      id !== state.me &&
      !!p.spectator === !!state.spectator &&
      (state.spectator || state.phase === 'lobby' || p.team === state.team),
  )
}
function peer(id) {
  if (peers.has(id)) return peers.get(id)
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  })
  const a = document.createElement('audio')
  a.autoplay = true
  document.body.append(a)
  const tr = pc.addTransceiver('audio', { direction: 'sendrecv' })
  if (stream) tr.sender.replaceTrack(stream.getAudioTracks()[0])
  const obj = { pc, a, tr, queue: [] }
  peers.set(id, obj)
  pc.ontrack = (e) => {
    a.srcObject = e.streams[0] || new MediaStream([e.track])
    a.play().catch(() => {
      notice('音声再生には画面をタップしてください')
    })
  }
  pc.onicecandidate = (e) => {
    if (e.candidate)
      emit('signal', { to: id, data: { candidate: e.candidate } })
  }
  return obj
}
async function voiceSync() {
  if (!state) return
  for (const [id, o] of peers)
    if (!allowed(id)) {
      o.pc.close()
      o.a.remove()
      peers.delete(id)
    }
  for (const p of state.players)
    if (allowed(p.id) && state.me < p.id && !peers.has(p.id)) {
      try {
        const o = peer(p.id)
        await o.pc.setLocalDescription(await o.pc.createOffer())
        emit('signal', {
          to: p.id,
          data: { description: o.pc.localDescription },
        })
      } catch (e) {
        console.warn(e)
      }
    }
}
s.on('signal', async ({ from, data }) => {
  if (!allowed(from)) return
  try {
    const o = peer(from)
    if (data.description) {
      await o.pc.setRemoteDescription(data.description)
      for (const c of o.queue) await o.pc.addIceCandidate(c)
      o.queue = []
      if (data.description.type === 'offer') {
        await o.pc.setLocalDescription(await o.pc.createAnswer())
        emit('signal', {
          to: from,
          data: { description: o.pc.localDescription },
        })
      }
    } else if (data.candidate) {
      if (o.pc.remoteDescription) await o.pc.addIceCandidate(data.candidate)
      else o.queue.push(data.candidate)
    }
  } catch (e) {
    console.warn(e)
  }
})
$('mic').onclick = async () => {
  try {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop())
      stream = null
      for (const o of peers.values()) await o.tr.sender.replaceTrack(null)
    } else {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      for (const o of peers.values())
        await o.tr.sender.replaceTrack(stream.getAudioTracks()[0])
      voiceSync()
    }
    $('mic').textContent = stream ? '🎙 ON' : '🎙 OFF'
  } catch (e) {
    notice('マイクを使用できません')
  }
}
s.on('disconnect', () => {
  for (const o of peers.values()) {
    o.pc.close()
    o.a.remove()
  }
  peers.clear()
  notice('接続が切れました')
})
const scene = new T.Scene()
scene.background = new T.Color(0x385e8d)
const camera = new T.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 100)
const renderer = new T.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
renderer.setSize(innerWidth, innerHeight)
document.body.prepend(renderer.domElement)
scene.add(new T.HemisphereLight(0xffffff, 0x536780, 2.3))
const light = new T.DirectionalLight(0xffe6ca, 3)
light.position.set(3, 7, 5)
scene.add(light)
function mesh(g, c, x, y, z, p = scene) {
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: c }))
  m.position.set(x, y, z)
  p.add(m)
  return m
}
mesh(new T.BoxGeometry(40, 0.2, 40), 0x647c98, 0, -0.12, 0)
const lobbyGroup = new T.Group(),
  matchGroup = new T.Group(),
  avatars = new T.Group()
scene.add(lobbyGroup, matchGroup, avatars)
const slots = [
  [-2.7, -0.6],
  [-0.9, 0.5],
  [0.9, -0.6],
  [2.7, -1.5],
]
for (const [x, z] of slots)
  for (const side of [-1, 1]) {
    const p = mesh(
      new T.CylinderGeometry(
        0.78,
        0.85,
        0.18,
        48,
        1,
        false,
        side === 1 ? 0 : Math.PI,
        Math.PI,
      ),
      0x999fa8,
      x,
      0.09,
      z,
      lobbyGroup,
    )
    p.userData = { x, side, z }
  }
mesh(new T.BoxGeometry(4.2, 0.18, 2.2), 0xa98259, 0, 1.12, 0, matchGroup)
for (const x of [-1.8, 1.8])
  for (const z of [-0.85, 0.85])
    mesh(new T.BoxGeometry(0.15, 1.1, 0.15), 0x42352d, x, 0.55, z, matchGroup)
for (const x of [-1.15, 0, 1.15])
  for (const z of [-1.65, 1.65]) {
    const seat = mesh(
      new T.BoxGeometry(0.7, 0.15, 0.7),
      0x38495e,
      x,
      0.62,
      z,
      matchGroup,
    )
    seat.userData.chair = x
    const back = mesh(
      new T.BoxGeometry(0.7, 0.8, 0.12),
      0x38495e,
      x,
      1,
      z + Math.sign(z) * 0.35,
      matchGroup,
    )
    back.userData.chair = x
  }
let models = [],
  layoutKey = '',
  previousLobbyIds = new Set(),
  departing = [],
  shakeUntil = 0
function avatar(p) {
  const g = new T.Group(),
    c = new T.Color().setHSL(p.color / 360, 0.62, 0.48)
  avatars.add(g)
  mesh(new T.CapsuleGeometry(0.28, 0.52), c, 0, 1.25, 0, g)
  const head = new T.Group()
  head.position.y = 1.95
  g.add(head)
  mesh(new T.SphereGeometry(0.29, 20, 16), 0xe5b48e, 0, 0, 0, head)
  mesh(
    new T.SphereGeometry(0.295, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.43),
    0x3c3029,
    0,
    0.045,
    0,
    head,
  )
  for (const x of [-0.1, 0.1])
    mesh(new T.SphereGeometry(0.027), 0x222222, x, 0.015, 0.27, head)
  const arms = [],
    legs = []
  for (const sign of [-1, 1]) {
    const a = new T.Group()
    a.position.set(sign * 0.36, 1.53, 0)
    g.add(a)
    mesh(new T.CapsuleGeometry(0.105, 0.36), c, 0, -0.23, 0, a)
    mesh(new T.SphereGeometry(0.105), 0xe5b48e, 0, -0.48, 0, a)
    arms.push(a)
    const l = new T.Group()
    l.position.set(sign * 0.14, 0.95, 0)
    g.add(l)
    mesh(new T.CapsuleGeometry(0.12, 0.55), 0x283548, 0, -0.35, 0, l)
    mesh(new T.BoxGeometry(0.25, 0.15, 0.35), 0x222831, 0, -0.83, 0.06, l)
    legs.push(l)
  }
  const tag = document.createElement('div')
  tag.className = 'tag'
  $('labels').append(tag)
  return { g, head, arms, legs, tag, p }
}
function layout() {
  if (!state) return
  const lobby = ['lobby', 'waiting', 'drop'].includes(state.phase),
    key = JSON.stringify([
      lobby,
      state.players.map((p) => [p.id, p.team, p.spectator]),
    ])
  if (key !== layoutKey) {
    layoutKey = key
    const nextIds = new Set(state.players.map((p) => p.id))
    for (const m of models) {
      if (lobby && !nextIds.has(m.p.id)) {
        m.departAt = performance.now()
        m.tag.remove()
        departing.push(m)
        continue
      }
      m.tag.remove()
      m.g.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
      avatars.remove(m.g)
    }
    models = []
    const me = state.players.find((p) => p.id === state.me),
      others = state.players.filter((p) => p.id !== state.me)
    const active = state.players.filter((p) => !p.spectator),
      rest = active.filter((p) => p.id !== state.me)
    const order = lobby
      ? me.spectator
        ? active
        : [rest[0], me, rest[1], rest[2]]
      : active
    order.forEach((p, i) => {
      if (!p) return
      const m = avatar(p)
      if (lobby) {
        m.g.position.set(slots[i][0], 0.18, slots[i][1])
      } else {
        const group = state.players.filter(
            (q) => !q.spectator && q.team === p.team,
          ),
          idx = group.findIndex((q) => q.id === p.id)
        const z = p.team === (state.spectator ? 0 : state.team) ? 1.65 : -1.65
        m.g.position.set(group.length === 1 ? 0 : idx ? 1.15 : -1.15, -0.25, z)
        m.g.rotation.y = z > 0 ? Math.PI : 0
      }
      if (lobby && p.id !== state.me && !previousLobbyIds.has(p.id))
        m.arriveAt = performance.now()
      models.push(m)
    })
    previousLobbyIds = nextIds
    for (const p of state.players.filter((p) => p.spectator)) {
      const m = avatar(p)
      m.g.traverse((o) => {
        if (o.isMesh) {
          o.material.color.set(0x55dfff)
          o.material.emissive.set(0x167b99)
          o.material.transparent = true
          o.material.opacity = 0.48
          o.material.depthWrite = false
        }
      })
      m.g.position.set(5, 0, 0)
      models.push(m)
    }
    emit('positions')
    lobbyGroup.visible = lobby
    matchGroup.visible = !lobby
  }
  for (const m of models) {
    m.p = state.players.find((p) => p.id === m.p.id)
    m.tag.textContent =
      (m.p.spectator ? '観戦 · ' : '') +
      m.p.name +
      (lobby && m.p.ready ? ' ✓' : '')
  }
  if (lobby && state.phase !== 'drop') {
    camera.position.set(0, 2.8, innerWidth / innerHeight < 1 ? 13 : 8)
    camera.lookAt(0, 1.2, 0)
  }
}
const movieErrors = new Set()
function frame(t) {
  requestAnimationFrame(frame)
  for (const m of departing) {
    let age = (t - m.departAt) / 450
    m.g.position.y = 0.18 + Math.max(0, age) ** 2 * 12
    if (age >= 1) {
      avatars.remove(m.g)
      m.g.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
    }
  }
  departing = departing.filter((m) => t - m.departAt < 450)
  const lobby = ['lobby', 'waiting', 'drop'].includes(state?.phase)
  for (const m of models) {
    if (m.p.spectator) continue
    const win = state?.phase === 'end' && m.p.team === state.winner,
      lose = state?.phase === 'end' && !win
    const sit = !lobby && !win
    m.g.position.y = lobby
      ? 0.18
      : win
        ? Math.abs(Math.sin(t * 0.008)) * 0.5
        : -0.25
    m.head.rotation.x = lose ? 0.45 : Math.sin(t * 0.001) * 0.03
    m.head.rotation.y = lose ? Math.sin(t * 0.006) * 0.3 : 0
    m.arms.forEach((a, i) => {
      a.rotation.z = win ? (i ? 1 : -1) * 2.7 : 0
      a.rotation.x = sit ? -1.1 : Math.sin(t * 0.002 + i) * 0.04
    })
    m.legs.forEach((l) => (l.rotation.x = sit ? -1.4 : 0))
    if (lobby && m.arriveAt) {
      let q = Math.max(0, (t - m.arriveAt) / 420)
      if (q < 1) m.g.position.y = 0.18 + 10 * (1 - q * q)
      else {
        if (!m.landed) {
          m.landed = true
          shakeUntil = t + 220
        }
        let bend = Math.max(0, 1 - (q - 1) * 3)
        m.legs.forEach((l) => (l.rotation.x = -bend * 0.65))
        m.g.position.y = 0.18 - bend * 0.16
        if (q > 1.4) m.arriveAt = 0
      }
    }
    if (state?.phase === 'rpsWind')
      m.arms[1].rotation.x = -1.2 + Math.sin((t * Math.PI) / 500) * 0.65
    if (state?.phase === 'rps' || state?.phase === 'rpsShow')
      m.arms[1].rotation.x = -1.4
    const v = new T.Vector3(0, 2.45, 0)
    m.g.localToWorld(v)
    v.project(camera)
    m.tag.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'
    m.tag.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px'
  }
  for (const [name, fn] of [
    ['props', animateProps],
    ['spectator', spectatorFrame],
    ['cinematic', cinematic],
    ['gesture', gestureFrame],
    ['held', heldFrame],
  ]) {
    try {
      fn(t)
    } catch (e) {
      if (!movieErrors.has(name)) {
        movieErrors.add(name)
        console.error(name, e)
      }
    }
  }
  for (const m of models) {
    m.g.updateMatrixWorld(true)
    const v = m.g.localToWorld(new T.Vector3(0, 2.45, 0)).project(camera)
    m.tag.style.display = m.g.visible && v.z >= -1 && v.z <= 1 ? '' : 'none'
    m.tag.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'
    m.tag.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px'
  }
  const shake =
    lobby && t < shakeUntil
      ? ((Math.sin(t * 0.12) * (shakeUntil - t)) / 220) * 0.12
      : 0
  camera.position.x += shake
  renderer.render(scene, camera)
  camera.position.x -= shake
}
requestAnimationFrame(frame)
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  layout()
})
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js').catch(() => {})
function animateRoll(r) {
  clearInterval(rollTimer)
  let n = 0
  rollTimer = setInterval(() => {
    if (state?.phase !== 'roll' || state.roll !== r.roll) {
      clearInterval(rollTimer)
      return
    }
    n++
    $('topic').textContent =
      (n < 20 ? r.rules.topics[n % r.rules.topics.length] : r.genre) +
      (r.rules.letters
        ? '　｜　「' +
          (n < 20
            ? '…'
            : n < 40
              ? r.rules.kana[n % r.rules.kana.length]
              : r.letter) +
          '」から始まる'
        : '')
    if (n >= 40 || (!r.rules.letters && n >= 20)) clearInterval(rollTimer)
  }, 85)
}
let audioContext, analyser
setInterval(() => {
  if (!stream) {
    $('volume').value = 0
    emit('voiceLevel', 0)
    return
  }
  if (!audioContext || audioContext.sourceStream !== stream) {
    audioContext?.close()
    audioContext = new (window.AudioContext || window.webkitAudioContext)()
    audioContext.sourceStream = stream
    analyser = audioContext.createAnalyser()
    audioContext.createMediaStreamSource(stream).connect(analyser)
  }
  const a = new Uint8Array(analyser.fftSize)
  analyser.getByteTimeDomainData(a)
  $('volume').value = Math.min(
    1,
    Math.sqrt(a.reduce((s, x) => s + ((x - 128) / 128) ** 2, 0) / a.length) * 5,
  )
  const v = $('volume').value
  emit('voiceLevel', v < 0.035 ? 0 : v < 0.18 ? 1 : v < 0.45 ? 2 : 3)
}, 80)
const props = [],
  memoCache = ['', '']
let opened = null,
  stroke = null
for (let team = 0; team < 2; team++) {
  for (const kind of ['paper', 'tablet']) {
    const g = new T.Group()
    matchGroup.add(g)
    const cv = document.createElement('canvas')
    cv.width = 512
    cv.height = 384
    const tex = new T.CanvasTexture(cv)
    const screen = new T.Mesh(
      new T.PlaneGeometry(
        kind === 'paper' ? 0.95 : 0.82,
        kind === 'paper' ? 0.65 : 0.58,
      ),
      new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
    )
    screen.rotation.x = -Math.PI / 2
    g.add(screen)
    g.position.y = 1.23
    const pencil = new T.Group()
    if (kind === 'paper') {
      g.add(pencil)
      mesh(
        new T.CylinderGeometry(0.025, 0.025, 0.32, 8),
        0xe7b82a,
        0,
        0.16,
        0,
        pencil,
      )
      mesh(
        new T.ConeGeometry(0.025, 0.07, 8),
        0x373737,
        0,
        -0.035,
        0,
        pencil,
      ).rotation.x = Math.PI
      mesh(
        new T.CylinderGeometry(0.026, 0.026, 0.06, 8),
        0xe88f9e,
        0,
        0.35,
        0,
        pencil,
      )
      pencil.visible = false
    }
    props.push({ team, kind, g, cv, tex, screen, pencil })
  }
}
function refreshPaper() {
  if (!state) return
  for (let i = 0; i < 2; i++)
    if (state.memos?.[i] != null) memoCache[i] = state.memos[i]
  for (const p of props) {
    const near = p.team === (state.spectator ? 0 : state.team)
    const ctx = p.cv.getContext('2d')
    ctx.fillStyle = p.kind === 'paper' ? '#fffdf1' : '#182c45'
    ctx.fillRect(0, 0, 512, 384)
    ctx.fillStyle = p.kind === 'paper' ? '#333' : '#fff'
    ctx.font = '24px sans-serif'
    ctx.fillText(
      p.kind === 'paper' ? 'TEAM MEMO · Escで置く' : '質問履歴',
      20,
      32,
    )
    ctx.font = '20px sans-serif'
    const visible = state.spectator || state.team === p.team
    const txt =
      p.kind === 'paper'
        ? visible
          ? memoCache[p.team]
          : '非公開'
        : state.history
            .slice(-8)
            .map((h) => h.name + '：' + h.text)
            .join('\n')
    let y = 66
    for (const l of txt.split('\n')) {
      const chars = Array.from(l)
      for (let i = 0; i < Math.max(1, chars.length); i += 22) {
        ctx.fillText(chars.slice(i, i + 22).join(''), 20, y)
        y += 26
        if (y > 380) break
      }
      if (y > 380) break
    }
    p.tex.needsUpdate = true
  }
  if (opened?.kind === 'tablet')
    $('tabletText').textContent = state.history
      .map((h) => h.name + '：' + h.text)
      .join('\n')
}
const ray = new T.Raycaster()
const memoInput = document.createElement('textarea')
memoInput.style.cssText =
  'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;font-size:16px'
document.body.append(memoInput)
function releaseProp() {
  if (!opened) return
  opened = null
  memoInput.blur()
  emit('gesture', 'release')
}
function writeMemo() {
  if (opened?.kind !== 'paper' || state.spectator) return
  memoCache[opened.team] = memoInput.value
  if (state.memos) state.memos[opened.team] = memoInput.value
  emit('memo', memoInput.value)
  refreshPaper()
}
memoInput.oninput = (e) => {
  if (!e.isComposing) writeMemo()
}
memoInput.oncompositionend = writeMemo
memoInput.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.stopPropagation()
    releaseProp()
  }
})
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!state || !matchGroup.visible || dragDistance > 8) return
  ray.setFromCamera(
    new T.Vector2(
      (e.clientX / innerWidth) * 2 - 1,
      (-e.clientY / innerHeight) * 2 + 1,
    ),
    camera,
  )
  const hit = ray.intersectObjects(
    props.filter((p) => p.g.visible).map((p) => p.screen),
  )[0]
  if (!hit) return
  const p = props.find((p) => p.screen === hit.object)
  if (!state.spectator && p.team !== state.team) return
  if (opened === p) {
    if (p.kind === 'tablet' && hit.uv?.y < 0.22) {
      if (!state.hintUsed && confirm('ヒントを使いますか？')) emit('hint')
      return
    }
    releaseProp()
    return
  }
  opened = p
  emit('gesture', p.kind)
  if (p.kind === 'paper' && !state.spectator) {
    memoInput.value = memoCache[p.team]
    memoInput.focus({ preventScroll: true })
  }
})
$('paperClose').onclick = releaseProp
s.on('memo', (d) => {
  const old = memoCache[d.team]
  memoCache[d.team] = d.text
  if (state.memos) state.memos[d.team] = d.text
  let index = 0
  while (
    index < old.length &&
    index < d.text.length &&
    old[index] === d.text[index]
  )
    index++
  stroke = {
    team: d.team,
    author: d.author,
    index,
    erase: d.text.length < old.length,
    until: performance.now() + 450,
  }
  if (opened?.team === d.team && d.author !== state.me) memoInput.value = d.text
  refreshPaper()
})
function animateProps(t) {
  for (const p of props) {
    if (p.kind !== 'paper') continue
    p.pencil.visible = !!stroke && stroke.team === p.team && t < stroke.until
    if (p.pencil.visible) {
      p.pencil.position.set(
        -0.4 + (stroke.index % 22) * 0.036 + Math.sin(t * 0.05) * 0.012,
        0.035,
        -0.2 + Math.floor(stroke.index / 22) * 0.045,
      )
      p.pencil.rotation.z = stroke.erase ? Math.PI - 0.35 : 0.35
      const m = models.find((m) => m.p.id === stroke.author)
      if (m) m.arms[1].rotation.x = -1.4 + Math.sin(t * 0.05) * 0.08
    }
  }
}

const locations = new Map(),
  levels = new Map(),
  punches = new Map(),
  falls = new Map(),
  keys = new Set()
let yaw = 0,
  pitch = 0.25,
  lastFrame = 0,
  lastWalk = 0,
  look = null,
  localPunch = 0
const arena = new T.Group()
scene.add(arena)
arena.visible = false
for (const x of [-7, 7]) {
  const floor = mesh(
    new T.BoxGeometry(2, 0.025, 14),
    0x20b875,
    x,
    0.015,
    0,
    arena,
  )
  floor.material.emissive.set(0x126a43)
  const cv = document.createElement('canvas')
  cv.width = 512
  cv.height = 128
  const ctx = cv.getContext('2d')
  ctx.fillStyle = '#aaffce'
  ctx.font = 'bold 52px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('無敵ゾーン', 256, 80)
  const label = new T.Mesh(
    new T.PlaneGeometry(2, 0.5),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(cv),
      transparent: true,
    }),
  )
  label.rotation.x = -Math.PI / 2
  label.position.set(x, 0.04, 0)
  arena.add(label)
}
for (const [x, z, w, d] of [
  [-8, 0, 0.035, 14],
  [8, 0, 0.035, 14],
  [0, -7, 16, 0.035],
  [0, 7, 16, 0.035],
  [-3.5, 0, 0.035, 7],
  [3.5, 0, 0.035, 7],
  [0, -3.5, 7, 0.035],
  [0, 3.5, 7, 0.035],
]) {
  const wall = mesh(new T.BoxGeometry(w, 2.5, d), 0x8beaff, x, 1.25, z, arena)
  wall.material.transparent = true
  wall.material.opacity = 0.07
  wall.material.depthWrite = false
}
s.on('position', (d) => locations.set(d.id, d))
s.on('voiceLevel', (d) => levels.set(d.id, { n: d.n, t: performance.now() }))
s.on('punch', (d) => punches.set(d.id, performance.now()))
s.on('hit', (d) => {
  const m = models.find((m) => m.p.id === d.id)
  falls.set(d.id, {
    t: performance.now(),
    from: m ? m.g.position.clone() : new T.Vector3(d.x, 0, d.z),
    ...d,
  })
  locations.set(d.id, d)
})
const walking = () =>
  state?.spectator &&
  !['lobby', 'waiting', 'drop', 'board', 'roll', 'arrival'].includes(
    state.phase,
  )
const typing = () =>
  document.querySelector('dialog[open]') ||
  /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)
addEventListener('keydown', (e) => {
  if (
    !typing() &&
    walking() &&
    [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ].includes(e.code)
  ) {
    keys.add(e.code)
    e.preventDefault()
  }
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => keys.clear())
function punch() {
  if (!walking() || performance.now() - localPunch < 1500) return
  localPunch = performance.now()
  emit('punch')
}
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!walking()) return
  if (e.pointerType === 'mouse' && e.button === 0) {
    punch()
    if (!document.pointerLockElement) renderer.domElement.requestPointerLock?.()
  } else look = { x: e.clientX, y: e.clientY }
})
addEventListener('pointermove', (e) => {
  if (!walking()) return
  if (document.pointerLockElement === renderer.domElement) {
    yaw -= e.movementX * 0.003
    pitch = T.MathUtils.clamp(pitch + e.movementY * 0.003, -0.25, 0.9)
  } else if (look) {
    yaw -= (e.clientX - look.x) * 0.005
    pitch = T.MathUtils.clamp(pitch + (e.clientY - look.y) * 0.005, -0.25, 0.9)
    look = { x: e.clientX, y: e.clientY }
  }
})
addEventListener('pointerup', () => (look = null))
for (const b of document.querySelectorAll('[data-walk]')) {
  const k = b.dataset.walk
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    keys.add(k)
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    b.addEventListener(event, () => keys.delete(k))
}
$('punchButton').onclick = punch
function spectatorFrame(t) {
  const dt = Math.min(0.05, (t - lastFrame) / 1000 || 0.016)
  lastFrame = t
  const active = walking()
  arena.visible =
    !!state &&
    !['lobby', 'waiting', 'drop', 'board', 'roll', 'arrival'].includes(
      state.phase,
    )
  $('spectatorHUD').hidden = !active
  $('walkButtons').hidden = !active
  const me = models.find((m) => m.p.id === state?.me)
  if (active && me) {
    if (t - lastWalk > 50) {
      lastWalk = t
      const f =
          Number(keys.has('KeyW') || keys.has('ArrowUp')) -
          Number(keys.has('KeyS') || keys.has('ArrowDown')),
        side =
          Number(keys.has('KeyD') || keys.has('ArrowRight')) -
          Number(keys.has('KeyA') || keys.has('ArrowLeft'))
      emit('walk', {
        x: Math.sin(yaw) * f - Math.cos(yaw) * side,
        z: Math.cos(yaw) * f + Math.sin(yaw) * side,
        yaw,
      })
    }
    const p = me.g.position
    const desired = new T.Vector3(
      p.x - Math.sin(yaw) * 4,
      p.y + 2.5 + pitch * 3,
      p.z - Math.cos(yaw) * 4,
    )
    camera.position.lerp(desired, 0.18)
    camera.lookAt(p.x + Math.sin(yaw) * 2, p.y + 1.25, p.z + Math.cos(yaw) * 2)
    $('safeStatus').textContent =
      Math.abs(p.x) >= 6 ? '🛡 無敵ゾーン' : '観戦中 · WASD / 左クリック'
  } else if (!seated() && document.pointerLockElement === renderer.domElement)
    document.exitPointerLock()
  for (const m of models) {
    const id = m.p.id
    if (m.p.spectator) {
      const p = locations.get(id) || { x: 5, z: 0, yaw: 0 }
      const f = falls.get(id),
        age = f ? (t - f.t) / 1000 : 3
      const target = new T.Vector3(p.x, 0, p.z)
      const moving = m.g.position.distanceTo(target) > 0.035
      m.g.rotation.set(0, p.yaw || 0, 0)
      if (f && age < 2) {
        const a = Math.min(1, age / 0.5)
        m.g.position.lerpVectors(f.from, target, a)
        m.g.position.y =
          Math.sin(a * Math.PI) * 0.65 + 0.28 * Math.min(1, age * 5)
        m.g.rotation.x =
          -Math.min(1, age * 5) * 1.5 * Math.min(1, (2 - age) * 4)
        m.arms.forEach((l, i) => {
          l.rotation.x = Math.sin(age * 9 + i) * 0.7
          l.rotation.z = i ? 0.8 : -0.8
        })
        m.legs.forEach((l, i) => (l.rotation.x = Math.sin(age * 8 + i) * 0.55))
      } else {
        falls.delete(id)
        m.g.position.lerp(target, 0.25)
        m.arms.forEach((a, i) => {
          a.rotation.z = 0
          a.rotation.x = moving ? Math.sin(t * 0.012 + i * Math.PI) * 0.55 : 0
        })
        m.legs.forEach(
          (l, i) =>
            (l.rotation.x = moving
              ? Math.sin(t * 0.012 + i * Math.PI + Math.PI) * 0.65
              : 0),
        )
        const age = t - (punches.get(id) ?? -10000)
        if (age < 450)
          m.arms[1].rotation.x = -Math.sin((age / 450) * Math.PI) * 1.9
      }
      m.g.updateMatrixWorld(true)
      const v = m.g.localToWorld(new T.Vector3(0, 2.5, 0)).project(camera)
      m.tag.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'
      m.tag.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px'
      m.tag.style.display = v.z > 1 || v.z < -1 ? 'none' : ''
    }
    const l = levels.get(id),
      n = l && t - l.t < 350 ? l.n : 0
    m.tag.textContent =
      (m.p.spectator ? '観戦 · ' : '') +
      m.p.name +
      (state?.phase === 'connecting' && m.p.ready ? ' ✓' : '') +
      (n ? ' 🔈' + '）'.repeat(n) : '')
  }
  for (const [id, o] of peers) {
    const other = models.find((m) => m.p.id === id)
    o.a.volume =
      ((state?.spectator && me && other
        ? Math.max(0, 1 - me.g.position.distanceTo(other.g.position) / 12)
        : 1) *
        Number(localStorage.voiceVolume ?? 100)) /
      100
  }
}

const jungle = new T.Group()
scene.add(jungle)
jungle.visible = false
const carts = new T.Group()
jungle.add(carts)
for (let i = 0; i < 4; i++) {
  const x = (i - 1.5) * 2
  mesh(new T.BoxGeometry(1.8, 0.12, 1.2), 0x625344, x, 0.34, 0, carts)
  for (const z of [-0.56, 0.56])
    mesh(new T.BoxGeometry(1.8, 0.65, 0.1), 0x625344, x, 0.65, z, carts)
  for (const dx of [-0.85, 0.85])
    mesh(new T.BoxGeometry(0.1, 0.65, 1.2), 0x625344, x + dx, 0.65, 0, carts)
  mesh(new T.BoxGeometry(0.48, 0.12, 1.0), 0x987452, x, 0.56, 0, carts)
  for (const z of [-0.65, 0.65])
    for (const dx of [-0.6, 0.6])
      mesh(
        new T.CylinderGeometry(0.25, 0.25, 0.15, 12),
        0x20252b,
        x + dx,
        0.25,
        z,
        carts,
      ).rotation.x = Math.PI / 2
}
for (let i = 0; i < 45; i++) {
  const x = i * 2 - 45,
    z = -3 - (i % 5) * 2
  mesh(new T.CylinderGeometry(0.18, 0.35, 5, 7), 0x65472d, x, 2.5, z, jungle)
  mesh(new T.SphereGeometry(1.8, 8, 6), 0x347c40, x, 5, z, jungle)
}
for (const z of [-0.6, 0.6])
  mesh(new T.BoxGeometry(90, 0.08, 0.09), 0x999999, 0, 0.1, z, jungle)
const board = []
for (let team = 0; team < 2; team++) {
  const near = () => team === (state?.spectator ? 0 : state?.team)
  for (let i = 0; i < 5; i++) {
    const m = mesh(
      new T.BoxGeometry(0.32, 0.13, 0.25),
      [0x36bd71, 0x48a6d2, 0xe65060, 0x777777, 0xa371df][i],
      0,
      1.27,
      0,
      matchGroup,
    )
    board.push({ m, team, i, near })
  }
}
const pressTimes = new Map(),
  pressValues = new Map()
s.on('press', (d) => {
  pressTimes.set(d.id, performance.now())
  pressValues.set(d.id, d.value)
})
let clickAudio
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (
    !state ||
    !matchGroup.visible ||
    state.spectator ||
    opened ||
    e.button !== 0
  )
    return
  ray.setFromCamera(
    new T.Vector2(
      (e.clientX / innerWidth) * 2 - 1,
      (-e.clientY / innerHeight) * 2 + 1,
    ),
    camera,
  )
  const hit = ray.intersectObjects(
    board.filter((b) => b.team === state.team).map((b) => b.m),
  )[0]
  if (!hit) return
  const b = board.find((b) => b.m === hit.object)
  b.down = true
  pressTimes.set(state.me, performance.now())
  pressValues.set(
    state.me,
    ['はい', '部分的にそう', 'いいえ', 'わからない', 'どちらでもない'][b.i],
  )
  try {
    clickAudio ??= new AudioContext()
    clickAudio.resume()
    const o = clickAudio.createOscillator(),
      n = clickAudio.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(650, clickAudio.currentTime)
    o.frequency.exponentialRampToValueAtTime(
      140,
      clickAudio.currentTime + 0.045,
    )
    n.gain.setValueAtTime(0.12, clickAudio.currentTime)
    n.gain.exponentialRampToValueAtTime(0.001, clickAudio.currentTime + 0.06)
    o.connect(n)
    n.connect(clickAudio.destination)
    o.start()
    o.stop(clickAudio.currentTime + 0.065)
  } catch {}
})
addEventListener('pointerup', () => board.forEach((b) => (b.down = false)))
addEventListener('pointercancel', () => board.forEach((b) => (b.down = false)))
function cinematic(t) {
  if (!state) return
  const ph = state.phase,
    roll = ph === 'roll',
    arr = ph === 'arrival',
    age = movieAge()
  if (ph !== previousMoviePhase) {
    if (arr) arrivalOrigin = lastCartTravel
    if (ph === 'board') lastCartTravel = 0
    previousMoviePhase = ph
  }
  jungle.visible = ph === 'board' || roll || (arr && age < 2)
  matchGroup.visible = ph !== 'lobby' && !jungle.visible
  arena.visible = arena.visible && !jungle.visible
  for (const b of board) {
    const sign = b.near() ? 1 : -1
    b.m.position.set(
      sign * (-1.5 + (b.i % 2) * 0.36),
      b.down ? 1.205 : 1.27,
      sign * (0.38 + Math.floor(b.i / 2) * 0.3),
    )
    const v = [
      'はい',
      '部分的にそう',
      'いいえ',
      'わからない',
      'どちらでもない',
    ][b.i]
    b.m.material.emissive.set(
      b.team === state.team && Object.values(state.ballot || {}).includes(v)
        ? 0x555555
        : 0,
    )
  }
  for (const m of models) {
    m.g.visible = true
    if (!m.p.spectator) m.g.rotation.x = 0
    if (t - (pressTimes.get(m.p.id) || -1000) < 500)
      m.arms[1].rotation.x = -1.7 + Math.sin(t * 0.02) * 0.3
  }
  if (['lobby', 'waiting', 'drop'].includes(ph)) {
    lobbyGroup.visible = true
    matchGroup.visible = false
    themeFrame(t, ph)
    return
  }
  lobbyGroup.visible = false
  themes.forEach((g) => (g.visible = false))
  if (jungle.visible) {
    const travel = ph === 'board' ? 0 : arr ? arrivalOrigin + age * 9 : age * 3
    const cx = arr ? arrivalOrigin : travel
    carts.position.x = travel
    ensureLandscape(cx)
    lastCartTravel = travel
    camera.position.set(cx, 3.4, 10)
    camera.lookAt(cx, 1, 0)
    let rider = 0
    for (let i = 0; i < models.length; i++) {
      const m = models[i]
      if (m.p.spectator) {
        m.g.visible = false
        continue
      }
      m.g.position.set(
        travel + (Math.min(rider++, 3) - 1.5) * 2,
        ph === 'board' ? -0.28 + Math.max(0, 2 - age - 0.65) ** 2 * 2 : -0.28,
        i > 3 ? -0.6 : 0,
      )
      m.g.rotation.y = Math.PI / 2
      const sit =
        ph === 'board' ? T.MathUtils.clamp((age - 1.35) / 0.65, 0, 1) : 1
      m.legs.forEach((l) => (l.rotation.x = -1.4 * sit))
      m.arms.forEach((a) => (a.rotation.x = -0.8 * sit))
    }
    return
  }
  for (const o of matchGroup.children)
    if (o.userData.chair !== undefined)
      o.visible =
        state.rules.mode === 2 ? o.userData.chair === 0 : o.userData.chair !== 0
  const me = models.find((m) => m.p.id === state.me)
  for (const m of models) {
    if (m.p.spectator) continue
    const group = state.players.filter(
        (p) => !p.spectator && p.team === m.p.team,
      ),
      idx = group.findIndex((p) => p.id === m.p.id),
      z = m.p.team === (state.spectator ? 0 : state.team) ? 1.65 : -1.65
    m.g.position.x = group.length === 1 ? 0 : idx ? 1.15 : -1.15
    m.g.position.z = z
    m.g.rotation.y = z > 0 ? Math.PI : 0
    if (arr) {
      const walk = Math.max(0, Math.min(1, (age - 2) / 2))
      m.g.position.z = z + Math.sign(z) * (1 - walk) * 3
      m.g.position.y = walk < 1 ? 0 : -0.25
      if (walk < 1) {
        m.legs.forEach(
          (l, i) => (l.rotation.x = Math.sin(t * 0.012 + i * Math.PI) * 0.6),
        )
        if (state.trip?.includes(m.p.id) && age > 2.5 && age < 3.5)
          m.g.rotation.x = Math.sin((age - 2.5) * Math.PI) * 1.4
      }
    }
  }
  if (arr) {
    if (age < 4) {
      camera.position.set(5 - age * 0.4, 5, 6)
      camera.lookAt(0, 1, 0)
    } else {
      const m = models.filter((m) => !m.p.spectator)[
        Math.min(state.active - 1, Math.floor(age - 4))
      ]
      if (m) {
        camera.position.lerp(
          new T.Vector3(
            m.g.position.x,
            1.8,
            m.g.position.z - Math.sign(m.g.position.z) * 1.5,
          ),
          0.1,
        )
        camera.lookAt(m.g.position.x, 1.5, m.g.position.z)
        $('introName').textContent = m.p.name
      }
    }
  } else if (me && !state.spectator) {
    $('introName').textContent = ''
    camera.position.set(me.g.position.x, 1.65, me.g.position.z)
    camera.lookAt(
      camera.position.x + Math.sin(viewYaw) * Math.cos(viewPitch),
      camera.position.y + Math.sin(viewPitch),
      camera.position.z - Math.cos(viewYaw) * Math.cos(viewPitch),
    )
    me.g.visible = false
    holdFrame(t)
  }
}

for (const b of $('teams').querySelectorAll('button'))
  b.onclick = () => emit('team', Number(b.dataset.team))
const forest = new T.Group()
jungle.add(forest)
for (let i = 0; i < 150; i++) {
  const x = (i % 30) * 2.4 - 36,
    z = -3 - Math.floor(i / 30) * 2.5
  const h = 3 + (i % 7) * 0.6
  mesh(new T.CylinderGeometry(0.12, 0.32, h, 6), 0x59432b, x, h / 2, z, forest)
  for (let k = 0; k < 3; k++)
    mesh(
      new T.SphereGeometry(1.1 + (i % 3) * 0.3, 7, 5),
      [0x235c32, 0x43873c, 0x1e713f][(i + k) % 3],
      x + Math.sin(k * 2) * 0.8,
      h + k * 0.3,
      z,
      forest,
    )
  if (i % 3 === 0)
    for (let k = 0; k < 5; k++) {
      const f = mesh(
        new T.ConeGeometry(0.28, 1.1, 4),
        0x53a34a,
        x + Math.sin(k * 1.3) * 0.4,
        0.5,
        z + Math.cos(k * 1.3) * 0.4,
        forest,
      )
      f.rotation.z = Math.sin(k * 1.3) * 0.8
    }
}
const themes = []
for (let k = 0; k < 5; k++) {
  const g = new T.Group()
  scene.add(g)
  g.visible = false
  themes.push(g)
  const colors = [0x283e65, 0x72694a, 0x382050, 0x172a47, 0x4c4034]
  mesh(new T.BoxGeometry(24, 9, 0.4), colors[k], 0, 4, -5, g)
  for (let i = 0; i < 12; i++) {
    const x = i * 2 - 11
    if (k === 1) {
      mesh(new T.BoxGeometry(0.8, 7, 0.8), 0x8c8664, x, 3, -4, g)
      mesh(new T.SphereGeometry(0.9, 7, 5), 0x396a36, x, 5, -3.7, g)
    } else if (k === 3) {
      mesh(new T.BoxGeometry(1.5, 2 + (i % 5), 1), 0x101c32, x, 1, -4, g)
      for (let j = 0; j < 5; j++)
        mesh(
          new T.BoxGeometry(0.12, 0.18, 0.03),
          0xf2d98c,
          x - 0.4 + j * 0.2,
          1 + (i % 3),
          -3.48,
          g,
        )
    } else {
      mesh(
        new T.BoxGeometry(0.22, 6, 0.25),
        k === 4 ? 0xe29a4b : k === 2 ? 0xb05bff : 0x56b5ee,
        x,
        3,
        -4.7,
        g,
      )
      mesh(new T.BoxGeometry(1.4, 0.3, 0.5), 0x273044, x, 1, -4, g)
    }
  }
}
function themeFrame(t, ph) {
  themes.forEach((g) => (g.visible = false))
  for (const m of models) {
    if (m.p.spectator) {
      const seed = Array.from(m.p.id).reduce((a, b) => a + b.charCodeAt(0), 0)
      const a = t * 0.00025 + seed
      m.g.position.set(Math.sin(a) * 3.4, 0, -2.6 + Math.cos(a * 1.3) * 0.65)
      m.g.rotation.y = a
      m.legs.forEach(
        (l, i) => (l.rotation.x = Math.sin(t * 0.009 + i * Math.PI) * 0.4),
      )
    } else if (ph === 'drop') {
      const age = Math.min(2, movieAge())
      m.g.position.y = 0.18 - Math.max(0, age - 0.15) ** 2 * 4.9
    }
  }
  for (const p of lobbyGroup.children) {
    const occupied = models.some(
      (m) =>
        !m.p.spectator &&
        Math.abs(m.g.position.x - p.userData.x) < 0.5 &&
        Math.abs(m.g.position.z - p.userData.z) < 0.1,
    )
    const a = ph === 'drop' && occupied ? Math.min(1, movieAge() / 0.15) : 0
    p.rotation.z = (-p.userData.side * a * Math.PI) / 2
    p.position.x = p.userData.x + p.userData.side * 0.4 * a
    p.position.y = 0.09 - 0.4 * a
  }
  camera.position.set(0, 2.8, innerWidth / innerHeight < 1 ? 13 : 8)
  camera.lookAt(0, 1.2, 0)
}

let viewYaw = 0,
  viewPitch = -0.18,
  dragDistance = 0,
  viewDrag = null,
  holdStart = 0,
  holdEnd = 0
const seated = () =>
  state &&
  !state.spectator &&
  ['choose', 'rpsWind', 'rps', 'rpsShow', 'play', 'judge', 'end'].includes(
    state.phase,
  )
renderer.domElement.addEventListener('pointerdown', (e) => {
  dragDistance = 0
  if (seated()) {
    viewDrag = { x: e.clientX, y: e.clientY }
    renderer.domElement.setPointerCapture?.(e.pointerId)
  }
})
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!viewDrag || !seated()) return
  const dx = e.clientX - viewDrag.x,
    dy = e.clientY - viewDrag.y
  dragDistance += Math.abs(dx) + Math.abs(dy)
  viewYaw = T.MathUtils.clamp(viewYaw + dx * 0.005, -2.4, 2.4)
  viewPitch = T.MathUtils.clamp(viewPitch - dy * 0.005, -1.1, 0.8)
  viewDrag = { x: e.clientX, y: e.clientY }
})
addEventListener('pointerup', () => (viewDrag = null))
function holdFrame(t) {
  for (const p of props) {
    const near = p.team === state.team,
      base = new T.Vector3(
        p.kind === 'paper' ? 0 : near ? 1.35 : -1.35,
        1.23,
        near ? 0.52 : -0.52,
      )
    let a =
      p === opened && p.kind === 'tablet'
        ? T.MathUtils.smoothstep((t - holdStart) / 700, 0, 1)
        : 0
    if (p === opened && holdEnd >= holdStart) {
      a =
        p.kind === 'paper'
          ? 0
          : 1 - T.MathUtils.smoothstep((t - holdEnd) / 600, 0, 1)
      if (a <= 0) opened = null
    }
    const dir = new T.Vector3()
    camera.getWorldDirection(dir)
    const target = camera.position.clone().addScaledVector(dir, 0.85)
    target.add(new T.Vector3(0, -0.13, 0).applyQuaternion(camera.quaternion))
    p.g.position.lerpVectors(base, target, a)
    const flat = new T.Quaternion().setFromEuler(
      new T.Euler(0, near ? 0 : Math.PI, 0),
    )
    const face = camera.quaternion
      .clone()
      .multiply(
        new T.Quaternion().setFromAxisAngle(
          new T.Vector3(1, 0, 0),
          Math.PI / 2,
        ),
      )
    p.g.quaternion.copy(flat).slerp(face, a)
    if (p === opened && p.kind === 'tablet') hintButton.hidden = false
  }
}
const speechBox = document.createElement('div')
speechBox.id = 'speechBox'
document.body.append(speechBox)
function speech(r) {
  const h = r.history?.at(-1)
  speechBox.hidden = !h || !['play', 'judge'].includes(r.phase)
  speechBox.replaceChildren()
  if (h) {
    const n = document.createElement('small')
    n.textContent =
      (h.team === 0 ? '青チーム' : h.team === 1 ? '赤チーム' : '') +
      ' ' +
      h.name +
      ' ' +
      (h.kind || '')
    const v = document.createElement('strong')
    v.textContent = h.text
    speechBox.append(n, v)
    speechBox.style.borderColor = h.team === 1 ? '#ed7777' : '#70aaff'
  }
}
const nature = new T.Group()
jungle.add(nature)
const terrain = new T.PlaneGeometry(120, 45, 100, 35)
terrain.rotateX(-Math.PI / 2)
const posi = terrain.attributes.position
for (let i = 0; i < posi.count; i++) {
  const x = posi.getX(i),
    z = posi.getZ(i)
  posi.setY(
    i,
    Math.abs(z) < 2
      ? -0.1
      : Math.sin(x * 0.31) * Math.sin(z * 0.45) * 0.7 - 0.3,
  )
}
terrain.computeVertexNormals()
mesh(terrain, 0x52663b, 0, -0.15, 0, nature)
for (let i = 0; i < 100; i++) {
  const x = i * 1.17 - 58,
    z = -3 - (i % 9) * 1.4
  const rock = mesh(
    new T.DodecahedronGeometry(0.5 + (i % 5) * 0.23, 1),
    i % 2 ? 0x687266 : 0x4b5548,
    x,
    0.2,
    z,
    nature,
  )
  rock.scale.set(1.3, 0.65, 1)
  rock.rotation.set(i * 0.7, i * 0.4, 0)
}
const river = mesh(new T.PlaneGeometry(120, 4), 0x398a91, 0, 0.04, -6, nature)
river.rotation.x = -Math.PI / 2
river.material.roughness = 0.22
for (let i = 0; i < 150; i++)
  mesh(
    new T.BoxGeometry(0.16, 0.08, 1.7),
    0x70553b,
    i * 0.8 - 60,
    0.03,
    0,
    nature,
  )
for (let i = 0; i < 80; i++) {
  const x = i * 1.5 - 60,
    z = 3 + (i % 6) * 1.2
  const f = mesh(new T.ConeGeometry(0.45, 1.3, 5), 0x397b38, x, 0.4, z, nature)
  f.rotation.z = Math.sin(i) * 0.3
}
const fps = document.createElement('div')
fps.id = 'fpsMeter'
document.body.append(fps)
let frames = 0,
  prev = performance.now()
function measure(t) {
  frames++
  if (t - prev > 1000) {
    fps.textContent = Math.round((frames * 1000) / (t - prev)) + ' FPS'
    frames = 0
    prev = t
  }
  requestAnimationFrame(measure)
}
requestAnimationFrame(measure)
const settingsBtn = document.createElement('button')
settingsBtn.textContent = '画質・音量'
$('left').append(settingsBtn)
settingsBtn.onclick = () => {
  const q = prompt('画質：低 / 中 / 高', localStorage.quality || '中')
  if (['低', '中', '高'].includes(q)) {
    localStorage.quality = q
    quality()
  }
  const v = prompt('ボイス音量 0〜100', localStorage.voiceVolume || '100')
  if (v !== null && Number.isFinite(Number(v)))
    localStorage.voiceVolume = String(Math.max(0, Math.min(100, Number(v))))
}
function quality() {
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      localStorage.quality === '低'
        ? 0.75
        : localStorage.quality === '高'
          ? 2
          : matchMedia('(pointer:coarse)').matches
            ? 1
            : 1.25,
    ),
  )
}
quality()

const hintButton = document.createElement('button')
hintButton.textContent = 'ヒント（1回）'
hintButton.style.cssText = 'display:none'
hintButton.hidden = true
document.body.append(hintButton)
hintButton.onclick = () => {
  if (state?.hintUsed) return
  if (confirm('ヒントを使いますか？')) emit('hint')
}
const gestures = new Map()
s.on('gesture', (d) => {
  gestures.set(d.id, { kind: d.kind, t: performance.now() })
  if (d.kind === 'hint' || d.kind === 'clap')
    effect(d.kind === 'hint' ? 660 : 180)
})
let fx
function effect(hz = 300) {
  try {
    fx ??= new AudioContext()
    fx.resume()
    const o = fx.createOscillator(),
      g = fx.createGain()
    o.frequency.value = hz
    g.gain.setValueAtTime(0.06, fx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, fx.currentTime + 0.16)
    o.connect(g)
    g.connect(fx.destination)
    o.start()
    o.stop(fx.currentTime + 0.18)
  } catch {}
}
document.addEventListener(
  'pointerdown',
  () => {
    for (const o of peers.values()) o.a.play().catch(() => {})
    effect(220)
  },
  { passive: true },
)
s.on('press', () => effect(420))
function gestureFrame(t) {
  hintButton.hidden = opened?.kind !== 'tablet' || state?.phase !== 'play'
  hintButton.textContent = state?.hintUsed
    ? '頭文字：' + (state.hint || '？')
    : 'ヒント（1回）'
  hintButton.disabled = !!state?.hintUsed
  for (const m of models) {
    const g = gestures.get(m.p.id)
    if (!g) continue
    const age = t - g.t
    if (g.kind === 'think' && age < 3500) {
      m.arms[1].rotation.x = -2.1
      m.arms[1].rotation.z = -0.35
      m.head.rotation.z = 0.12
    } else if (g.kind === 'clap' && age < 1800) {
      m.arms.forEach((a, i) => {
        a.rotation.x = -1.4
        a.rotation.z = (i ? 1 : -1) * (0.35 + 0.3 * Math.sin(age * 0.025))
      })
    } else if (['tablet', 'paper'].includes(g.kind)) {
      m.arms.forEach((a) => (a.rotation.x = -1.5))
    } else if (g.kind === 'hint' && age < 2200) {
      m.tag.textContent = m.p.name + ' 💡'
      m.arms[1].rotation.x = -2.5
    } else if (g.kind === 'release' || age > 3500) {
      m.head.rotation.z = 0
      gestures.delete(m.p.id)
    }
  }
}

const resultCard = document.createElement('div')
resultCard.id = 'resultCard'
resultCard.hidden = true
document.body.append(resultCard)
function updateExtras(r) {
  resultCard.hidden = !['reveal', 'end'].includes(r.phase)
  resultCard.replaceChildren()
  if (!resultCard.hidden) {
    line(
      resultCard,
      r.phase === 'reveal'
        ? '答え合わせ'
        : r.spectator
          ? (r.winner === 0 ? '青' : '赤') + 'チーム WIN'
          : r.team === r.winner
            ? 'VICTORY!'
            : 'DEFEAT',
    )
    if (r.phase === 'reveal') {
      for (const i of [0, 1]) {
        const d = document.createElement('div')
        d.className = 'answerTeam team' + i
        d.textContent =
          (i === 0 ? '青' : '赤') + 'チーム：' + (r.reveal?.[1 - i] || '未設定')
        resultCard.append(d)
      }
      line(resultCard, r.endReason === '降参' ? '降参による終了' : '正解！')
    }
  }
  $('secret').hidden = [
    'drop',
    'board',
    'roll',
    'arrival',
    'reveal',
    'end',
  ].includes(r.phase)
  $('history').hidden = $('secret').hidden
}

let lastCartTravel = 0,
  arrivalOrigin = 0,
  previousMoviePhase = ''
const landscapeTiles = new Map()
const landscapeTemplate = new T.Group()
for (const o of [...forest.children, ...nature.children]) {
  const clone = o.clone()
  landscapeTemplate.add(clone)
}
for (const o of [...jungle.children])
  if (o !== carts && o !== forest && o !== nature) jungle.remove(o)
forest.visible = false
nature.visible = false
for (const o of landscapeTemplate.children) {
  if (
    o.geometry?.type === 'PlaneGeometry' ||
    (o.geometry?.type === 'BoxGeometry' && o.geometry.parameters.width > 50)
  )
    o.visible = false
  if (Math.abs(o.position.x) >= 36) o.visible = false
}
function ensureLandscape(x) {
  const center = Math.floor((x + 36) / 72)
  for (let n = center - 1; n <= center + 1; n++) {
    if (landscapeTiles.has(n)) continue
    const g = landscapeTemplate.clone()
    g.position.x = n * 72
    mesh(new T.BoxGeometry(72, 0.12, 45), 0x52663b, 0, -0.16, 0, g)
    for (const z of [-0.6, 0.6])
      mesh(new T.BoxGeometry(72, 0.08, 0.09), 0x999999, 0, 0.1, z, g)
    mesh(new T.BoxGeometry(72, 0.03, 4), 0x398a91, 0, 0.01, -6, g)
    jungle.add(g)
    landscapeTiles.set(n, g)
  }
  for (const [n, g] of landscapeTiles)
    if (Math.abs(n - center) > 1) {
      jungle.remove(g)
      landscapeTiles.delete(n)
    }
}
const handsGroup = new T.Group()
scene.add(handsGroup)
const handMeshes = []
for (let i = 0; i < 2; i++) {
  const arm = mesh(
      new T.CapsuleGeometry(0.075, 0.34),
      0x4277a8,
      0,
      0,
      0,
      handsGroup,
    ),
    hand = mesh(
      new T.SphereGeometry(0.095, 12, 10),
      0xe5b48e,
      0,
      0,
      0,
      handsGroup,
    )
  handMeshes.push({ arm, hand })
}
const remoteProps = new Map()
function aimArm(m, i, target) {
  m.g.updateMatrixWorld(true)
  const a = m.arms[i],
    local = m.g.worldToLocal(target.clone()).sub(a.position)
  if (local.lengthSq() > 0.0001)
    a.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), local.normalize())
}
function heldFrame(t) {
  const active =
    state &&
    [
      'choose',
      'rpsWind',
      'rps',
      'rpsShow',
      'play',
      'judge',
      'reveal',
      'end',
    ].includes(state.phase)
  handsGroup.visible = false
  if (!active) {
    if (opened) releaseProp()
    for (const g of remoteProps.values()) g.visible = false
    return
  }
  for (const [id, g] of remoteProps)
    if (!models.some((m) => m.p.id === id)) {
      scene.remove(g)
      g.children[0].geometry.dispose()
      g.children[0].material.dispose()
      remoteProps.delete(id)
    }
  for (const p of props) {
    p.g.visible = true
    const near = p.team === (state.spectator ? 0 : state.team)
    const home = new T.Vector3(
      p.kind === 'paper' ? 0 : near ? 1.35 : -1.35,
      1.23,
      near ? 0.52 : -0.52,
    )
    const homeQ = new T.Quaternion().setFromAxisAngle(
      new T.Vector3(0, 1, 0),
      near ? 0 : Math.PI,
    )
    let target = home,
      q = homeQ
    if (p === opened) {
      target = new T.Vector3(0, -0.22, -0.85)
        .applyQuaternion(camera.quaternion)
        .add(camera.position)
      q = camera.quaternion
        .clone()
        .multiply(
          new T.Quaternion().setFromAxisAngle(
            new T.Vector3(1, 0, 0),
            Math.PI / 2,
          ),
        )
    } else if (p.kind === 'paper') {
      const h = models.find(
        (m) =>
          m.p.id !== state.me && m.p.team === p.team && m.p.held === 'paper',
      )
      if (h) {
        target = h.g.localToWorld(new T.Vector3(0, 1.42, 0.48))
        q = h.g.quaternion
          .clone()
          .multiply(
            new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 0.65),
          )
      }
    }
    p.g.position.lerp(target, 0.22)
    p.g.quaternion.slerp(q, 0.22)
    const holder = models.find(
      (m) =>
        !m.p.spectator &&
        m.p.team === p.team &&
        m.p.held === p.kind &&
        m.p.id !== state.me,
    )
    if (holder && p !== opened && p.kind === 'tablet') p.g.visible = false
    if (p.kind === 'tablet' && p === opened) {
      const ctx = p.cv.getContext('2d')
      ctx.fillStyle = '#99752b'
      ctx.fillRect(15, 304, 482, 65)
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 25px sans-serif'
      ctx.fillText(
        state.hintUsed
          ? '頭文字：' + (state.hint || '？')
          : 'ヒントを使う（残り1回）',
        30,
        345,
      )
      p.tex.needsUpdate = true
    }
  }
  for (const m of models) {
    if (m.p.spectator) continue
    let g = remoteProps.get(m.p.id)
    if (!g) {
      g = new T.Group()
      scene.add(g)
      mesh(new T.BoxGeometry(0.65, 0.43, 0.035), 0x26374c, 0, 0, 0, g)
      remoteProps.set(m.p.id, g)
    }
    const kind = m.p.held
    g.visible = kind === 'tablet' && m.p.id !== state.me
    const sign = Math.sign(m.g.position.z) || 1
    if (g.visible) {
      g.position.set(m.g.position.x, 1.43, m.g.position.z - sign * 0.42)
      g.rotation.set(-0.28, sign > 0 ? Math.PI : 0, 0)
      g.children[0].material.color.set(kind === 'paper' ? 0xf5f1df : 0x26374c)
      for (let i = 0; i < 2; i++)
        aimArm(
          m,
          i,
          g.position.clone().add(new T.Vector3((i ? 1 : -1) * 0.28, -0.12, 0)),
        )
      m.head.rotation.x = 0.18
    }
    if (kind === 'paper' && m.p.id !== state.me) {
      const p = props.find((p) => p.team === m.p.team && p.kind === 'paper')
      if (p) {
        p.g.updateMatrixWorld(true)
        const point = p.g.localToWorld(new T.Vector3(0.15, 0.06, 0))
        aimArm(m, 1, point)
        aimArm(m, 0, p.g.localToWorld(new T.Vector3(-0.3, 0.03, 0)))
        m.head.rotation.x = 0.22
      }
    }
    const age = t - (pressTimes.get(m.p.id) || -10000)
    if (age < 600) {
      const idx = [
        'はい',
        '部分的にそう',
        'いいえ',
        'わからない',
        'どちらでもない',
      ].indexOf(pressValues.get(m.p.id))
      const b = board.find((b) => b.team === m.p.team && b.i === idx)
      if (b) {
        aimArm(m, 1, b.m.position.clone())
        if (!b.down) b.m.position.y -= Math.sin((age / 600) * Math.PI) * 0.055
      }
    }
  }
  const me = models.find((m) => m.p.id === state.me)
  if (!me || state.spectator) return
  const pressing = t - (pressTimes.get(state.me) || -10000) < 600
  if (!opened && !pressing) return
  handsGroup.visible = true
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1
    const h = handMeshes[i]
    h.arm.material.color.setHSL(me.p.color / 360, 0.62, 0.48)
    const start = new T.Vector3(side * 0.28, -0.43, -0.12)
      .applyQuaternion(camera.quaternion)
      .add(camera.position)
    let end = opened
      ? new T.Vector3(side * 0.32, -0.12, 0)
          .applyQuaternion(opened.g.quaternion)
          .add(opened.g.position)
      : new T.Vector3(0.25, -0.28, -0.65)
          .applyQuaternion(camera.quaternion)
          .add(camera.position)
    if (pressing && !opened) {
      const b = board.find(
        (b) =>
          b.team === state.team &&
          b.i ===
            [
              'はい',
              '部分的にそう',
              'いいえ',
              'わからない',
              'どちらでもない',
            ].indexOf(pressValues.get(state.me)),
      )
      if (b) end = b.m.position.clone().add(new T.Vector3(0, 0.08, 0))
    }
    h.hand.position.copy(end)
    h.arm.position.copy(start).lerp(end, 0.5)
    h.arm.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.clone().sub(start).normalize(),
    )
    h.arm.scale.y = Math.max(0.2, start.distanceTo(end) / 0.49)
    h.arm.visible = h.hand.visible = !!opened || i === 1
  }
}
