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

export async function evaluate(authorization, body, signal) {
  if (!body?.model || typeof body.model !== 'string' || typeof body.state !== 'string' ||
      !body.questions || typeof body.questions !== 'object' || Array.isArray(body.questions)) {
    return send(400, { error: 'Provide a model, scenario, and rubric questions.' })
  }

  const timer = AbortSignal.timeout(120_000)
  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: body.model, state: body.state, questions: body.questions }),
      signal: AbortSignal.any([signal, timer]),
      redirect: 'error',
    })
    const payload = await upstream.json().catch(() => null)
    if (!upstream.ok) {
      return send(upstream.status, { error: providerError(upstream.status, payload, authorization.slice(7)) })
    }
    if (!payload?.answers || typeof payload.answers !== 'object' || Array.isArray(payload.answers)) {
      return send(502, { error: 'TypeSafe returned an incomplete response.' })
    }
    return send(200, { answers: payload.answers })
  } catch {
    return send(timer.aborted ? 504 : 502, {
      error: timer.aborted ? 'TypeSafe took too long to respond.' : 'Could not reach TypeSafe. Check your connection and try again.',
    })
  }
}
