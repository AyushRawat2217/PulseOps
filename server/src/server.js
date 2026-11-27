import { createServer } from 'node:http'
import { createApp } from './app.js'
import { createPool } from './config/db.js'
import { loadConfig } from './config/env.js'
import { connectRedis } from './config/redis.js'
import { configureSockets } from './sockets/socketServer.js'
import { log } from './utils/log.js'

const config = loadConfig()
const db = createPool(config.databaseUrl)
const redis = connectRedis(config.redisUrl)
const server = createServer(createApp({ db, config, redis }))
const { io, subscriber } = configureSockets(server, db, config)

server.on('error', (error) => {
  log('error', 'api.listen_failed', { code: error.code })
  process.exitCode = 1
  void shutdown()
})

server.listen(config.port, config.production ? '0.0.0.0' : '127.0.0.1', () => {
  log('info', 'api.started', { port: config.port })
})

async function shutdown() {
  const deadline = setTimeout(() => server.closeAllConnections(), 10_000)
  deadline.unref()
  await io.close()
  redis.disconnect()
  subscriber.disconnect()
  await db.end()
  clearTimeout(deadline)
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
