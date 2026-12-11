import crypto from 'node:crypto'

// Gameplay adapted from the supplied Who I AM project. Last Shift owns party membership.
export function attachWho(io) {
  const topics = [
    '有名人',
    'ネットの有名人',
    'YouTuber',
    '配信者',
    '芸能人',
    'お笑い芸人',
    'スポーツ選手',
    '歴史上の人物',
    'アニメキャラクター',
    '漫画キャラクター',
    'ゲームキャラクター',
    '映画キャラクター',
    '映画',
    'アニメ作品',
    'ゲーム作品',
    '食べ物',
    '飲み物',
    'お菓子',
    '動物',
    '昆虫',
    '国',
    '乗り物',
    '職業',
    '日用品',
    'ブランド',
  ]
  const users = new Map(),
    parties = new Map()
  const pick = (items) => items[Math.floor(Math.random() * items.length)]
  const clean = (value, max = 100) =>
    Array.from(String(value ?? '').trim())
      .slice(0, max)
      .join('')
  const send = (id, event, payload) =>
    users.get(id)?.socket?.emit(event, payload)
  const member = (id) => {
    const u = users.get(id)
    return {
      id,
      name: u.name,
      color: u.color,
      ready: u.ready,
      team: u.team,
      spectator: false,
      skin: u.skin,
      held: u.held || null,
    }
  }
  function finish(p) {
    if (!parties.delete(p.id)) return
    clearTimeout(p.timer)
    for (const id of p.ids) {
      send(id, 'whoEnd')
      users.delete(id)
    }
    p.onFinish()
  }
  function register(members, leader, onFinish) {
    if (
      ![2, 4].includes(members.length) ||
      members.some((m) => users.has(m.id))
    )
      return null
    const id = crypto.randomUUID()
    const p = {
      id,
      leader,
      ids: members.map((m) => m.id),
      phase: 'connecting',
      theme: Math.floor(Math.random() * 5),
      rules: {
        letters: false,
        topics: [...topics],
        mode: members.length,
        kana: [],
      },
      history: [],
      seats: new Map(),
      onFinish,
    }
    parties.set(id, p)
    members.forEach((m, index) => {
      const access = crypto.randomBytes(24).toString('hex')
      users.set(m.id, {
        id: m.id,
        name: m.name,
        party: id,
        color: (m.suit * 43) % 360,
        team: index % 2,
        ready: true,
        spectator: false,
        socket: null,
      })
      p.seats.set(access, m.id)
    })
    p.timer = setTimeout(() => finish(p), 20000)
    return [...p.seats].map(([access, id]) => ({ match: p.id, access, id }))
  }
  const count = (p, t) => p.ids.filter((id) => users.get(id).team === t).length
  function sync(p) {
    for (const id of p.ids) {
      const u = users.get(id)
      if (!u.socket) continue
      send(id, 'state', {
        me: id,
        leader: p.leader,
        players: p.ids.map(member),
        phase: p.phase,
        theme: p.theme,
        capacity: p.rules.mode,
        rules: p.rules,
        topics,
        topic: p.topic,
        turn: p.turn,
        pending: p.pending,
        deadline: p.deadline,
        history: p.history,
        team: u.team,
        spectator: !!u.spectator,
        genre: p.genre,
        letter: p.letter,
        roll: p.roll,
        votes: p.votes?.length || 0,
        voted: p.votes?.includes(id),
        ok: p.ok?.length || 0,
        okMe: p.ok?.includes(id),
        draft: p.drafts?.[u.team],
        ballot: p.ballots?.[u.team],
        guessText: p.guessText,
        trip: p.trip,
        cinemaAt: p.cinemaAt,
        travelAt: p.travelAt,
        phaseAt: p.phaseAt,
        serverNow: Date.now(),
        active: p.ids.filter((i) => !users.get(i).spectator).length,
        memos: u.spectator
          ? p.memos
          : p.memos?.map((m, i) => (i === u.team ? m : null)),
        otherAnswer: p.answers?.[u.team] || '',
        readyAnswer: !!p.answers?.[u.team],
        hands: p.phase === 'rpsShow' ? p.hands : undefined,
        played: !!p.hands?.[u.team],
        winner: p.winner,
        endReason: p.endReason,
        stats: p.stats,
        hint: p.hints?.[u.team]
          ? Array.from(p.answers?.[1 - u.team] || '')[0]
          : null,
        hintUsed: !!p.hints?.[u.team],
        surrender: p.surrender?.[u.team]?.length || 0,
        reveal: ['reveal', 'end'].includes(p.phase) ? p.answers : undefined,
      })
    }
  }
  function notify(p, x) {
    p.ids.forEach((id) => send(id, 'notice', x))
  }
  function start(p) {
    p.endReason = '正解'
    for (const id of p.ids) {
      const u = users.get(id)
      u.held = null
    }
    p.phase = 'drop'
    const active = p.ids.filter((id) => !users.get(id).spectator)
    p.ids
      .filter((id) => users.get(id).spectator)
      .forEach((id) => (users.get(id).team = -1))
    p.memos = ['', '']
    p.hints = [false, false]
    p.surrender = [[], []]
    roll(p)
    p.answers = ['', '']
    p.drafts = [{}, {}]
    p.ballots = [{}, {}]
    p.guessText = null
    p.travelAt = null
    p.trip = active.filter(() => Math.random() < 0.05)
    p.cinemaAt = Date.now()
    p.hands = ['', '']
    p.history = []
    p.stats = [
      { questions: 0, replies: 0, guesses: 0 },
      { questions: 0, replies: 0, guesses: 0 },
    ]
    p.started = Date.now()
    p.pending = null
    clock(p, 2, () => {
      p.phase = 'board'
      clock(p, 2, () => {
        p.phase = 'roll'
        p.phaseAt = Date.now()
        p.deadline = null
        sync(p)
      })
    })
  }
  function roll(p) {
    p.genre = pick(p.rules.topics)
    p.letter = p.rules.letters ? pick(p.rules.kana) : ''
    p.topic = (p.letter ? '「' + p.letter + '」から始まる ' : '') + p.genre
    p.roll = (p.roll || 0) + 1
    p.votes = []
    p.ok = []
  }
  function clock(p, sec, fn) {
    p.phaseAt = Date.now()
    clearTimeout(p.timer)
    p.deadline = Date.now() + sec * 1000
    p.timer = setTimeout(fn, sec * 1000)
    sync(p)
  }
  function rps(p) {
    p.phase = 'rpsWind'
    p.hands = ['', '']
    clock(p, 2, () => {
      p.phase = 'rps'
      clock(p, 5, () => {
        p.hands = p.hands.map((h) => h || pick(['rock', 'paper', 'scissors']))
        revealHands(p)
      })
    })
  }
  function revealHands(p) {
    p.phase = 'rpsShow'
    clock(p, 1.5, () => {
      const [a, b] = p.hands
      if (a === b) return rps(p)
      turn(
        p,
        { rock: 'scissors', paper: 'rock', scissors: 'paper' }[a] === b ? 0 : 1,
      )
    })
  }
  function turn(p, t) {
    p.phase = 'play'
    p.turn = t
    p.pending = null
    p.guessText = null
    p.drafts = [{}, {}]
    p.ballots = [{}, {}]
    clearTimeout(p.timer)
    p.deadline = null
    sync(p)
  }
  function end(p, t) {
    p.phase = 'reveal'
    p.winner = t
    p.pending = null
    p.statsSeconds = Math.round((Date.now() - p.started) / 1000)
    clock(p, 5, () => {
      p.phase = 'end'
      clock(p, 5, () => finish(p))
    })
  }
  const broadcast = (p, event, data) =>
    p.ids.forEach((id) => send(id, event, data))
  io.on('connection', (s) => {
    let u
    const P = () => (u && u.socket === s ? parties.get(u.party) : null)
    s.on('whoJoin', (auth, reply) => {
      if (typeof reply !== 'function' || u) return
      const p = parties.get(auth?.match)
      const seat = p?.seats.get(auth?.access),
        player = users.get(seat)
      if (!player || player.socket) return reply('この試合には参加できません')
      u = player
      u.socket = s
      reply(null)
      if (p.phase === 'connecting' && p.ids.every((id) => users.get(id).socket))
        start(p)
      else sync(p)
    })
    s.on('whoLeave', () => {
      const p = P()
      if (p) finish(p)
    })
    s.on('disconnect', () => {
      const p = P()
      if (!p) return
      u.socket = null
      if (p.phase === 'connecting') return
      notify(p, u.name + ' が退出しました')
      p.phase = 'aborted'
      clock(p, 2, () => finish(p))
    })
    s.on('positions', () => {})
    function valid(p, k) {
      return (
        p &&
        !u.spectator &&
        (k === 'answer'
          ? p.phase === 'choose' && !p.answers[u.team]
          : p.phase === 'play' && p.turn === u.team && !p.pending)
      )
    }
    function vote(p, v) {
      const t = u.team,
        b = p.ballots[t]
      b[u.id] = v
      broadcast(p, 'press', { id: u.id, value: v })
      return Object.values(b).filter((x) => x === v).length === count(p, t)
    }
    s.on('look', (d) => {
      const p = P()
      if (!p || u.spectator || !Number.isFinite(d?.x) || !Number.isFinite(d?.y))
        return
      broadcast(p, 'look', {
        id: u.id,
        x: Math.max(-0.8, Math.min(0.8, d.x)),
        y: Math.max(-1.5, Math.min(1.5, d.y)),
      })
    })
    s.on('rollVote', () => {
      const p = P()
      if (p?.phase !== 'roll' || u.spectator) return
      p.votes = p.votes.includes(u.id)
        ? p.votes.filter((i) => i !== u.id)
        : [...p.votes, u.id]
      p.ok = p.ok.filter((i) => i !== u.id)
      if (
        p.votes.length === p.ids.filter((i) => !users.get(i).spectator).length
      )
        roll(p)
      sync(p)
    })
    s.on('rollOK', () => {
      const p = P()
      if (p?.phase !== 'roll' || u.spectator) return
      p.votes = p.votes.filter((i) => i !== u.id)
      if (!p.ok.includes(u.id)) p.ok.push(u.id)
      if (p.ok.length === p.ids.filter((i) => !users.get(i).spectator).length) {
        p.phase = 'arrival'
        p.travelAt = p.cinemaAt
        p.cinemaAt = Date.now()
        clock(p, 8, () => {
          p.phase = 'choose'
          p.deadline = null
          sync(p)
        })
      }
      sync(p)
    })
    s.on('memo', (x) => {
      const p = P()
      if (!p?.memos || p.phase === 'connecting' || u.spectator) return
      p.memos[u.team] = String(x ?? '').slice(0, 1200)
      for (const id of p.ids)
        if (users.get(id).spectator || users.get(id).team === u.team)
          send(id, 'memo', {
            team: u.team,
            text: p.memos[u.team],
            author: u.id,
          })
    })
    s.on('draft', (d) => {
      const p = P(),
        k = d?.kind
      if (!['answer', 'ask', 'guess'].includes(k) || !valid(p, k)) return
      const t = u.team,
        v = String(d.text ?? '').slice(0, k === 'ask' ? 20 : 100)
      if (p.drafts[t][k]?.text !== v) {
        p.drafts[t][k] = { text: v, ids: [] }
        sync(p)
      }
    })
    s.on('approve', (k) => {
      const p = P()
      if (!['answer', 'ask', 'guess'].includes(k) || !valid(p, k)) return
      const t = u.team,
        d = p.drafts[t][k]
      if (!d?.text.trim()) return
      d.ids = d.ids.includes(u.id)
        ? d.ids.filter((i) => i !== u.id)
        : [...d.ids, u.id]
      if (d.ids.length < count(p, t)) return sync(p)
      const v = clean(d.text, k === 'ask' ? 20 : 100)
      if (k === 'answer') {
        p.answers[t] = v
        if (p.answers.every(Boolean)) return rps(p)
      } else if (k === 'ask') {
        p.pending = v
        p.stats[t].questions++
        p.history.push({ name: u.name, team: t, kind: '質問', text: v })
        p.deadline = null
        return sync(p)
      } else {
        p.guessText = v
        p.stats[t].guesses++
        p.phase = 'judge'
        p.ballots = [{}, {}]
      }
      sync(p)
    })
    s.on('hand', (h) => {
      const p = P()
      if (
        p?.phase !== 'rps' ||
        u.spectator ||
        p.hands[u.team] ||
        !['rock', 'paper', 'scissors'].includes(h)
      )
        return
      p.hands[u.team] = h
      if (p.hands.every(Boolean)) return revealHands(p)
      sync(p)
    })
    s.on('reply', (v) => {
      const p = P()
      if (
        p?.phase !== 'play' ||
        u.spectator ||
        p.turn === u.team ||
        !p.pending ||
        ![
          'はい',
          '部分的にそう',
          'いいえ',
          'わからない',
          'どちらでもない',
        ].includes(v)
      )
        return
      if (!vote(p, v)) return sync(p)
      p.stats[u.team].replies++
      p.history.push({ name: u.name, team: u.team, kind: '回答', text: v })
      turn(p, u.team)
    })
    s.on('judge', (v) => {
      const p = P()
      if (
        p?.phase !== 'judge' ||
        u.spectator ||
        p.turn === u.team ||
        !['正解', '不正解'].includes(v)
      )
        return
      if (!vote(p, v)) return sync(p)
      p.history.push({ name: '推測', text: p.guessText + ' ' + v })
      if (v === '正解') end(p, p.turn)
      else turn(p, u.team)
    })
    s.on('hint', () => {
      const p = P()
      if (p?.phase !== 'play' || u.spectator || p.hints[u.team]) return
      p.hints[u.team] = true
      notify(p, u.name + ' がヒントを使いました')
      broadcast(p, 'gesture', { id: u.id, kind: 'hint' })
      sync(p)
    })
    s.on('surrender', () => {
      const p = P()
      if (!p || u.spectator || !['play', 'judge'].includes(p.phase)) return
      const a = p.surrender[u.team]
      if (!a.includes(u.id)) a.push(u.id)
      if (a.length === count(p, u.team)) {
        p.endReason = '降参'
        end(p, 1 - u.team)
      } else sync(p)
    })
    s.on('gesture', (kind) => {
      const p = P()
      if (
        !p ||
        !['think', 'clap', 'tablet', 'paper', 'release'].includes(kind) ||
        Date.now() - (u.gestureAt || 0) < 150
      )
        return
      if (kind === 'clap' && !u.spectator) return
      u.gestureAt = Date.now()
      if (['tablet', 'paper', 'release'].includes(kind)) {
        if (u.spectator) return
        u.held = kind === 'release' ? null : kind
        sync(p)
      }
      broadcast(p, 'gesture', { id: u.id, kind })
    })
    s.on('voiceLevel', (n) => {
      const p = P()
      if (!p || !Number.isFinite(n) || Date.now() - (u.voiceAt || 0) < 75)
        return
      u.voiceAt = Date.now()
      broadcast(p, 'voiceLevel', {
        id: u.id,
        n: Math.max(0, Math.min(3, Math.floor(n))),
      })
    })
    s.on('chat', (d) => {
      const p = P()
      if (!p) return
      const text = clean(d?.text, 300)
      if (!text) return
      const team = d?.scope === 'team' && p.phase !== 'connecting'
      for (const id of p.ids)
        if (
          !!users.get(id).spectator === !!u.spectator &&
          (!team || u.spectator || users.get(id).team === u.team)
        )
          send(id, 'chat', {
            name: u.name,
            text,
            scope: team ? 'team' : 'party',
          })
    })
    s.on('signal', (d) => {
      const p = P(),
        v = users.get(d?.to)
      if (
        !p ||
        !v ||
        v.id === u.id ||
        v.party !== u.party ||
        !!v.spectator !== !!u.spectator ||
        (!u.spectator && p.phase !== 'connecting' && v.team !== u.team)
      )
        return
      send(v.id, 'signal', { from: u.id, data: d.data })
    })
  })
  return { register }
}
