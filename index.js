const mineflayer = require('mineflayer')

const HOST = process.env.MC_HOST || 'mcnb.play.hosting'
const PORT = parseInt(process.env.MC_PORT || '25565', 10)
const USERNAME = process.env.MC_USERNAME || 'AFK_Bot'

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

  let timer = null
  let ended = false
  const finish = (why) => {
    if (ended) return
    ended = true
    if (timer) clearInterval(timer)
    scheduleReconnect(why)
  }

  bot.once('spawn', () => {
    console.log('Joined', HOST + ':' + PORT, 'as', USERNAME)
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
