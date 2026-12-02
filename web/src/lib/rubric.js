const instruction = 'Rate how completely the state accomplishes the critera'
let questionId = 0

export const questionTypes = { score: 'Score', choice: 'Choice', noul: 'Noul' }

export function defaultSettings() {
  return {
    testing: false,
    model: 'jev-latest',
    delimiter: ';',
    fileFormat: 'w***_scenarios.sql',
    fileEncoding: 'utf-8',
    defaultIndex: 12,
    popLast: true,
    tolerance: 0.6,
  }
}

export function newQuestion() {
  return {
    id: `question-${++questionId}`,
    title: '',
    type: 'score',
    instructions: instruction,
    points: 10,
    tolerance: '',
    levels: ['', ''],
    choices: [{ name: '', description: '' }, { name: '', description: '' }],
    yes: '',
    no: '',
  }
}

export function defaultQuestions() {
  return [
    {
      ...newQuestion(),
      title: 'validity',
      tolerance: 0.65,
      levels: [
        'the code is not sql',
        'the code is SQL could potentially throw errors',
        'the code is valid SQL and will likely not throw errors in a MYSQL',
      ],
    },
    {
      ...newQuestion(),
      title: 'goal',
      points: 20,
      levels: [
        'does not match the intended goal of the scenario',
        'accomplishes the main goal but missing few points, filters, or ordering',
        'accomplishes goal and all targets, filtering, and ordering',
      ],
    },
  ]
}

export function fileNameFor(settings) {
  return settings.fileFormat.replaceAll('***', String(settings.defaultIndex))
}

export function pickSource(files, settings) {
  if (files.length === 1) return files[0]
  return files.find((file) => file.name === fileNameFor(settings))
}

export async function readSource(file, encoding) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const label = encoding.trim().toLowerCase().replaceAll('_', '-')

  if (['latin-1', 'latin1', 'iso-8859-1', 'iso8859-1'].includes(label)) {
    return Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
  }
  if (['ascii', 'us-ascii'].includes(label)) {
    if (bytes.some((byte) => byte > 127)) throw new Error('This file contains bytes outside ASCII.')
    return new TextDecoder().decode(bytes)
  }

  const aliases = { 'utf-8-sig': 'utf-8', 'utf-16-le': 'utf-16le', 'utf-16-be': 'utf-16be', cp1252: 'windows-1252' }
  let browserLabel = aliases[label] ?? label
  if (label === 'utf-16' && bytes[0] === 0xfe && bytes[1] === 0xff) browserLabel = 'utf-16be'
  let decoder
  try {
    decoder = new TextDecoder(browserLabel, { fatal: true, ignoreBOM: label !== 'utf-8-sig' && label !== 'utf-16' })
  } catch {
    throw new Error(`This browser does not support the encoding “${encoding}”.`)
  }
  try {
    return decoder.decode(bytes)
  } catch {
    throw new Error(`Could not read ${file.name} as ${encoding}. Check the file encoding.`)
  }
}

export function parseScenarios(text, settings) {
  if (!settings.delimiter || !text.trim()) return { scenarios: [], discardedContent: false }
  const scenarios = text.replace(/\r\n?/g, '\n').split(settings.delimiter)
  const discardedContent = scenarios.length > 1 && settings.popLast && Boolean(scenarios.pop().trim())
  return { scenarios: settings.testing ? scenarios.slice(0, 1) : scenarios, discardedContent }
}

function inRange(value, min, max) {
  return String(value).trim() !== '' && Number.isFinite(Number(value)) && value >= min && value <= max
}

export function settingsIssue(settings) {
  if (!settings.model.trim()) return { tab: 'settings', message: 'Enter a Jev model name.' }
  if (!settings.delimiter) return { tab: 'input', message: 'Enter a scenario delimiter.' }
  if (!settings.fileFormat.trim()) return { tab: 'input', message: 'Enter a file name pattern.' }
  if (!settings.fileEncoding.trim()) return { tab: 'input', message: 'Enter a file encoding.' }
  if (settings.defaultIndex === '' || !Number.isSafeInteger(Number(settings.defaultIndex))) return { tab: 'input', message: 'Enter a whole number for the file index.' }
  if (!inRange(settings.tolerance, 0, 1)) return { tab: 'settings', message: 'Set the global confidence tolerance between 0 and 1.' }
  return null
}

export function questionsError(questions) {
  if (questions.length === 0) return 'Add at least one rubric question.'
  const titles = questions.map((question) => question.title.trim())
  if (titles.some((title) => !title)) return 'Give each question a title.'
  if (new Set(titles).size !== titles.length) return 'Give each question a unique title.'
  if (titles.some((title) => title === 'scenario' || title === 'total_points')) {
    return 'Use a different question title. The report uses “scenario” and “total_points”.'
  }
  for (const question of questions) {
    const title = question.title.trim()
    if (!question.instructions.trim() && (question.type !== 'noul' || !question.yes.trim() && !question.no.trim())) {
      return `Add instructions for “${title}”.`
    }
    if (question.tolerance !== '' && !inRange(question.tolerance, 0, 1)) {
      return `Set the tolerance for “${title}” between 0 and 1.`
    }
    if (question.type === 'score') {
      if (!inRange(question.points, 0, Number.MAX_SAFE_INTEGER)) return `Enter nonnegative points for “${title}”.`
      if (question.levels.length < 2 || question.levels.length > 10 || question.levels.some((level) => !level.trim())) {
        return `Give “${title}” 2 to 10 filled-in score levels.`
      }
    }
    if (question.type === 'choice') {
      const names = question.choices.map((option) => option.name.trim())
      if (!names.length || names.length > 255 || names.some((name) => !name) || new Set(names).size !== names.length) {
        return `Give “${title}” 1 to 255 options with unique names.`
      }
    }
  }
  return ''
}

