const mineflayer = require('mineflayer')

const HOST = process.env.MC_HOST || 'mcnb.play.hosting'
const PORT = parseInt(process.env.MC_PORT || '25795', 10)
const USERNAME = process.env.MC_USERNAME || 'AFK_Bot'

function start () {
  const bot = mineflayer.createBot({
    host: HOST,
    port: PORT,
    username: USERNAME,
    auth: 'offline',
    hideErrors: true
  })

  let timer = null
  const restart = (why) => {
    if (timer) clearInterval(timer)
    console.log('Disconnected:', why, '- reconnecting in 15s')
    setTimeout(start, 15000)
  }

  bot.once('spawn', () => {
    console.log('Joined', HOST + ':' + PORT, 'as', USERNAME)
    timer = setInterval(() => {
      bot.setControlState('jump', true)
      setTimeout(() => bot.setControlState('jump', false), 300)
      bot.look(Math.random() * Math.PI * 2, 0, true)
    }, 20000)
  })

  let ended = false
  bot.on('end', (r) => { if (!ended) { ended = true; restart(r) } })
  bot.on('kicked', (r) => console.log('Kicked:', r))
  bot.on('error', (e) => console.log('Error:', e && e.message))
}

start()
