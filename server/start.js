import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { jevApi } from './jev.js'

const dist = fileURLToPath(new URL('../dist', import.meta.url))
if (!existsSync(dist)) {
  console.error('Run npm run build before starting the server.')
  process.exit(1)
}

const app = express()
app.disable('x-powered-by')
app.use(jevApi)
app.use('/assets', express.static(`${dist}/assets`, { immutable: true, maxAge: '1y', index: false }))
app.use(express.static(dist))

const host = process.env.HOST ?? '127.0.0.1'
const port = Number(process.env.PORT ?? 4173)
const server = app.listen(port, host, () => {
  console.log(`Rubric.io is ready at http://${host}:${server.address().port}`)
})
