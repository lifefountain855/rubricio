import { evaluate, hasApiKey, maxBodyBytes } from './evaluate.js'

function send(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  response.end(JSON.stringify(payload))
}

async function readBody(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBodyBytes) return undefined
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export async function jevApi(request, response, next) {
  if (request.url?.split('?')[0] !== '/api/evaluate') return next()
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return send(response, 405, { error: 'Send evaluation requests with POST.' })
  }

  const authorization = request.headers.authorization
  if (!hasApiKey(authorization)) {
    return send(response, 401, { error: 'Enter your TypeSafe API key.' })
  }

  let body
  try {
    body = await readBody(request)
  } catch {
    if (!response.destroyed) send(response, 400, { error: 'The evaluation request must contain valid JSON.' })
    return
  }
  if (body === undefined) return send(response, 413, { error: 'This scenario is too large to send.' })
  const connection = new AbortController()
  response.once('close', () => connection.abort())
  const result = await evaluate(authorization, body, connection.signal)
  if (!response.destroyed) send(response, result.status, await result.json())
}