export function buildQuestions(questions) {
  return Object.fromEntries(questions.map(({ title, type, instructions, levels, choices, yes, no }) => {
    const item = { type, instructions: instructions.trim() ? instructions : null }
    if (type === 'score') item.criteria = levels
    if (type === 'choice') {
      item.criteria = Object.fromEntries(choices.map(({ name, description }) => [name.trim(), description.trim() ? description : null]))
    }
    if (type === 'noul' && (yes.trim() || no.trim())) {
      item.criteria = { true: yes.trim() ? yes : null, false: no.trim() ? no : null }
    }
    return [title.trim(), item]
  }))
}

// Python's round rounds an exact half to the even integer.
function round(value) {
  const floor = Math.floor(value)
  return value - floor === 0.5 && floor % 2 === 0 ? floor : Math.round(value)
}

export function totalPoints(questions) {
  return questions.reduce((sum, question) => sum + (question.type === 'score' && Number(question.points) > 0 ? Number(question.points) : 0), 0)
}

export function evaluateAnswers(answers, questions, settings, number) {
  const entries = questions.map((question) => {
    const title = question.title.trim()
    const answer = Object.hasOwn(answers, title) ? answers[title] : null
    if (answer?.type !== question.type) throw new Error(`TypeSafe did not return a ${questionTypes[question.type]} answer for “${title}”.`)
    const globalTolerance = Number(settings.tolerance)
    const tolerance = question.tolerance === '' ? globalTolerance : Number(question.tolerance)
    const entry = { title, type: answer.type, tolerance, confidenceTolerance: globalTolerance }

    if (answer.type === 'score') {
      const possible = Number(question.points)
      const max = (Array.isArray(answer.legend) && answer.legend.length > 1 ? answer.legend.length : question.levels.length) - 1
      if (!Number.isFinite(answer.score) || answer.score < 0 || answer.score > max) throw new Error(`TypeSafe returned an invalid score for “${title}”.`)
      return { ...entry, possible, points: round(answer.score / max * possible), score: answer.score, max, confidence: answer.confidence }
    }
    if (answer.type === 'choice') {
      if (typeof answer.choice !== 'string') throw new Error(`TypeSafe returned an invalid choice for “${title}”.`)
      return { ...entry, choice: answer.choice, confidence: answer.confidence, probabilities: answer.probabilities }
    }
    if (!Number.isFinite(answer.noul) || answer.noul < 0 || answer.noul > 1) throw new Error(`TypeSafe returned an invalid yes probability for “${title}”.`)
    return { ...entry, probability: answer.noul }
  })

  return {
    number,
    entries,
    points: entries.reduce((sum, entry) => sum + (entry.points ?? 0), 0),
    possible: totalPoints(questions),
  }
}

export function summarize(scenarios) {
  const points = scenarios.reduce((sum, item) => sum + item.points, 0)
  const possible = scenarios.reduce((sum, item) => sum + item.possible, 0)
  return { points, possible, grade: possible > 0 ? round(points / possible * 100) : null }
}

function formatBar(value, max, tolerance, ansi) {
  if (!Number.isFinite(value)) return null
  const ratio = value / max
  const length = Math.max(0, Math.min(10, round(10 * ratio)))
  const filled = '█'.repeat(length)
  const bar = ansi ? `\u001b[${ratio >= tolerance ? 32 : 31}m${filled}\u001b[0m` : filled
  return `[${bar}${'░'.repeat(10 - length)}] ${value}/${max}`
}

export function formatReport(scenarios, ansi = false) {
  const rows = scenarios.map(({ number, entries, points, possible }) => {
    const questions = entries.map((entry) => {
      const confidence = formatBar(entry.confidence, 1, entry.type === 'score' ? entry.confidenceTolerance : entry.tolerance, ansi)
      if (entry.type === 'score') {
        return [entry.title, { score: formatBar(entry.score, entry.max, entry.tolerance, ansi), confidence, points: `${entry.points}/${entry.possible}` }]
      }
      if (entry.type === 'choice') {
        return [entry.title, { type: 'choice', choice: entry.choice, confidence, probabilities: entry.probabilities }]
      }
      return [entry.title, { type: 'noul', noul: entry.probability, probability: formatBar(entry.probability, 1, entry.tolerance, ansi) }]
    })
    return Object.fromEntries([...questions, ['scenario', number], ['total_points', `${points}/${possible}`]])
  })
  const { points, possible, grade } = summarize(scenarios)
  rows.push({ final_points: `${points}/${possible}`, projected_grade: grade })
  const json = JSON.stringify(rows, null, 4)
  // Restore escapes only within generated bars, preserving user-authored names and labels.
  return `${ansi ? json.replace(/(\[)\\u001b\[(31|32)m(█*)\\u001b\[0m(░*\] -?[\d.e+-]+\/[\d.e+-]+)/g, '$1\u001b[$2m$3\u001b[0m$4') : json}\n`
}
