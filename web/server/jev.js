const endpoint = 'https://api.typesafe.ai/v1/systemone'
const maxBodyBytes = 5 * 1024 * 1024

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

function providerError(status, body, apiKey) {
  if (status === 401 || status === 403) return 'TypeSafe rejected this API key or its permissions.'
  if (status === 429) return 'TypeSafe rate limited the run. Wait a moment and try again.'
  if (status === 402) return 'TypeSafe could not bill this request. Check the balance for this API key.'
  if (status >= 500) return 'TypeSafe is temporarily unavailable. Try again in a moment.'
  const detail = body?.detail
  const message = Array.isArray(detail)
    ? detail.map((item) => item?.msg).filter((item) => typeof item === 'string').join('. ')
    : typeof detail === 'string' ? detail : body?.message
  return typeof message === 'string'
    ? message.replaceAll(apiKey, '[redacted]').slice(0, 500)
    : `TypeSafe rejected this request (HTTP ${status}). Check the model and question settings.`
}

export async function jevApi(request, response, next) {
  if (request.url?.split('?')[0] !== '/api/evaluate') return next()
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return send(response, 405, { error: 'Send evaluation requests with POST.' })
  }

  const authorization = request.headers.authorization
  if (!/^Bearer [^\s]+$/i.test(authorization ?? '')) {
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
  if (!body?.model || typeof body.model !== 'string' || typeof body.state !== 'string' ||
      !body.questions || typeof body.questions !== 'object' || Array.isArray(body.questions)) {
    return send(response, 400, { error: 'Provide a model, scenario, and rubric questions.' })
  }

  const connection = new AbortController()
  response.once('close', () => connection.abort())
  const timer = AbortSignal.timeout(120_000)
  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: body.model, state: body.state, questions: body.questions }),
      signal: AbortSignal.any([connection.signal, timer]),
      redirect: 'error',
    })
    const payload = await upstream.json().catch(() => null)
    if (response.destroyed) return
    if (!upstream.ok) {
      return send(response, upstream.status, { error: providerError(upstream.status, payload, authorization.slice(7)) })
    }
    if (!payload?.answers || typeof payload.answers !== 'object' || Array.isArray(payload.answers)) {
      return send(response, 502, { error: 'TypeSafe returned an incomplete response.' })
    }
    send(response, 200, { answers: payload.answers })
  } catch {
    if (response.destroyed) return
    send(response, timer.aborted ? 504 : 502, {
      error: timer.aborted ? 'TypeSafe took too long to respond.' : 'Could not reach TypeSafe. Check your connection and try again.',
    })
  }
}
