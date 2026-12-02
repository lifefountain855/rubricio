import { useEffect, useRef, useState } from 'react'
import { BookOpen, FileCode2, KeyRound, LayoutList, Play, RotateCcw, Settings2, Square, Table } from 'lucide-react'
import sample from '../../python/w12_scenarios.sql?raw'
import { InputEditor, RubricEditor, SettingsEditor, SourceSummary } from '@/components/editor'
import { Results } from '@/components/results'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { buildQuestions, defaultQuestions, defaultSettings, evaluateAnswers, fileNameFor, parseScenarios, pickSource, questionsError, readSource, settingsIssue } from '@/lib/rubric'

const example = new File([sample], 'w12_scenarios.sql', { type: 'text/plain' })
const emptyRun = { id: 0, status: 'idle', scenarios: [], total: 0, message: '', rawReport: null }

function useSource(file, encoding) {
  const [reading, setReading] = useState({ file: example, encoding: 'utf-8', text: sample, error: '' })
  useEffect(() => {
    if (!file) return
    let mounted = true
    readSource(file, encoding).then(
      (text) => { if (mounted) setReading({ file, encoding, text, error: '' }) },
      (error) => { if (mounted) setReading({ file, encoding, text: '', error: error.message }) },
    )
    return () => { mounted = false }
  }, [file, encoding])
  if (!file) return { text: '', error: 'No selected file matches the file pattern and index.' }
  if (reading.file !== file || reading.encoding !== encoding) return { text: '', error: '', loading: true }
  return reading
}

async function getAnswers(apiKey, model, state, questions, signal) {
  const response = await fetch('/api/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, state, questions }),
    cache: 'no-store',
    signal,
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload?.answers) throw new Error(payload?.error || `The evaluation server returned HTTP ${response.status}.`)
  return payload.answers
}

