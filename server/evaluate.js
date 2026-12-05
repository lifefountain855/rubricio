const endpoint = 'https://api.typesafe.ai/v1/systemone'
export const maxBodyBytes = 5 * 1024 * 1024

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

export function hasApiKey(authorization) {
  return /^Bearer [^\s]+$/i.test(authorization ?? '')
}

function send(status, payload) {
  return Response.json(payload, { status, headers: { 'Cache-Control': 'no-store' } })
}

function logFailure(stage, started, { upstream, error, timedOut, clientAborted } = {}) {
  const causeCode = error?.cause?.code ?? error?.code
  const requestId = upstream?.headers.get('x-typesafe-request-id')
  console.warn('typesafe_relay_failure', JSON.stringify({
    stage,
    elapsedMs: Date.now() - started,
    upstreamStatus: upstream?.status,
    contentType: upstream?.headers.get('content-type')?.split(';')[0],
    typesafeRequestId: requestId && /^req_[a-z0-9_-]{1,100}$/i.test(requestId) ? requestId : undefined,
    errorName: typeof error?.name === 'string' && /^[a-z]{1,40}$/i.test(error.name) ? error.name : undefined,
    errorKind: classifyFetchError(error),
    causeCode: typeof causeCode === 'string' && /^[A-Z][A-Z0-9_]{1,60}$/.test(causeCode) ? causeCode : undefined,
    timedOut,
    clientAborted,
  }))
}

function classifyFetchError(error) {
  if (typeof error?.message !== 'string') return undefined
  const message = error.message
  if (/redirect/i.test(message)) return 'redirect'
  if (/\bdns\b|resolve|enotfound/i.test(message)) return 'dns'
  if (/\btls\b|\bssl\b|certificate/i.test(message)) return 'tls'
  if (/abortsignal|invalid signal/i.test(message)) return 'request_signal'
  if (/connection|socket|network/i.test(message)) return 'connection'
  return 'unclassified'
}

export async function evaluate(authorization, body, signal) {
  if (!body?.model || typeof body.model !== 'string' || typeof body.state !== 'string' ||
      !body.questions || typeof body.questions !== 'object' || Array.isArray(body.questions)) {
    return send(400, { error: 'Provide a model, scenario, and rubric questions.' })
  }

  const started = Date.now()
  let stage = 'setup'
  let timer
  let upstream
  try {
    timer = AbortSignal.timeout(120_000)
    const requestSignal = AbortSignal.any([signal, timer])
    stage = 'fetch'
    upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: body.model, state: body.state, questions: body.questions }),
      signal: requestSignal,
      redirect: 'manual',
    })
    if (upstream.status >= 300 && upstream.status < 400) {
      logFailure('upstream_redirect', started, { upstream })
      return send(502, { error: 'TypeSafe returned an unexpected redirect.' })
    }
    stage = 'response'
    let parseError
    const payload = await upstream.json().catch((error) => {
      parseError = error
      return null
    })
    if (!upstream.ok) {
      if (upstream.status >= 500) logFailure('upstream_http', started, { upstream, error: parseError })
      return send(upstream.status, { error: providerError(upstream.status, payload, authorization.slice(7)) })
    }
    if (!payload?.answers || typeof payload.answers !== 'object' || Array.isArray(payload.answers)) {
      logFailure('invalid_response', started, { upstream, error: parseError })
      return send(502, { error: 'TypeSafe returned an incomplete response.' })
    }
    return send(200, { answers: payload.answers })
  } catch (error) {
    const timedOut = timer?.aborted ?? false
    logFailure(stage, started, { upstream, error, timedOut, clientAborted: signal.aborted })
    return send(timedOut ? 504 : 502, {
      error: timedOut ? 'TypeSafe took too long to respond.' : 'Could not reach TypeSafe. Check your connection and try again.',
    })
  }
}
