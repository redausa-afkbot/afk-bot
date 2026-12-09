const mineflayer = require('mineflayer')

const HOST = process.env.MC_HOST || 'mcnb.play.hosting'
const PORT = parseInt(process.env.MC_PORT || '25565', 10)
const USERNAME = process.env.MC_USERNAME || 'AFK_Bot'
const PASSWORD = process.env.MC_PASSWORD || ''

let current = null
let reconnectTimer = null

function scheduleReconnect (why) {
  if (reconnectTimer) return
  console.log('Disconnected:', why, '- reconnecting in 15s')
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    start()
  }, 15000)
}

// Never let a stray error (e.g. a chat packet the parser can't read) kill the process.
process.on('uncaughtException', (e) => {
  console.log('Uncaught exception:', e && e.message)
  try { if (current) current.end('uncaught exception') } catch (_) {}
  scheduleReconnect('uncaught exception')
})
process.on('unhandledRejection', (e) => {
  console.log('Unhandled rejection:', e && e.message ? e.message : e)
})

function start () {
  let bot
  try {
    bot = mineflayer.createBot({
      host: HOST,
      port: PORT,
      username: USERNAME,
      auth: 'offline',
      hideErrors: true
    })
  } catch (e) {
    console.log('createBot failed:', e && e.message)
    scheduleReconnect('createBot failed')
    return
  }
  current = bot

  // Servers on 1.21.2+ kick a client whose second position packet arrives
  // without a serverbound client_tick_end in between
  // (multiplayer.disconnect.invalid_player_movement). Real clients send
  // tick_end every physics tick; released mineflayer versions do not, so
  // append one after every position-bearing packet. No-op on older protocols.
  const origWrite = bot._client.write.bind(bot._client)
  bot._client.write = (name, packet) => {
    const result = origWrite(name, packet)
    if (name === 'position' || name === 'position_look' || name === 'look' || name === 'flying') {
      try { origWrite('tick_end', {}) } catch (_) {}
    }
    return result
  }

  let timer = null
  let ended = false
  const finish = (why) => {
    if (ended) return
    ended = true
    if (timer) clearInterval(timer)
    scheduleReconnect(why)
  }

  // --- Server auth plugin -------------------------------------------------
  // The server asks new players to run "/register <password> <password>" and
  // returning players to run "/login <password>". React to the prompt instead
  // of guessing, so the bot registers once and then logs in on every join.
  let lastKind = ''
  let lastSentAt = 0
  let attempts = 0

  const sendAuth = (kind) => {
    if (!PASSWORD) {
      console.log('Auth prompt seen but MC_PASSWORD is not set - cannot ' + kind)
      return
    }
    const now = Date.now()
    if (kind === lastKind && now - lastSentAt < 10000) return
    if (attempts >= 8) {
      console.log('Auth: giving up after ' + attempts + ' attempts')
      return
    }
    lastKind = kind
    lastSentAt = now
    attempts++
    console.log('Auth: sending /' + kind + ' (attempt ' + attempts + ')')
    try {
      bot.chat(kind === 'register' ? '/register ' + PASSWORD + ' ' + PASSWORD : '/login ' + PASSWORD)
    } catch (e) {
      console.log('Auth: send failed:', e && e.message)
    }
  }

  const onServerText = (msg) => {
    if (typeof msg !== 'string' || !msg) return
    if (!/auth/i.test(msg)) return
    console.log('Auth chat:', msg)
    const lower = msg.toLowerCase()
    if (lower.includes('/register')) sendAuth('register')
    else if (lower.includes('/login')) sendAuth('login')
  }

  bot.on('messagestr', onServerText)

  bot.once('spawn', () => {
    console.log('Joined', HOST + ':' + PORT, 'as', USERNAME, '(protocol ' + bot.version + ')')
    timer = setInterval(() => {
      try {
        bot.look(Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.6, true)
        bot.swingArm('right')
      } catch (e) {
        console.log('Action error:', e && e.message)
      }
    }, 30000)
  })

  bot.on('end', (r) => finish(r))
  bot.on('kicked', (r) => console.log('Kicked:', r))
  bot.on('error', (e) => console.log('Error:', e && e.message))
}

start()