export default function App() {
  const [settings, setSettings] = useState(defaultSettings)
  const [questions, setQuestions] = useState(defaultQuestions)
  const [apiKey, setApiKey] = useState('')
  const [files, setFiles] = useState([])
  const [tab, setTab] = useState('rubric')
  const [run, setRun] = useState(emptyRun)
  const [formError, setFormError] = useState('')
  const currentRun = useRef(null)
  const runId = useRef(0)
  const editorRef = useRef(null)
  const resultsRef = useRef(null)
  const hasKey = Boolean(apiKey.trim())
  const running = run.status === 'running'
  const bundled = files.length === 0
  const file = bundled ? (fileNameFor(settings) === example.name ? example : undefined) : pickSource(files, settings)
  const source = useSource(file, settings.fileEncoding)
  const { scenarios, discardedContent } = parseScenarios(source.text, settings)

  useEffect(() => () => currentRun.current?.abort(), [])

  function updateSettings(changes) {
    setSettings((current) => ({ ...current, ...changes }))
    setFormError('')
  }

  function openEditor(nextTab, focusKey = false) {
    setTab(nextTab)
    requestAnimationFrame(() => {
      if (focusKey) document.getElementById('api-key')?.focus({ preventScroll: true })
      editorRef.current?.scrollIntoView?.({ block: 'nearest' })
    })
  }

  function validate() {
    if (!hasKey || /\s/.test(apiKey.trim())) return { tab: 'settings', focusKey: true, message: 'Enter a valid TypeSafe API key.' }
    const issue = settingsIssue(settings)
    if (issue) return issue
    if (source.error) return { tab: 'input', message: source.error }
    if (!scenarios.length) return { tab: 'input', message: 'Choose a scenario file with content.' }
    const invalidQuestions = questionsError(questions)
    return invalidQuestions ? { tab: 'rubric', message: invalidQuestions } : null
  }

  async function runEvaluation() {
    if (currentRun.current || source.loading) return
    const issue = validate()
    if (issue) {
      setFormError(issue.message)
      openEditor(issue.tab, issue.focusKey)
      return
    }
    setFormError('')

    const controller = new AbortController()
    currentRun.current = controller
    const apiQuestions = buildQuestions(questions)
    const nextRun = {
      ...emptyRun,
      id: ++runId.current,
      status: 'running',
      fileName: file.name,
      total: scenarios.length,
      rawReport: { input: scenarios, questions: apiQuestions, answers: [] },
    }
    setRun(nextRun)
    if (window.matchMedia('(max-width: 900px)').matches) {
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView?.({ block: 'start' }))
    }

    let position = 0
    try {
      for (const state of scenarios) {
        position += 1
        const answers = await getAnswers(apiKey.trim(), settings.model.trim(), state, apiQuestions, controller.signal)
        controller.signal.throwIfAborted()
        const scenarioNumber = position
        setRun((current) => ({
          ...current,
          rawReport: { ...current.rawReport, answers: [...current.rawReport.answers, { scenario: scenarioNumber, answers }] },
        }))
        const result = evaluateAnswers(answers, questions, settings, position)
        setRun((current) => ({
          ...current,
          scenarios: [...current.scenarios, result],
        }))
      }
      setRun((current) => ({ ...current, status: 'complete' }))
    } catch (error) {
      const stopped = controller.signal.aborted
      setRun((current) => ({
        ...current,
        status: stopped ? 'cancelled' : 'error',
        message: stopped ? 'Evaluation stopped. Completed scenarios are available below.' : `Scenario ${position}: ${error.message}`,
      }))
    } finally {
      currentRun.current = null
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <div className="brand"><span className="brand-mark"><Table aria-hidden="true" /></span><span>rubric<span className="brand-dot">.io</span></span></div>
          <Button variant="outline" className="h-9 px-3.5 text-xs" disabled={running} onClick={() => openEditor('settings', true)}>
            <KeyRound /> {hasKey ? 'API key set' : 'Add API key'} {hasKey && <span className="key-dot" aria-hidden="true" />}
          </Button>
        </div>
      </header>

      <main className="page">
        <div className="page-heading">
          <div><h1>Evaluation workspace</h1><p>Set your rubric and review how each scenario scores.</p></div>
          <Button variant="ghost" size="sm" disabled={running} onClick={() => {
            setSettings(defaultSettings())
            setQuestions(defaultQuestions())
            setFormError('')
          }}><RotateCcw /> Reset settings</Button>
        </div>

        <div className="workspace-grid">
          <section ref={editorRef} className="workspace-panel editor-panel" aria-labelledby="editor-heading">
            <div className="panel-heading"><div className="panel-title"><span className="panel-icon"><LayoutList aria-hidden="true" /></span><h2 id="editor-heading">Setup</h2></div><span className="model-label" title={settings.model}>{settings.model || 'No model'}</span></div>
            <Tabs value={tab} onValueChange={setTab} className="editor-tabs">
              <TabsList aria-label="Evaluation setup" className="editor-tab-list">
                <TabsTrigger value="rubric"><BookOpen /> Rubric</TabsTrigger>
                <TabsTrigger value="input"><FileCode2 /> Input</TabsTrigger>
                <TabsTrigger value="settings"><Settings2 /> Settings</TabsTrigger>
              </TabsList>
              <fieldset disabled={running} className="editor-body">
                <TabsContent value="rubric"><RubricEditor questions={questions} setQuestions={(change) => { setQuestions(change); setFormError('') }} /></TabsContent>
                <TabsContent value="input"><InputEditor settings={settings} updateSettings={updateSettings} files={files} file={file} bundled={bundled} source={source} scenarios={scenarios} discardedContent={discardedContent} onFiles={(next) => { setFiles(next); setFormError('') }} onExample={() => {
                  setFiles([])
                  const { fileFormat, defaultIndex } = defaultSettings()
                  updateSettings({ fileFormat, defaultIndex })
                }} /></TabsContent>
                <TabsContent value="settings"><SettingsEditor settings={settings} updateSettings={updateSettings} apiKey={apiKey} setApiKey={(key) => { setApiKey(key); setFormError('') }} /></TabsContent>
              </fieldset>
            </Tabs>
            {formError && <p role="alert" className="editor-error">{formError}</p>}
            <div className="editor-footer">
              <Button variant="ghost" disabled={running} className="h-auto min-w-0 max-w-full flex-1 shrink justify-start px-0 py-1 hover:bg-transparent" onClick={() => openEditor('input')}>
                <SourceSummary file={file} bundled={bundled} count={scenarios.length} loading={source.loading} />
              </Button>
              {running ? (
                <Button variant="outline" className="run-button" onClick={() => currentRun.current?.abort()}><Square /> Stop run</Button>
              ) : (
                <Button className="run-button" disabled={source.loading} onClick={runEvaluation}><Play fill="currentColor" /> Run evaluation</Button>
              )}
            </div>
          </section>

          <div ref={resultsRef} className="results-column"><Results run={run} scenarioCount={scenarios.length} hasKey={hasKey} /></div>
        </div>
      </main>
    </>
  )
}
