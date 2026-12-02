import { evaluate, hasApiKey, maxBodyBytes } from '../../server/evaluate.js'

function error(status, message, headers) {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

export async function onRequest({ request }) {
  if (request.method !== 'POST') return error(405, 'Send evaluation requests with POST.', { Allow: 'POST' })
  const authorization = request.headers.get('authorization')
  if (!hasApiKey(authorization)) return error(401, 'Enter your TypeSafe API key.')

  let body
  try {
    const decoder = new TextDecoder()
    let size = 0
    let text = ''
    if (request.body) {
      for await (const chunk of request.body) {
        size += chunk.byteLength
        if (size > maxBodyBytes) return error(413, 'This scenario is too large to send.')
        text += decoder.decode(chunk, { stream: true })
      }
    }
    body = JSON.parse(text + decoder.decode())
  } catch {
    return error(400, 'The evaluation request must contain valid JSON.')
  }
  return evaluate(authorization, body, request.signal)
}
