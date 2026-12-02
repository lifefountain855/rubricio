import { useState } from 'react'
import { Activity, BarChart3, ChevronDown, CircleAlert, Download, FileJson2, FileText, Radio } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatReport, questionTypes, summarize } from '@/lib/rubric'

const labels = { idle: 'Ready', running: 'Running', complete: 'Complete', cancelled: 'Stopped', error: 'Run failed' }
const percent = (value) => `${Math.round(value * 100)}%`
const number = (value) => Intl.NumberFormat('en', { maximumFractionDigits: 6 }).format(value)

function formatRawReport(rawReport) {
  return `${JSON.stringify(rawReport, null, 2)}\n`
}

function downloadReport(run, ansi) {
  const content = ansi ? formatReport(run.scenarios, true) : formatRawReport(run.rawReport)
  const blob = new Blob([content], { type: ansi ? 'text/plain;charset=utf-8' : 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${run.fileName.replace(/\.[^.]+$/, '') || 'evaluation'}-results.${ansi ? 'txt' : 'json'}`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function AnswerBar({ label, value, max = 1, tolerance, text }) {
  if (!Number.isFinite(value)) return <div className="answer-label"><span>{label}</span><span>Unavailable</span></div>
  const ratio = value / max
  const met = ratio >= tolerance
  return (
    <div className="answer-meter">
      <div className="answer-label"><span>{label}</span><span>{text}<span className="sr-only">{met ? ', meets threshold' : ', below threshold'}</span></span></div>
      <Progress aria-label={label} value={Math.min(100, Math.max(0, ratio * 100))} indicatorClassName={met ? 'bg-positive' : 'bg-caution'} />
    </div>
  )
}

function Answer({ entry }) {
  let content
  if (entry.type === 'score') {
    content = <>
      <AnswerBar label="Rubric score" value={entry.score} max={entry.max} tolerance={entry.tolerance} text={`${number(entry.score)} / ${entry.max}`} />
      <AnswerBar label="Confidence" value={entry.confidence} tolerance={entry.confidenceTolerance} text={percent(entry.confidence)} />
    </>
  } else if (entry.type === 'choice') {
    content = <>
      <p className="chosen-answer">Selected <strong>{entry.choice}</strong></p>
      <AnswerBar label="Confidence" value={entry.confidence} tolerance={entry.tolerance} text={percent(entry.confidence)} />
      {Object.keys(entry.probabilities ?? {}).length > 0 && (
        <details className="probabilities">
          <summary>Option probabilities</summary>
          <dl>{Object.entries(entry.probabilities).map(([option, probability]) => <div key={option}><dt>{option}</dt><dd>{percent(probability)}</dd></div>)}</dl>
        </details>
      )}
    </>
  } else {
    content = <AnswerBar label="Yes probability" value={entry.probability} tolerance={entry.tolerance} text={percent(entry.probability)} />
  }

  return (
    <div className="answer">
      <div className="answer-heading"><h4>{entry.title}</h4><span>{entry.type === 'score' ? `${entry.points} / ${entry.possible} pts` : questionTypes[entry.type]}</span></div>
      {content}
    </div>
  )
}

function ScenarioResults({ scenarios }) {
  return (
    <Accordion type="multiple" defaultValue={[String(scenarios[0].number)]} className="result-list">
      {scenarios.map((scenario) => (
        <AccordionItem value={String(scenario.number)} key={scenario.number} className="result-item">
          <AccordionTrigger className="result-trigger">
            <span className="result-scenario">Scenario {scenario.number}</span>
            <span className="result-points">{scenario.possible > 0 ? `${scenario.points} / ${scenario.possible} pts` : 'Ungraded'}</span>
          </AccordionTrigger>
          <AccordionContent className="result-answers">
            {scenario.entries.map((entry) => <Answer key={entry.title} entry={entry} />)}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}

function RunSummary({ run, scenarioCount }) {
  const { points, possible, grade } = summarize(run.scenarios)
  const total = run.status === 'idle' ? scenarioCount : run.total
  const complete = run.scenarios.length
  const progress = total > 0 ? complete / total * 100 : 0

  return (
    <div className="run-summary">
      <div className="summary-top"><span className="summary-label"><Activity aria-hidden="true" /> Evaluation monitor</span><span className={`status status-${run.status}`}>{labels[run.status]}</span></div>
      <div className="summary-metrics">
        <div className="summary-grade">
          <span>Projected grade</span>
          <strong>{grade == null ? '—' : <>{grade}<small>%</small></>}</strong>
        </div>
        <div className="summary-points"><span>Points earned</span><strong>{complete && possible > 0 ? <>{points} <small>/ {possible}</small></> : '—'}</strong></div>
      </div>
      <div className="summary-progress">
        <div><span>Run progress</span><span aria-live="polite">{complete} of {total} {total === 1 ? 'scenario' : 'scenarios'}</span></div>
        <Progress value={progress} className="meter-track rounded-none bg-[#534b69]" indicatorClassName="rounded-none bg-[#89dfc7]" aria-label="Evaluation progress" />
      </div>
    </div>
  )
}

function ResultEmpty({ status, hasKey }) {
  const running = status === 'running'
  return (
    <div className="result-empty" aria-live="polite">
      <span className="empty-icon"><Radio aria-hidden="true" /></span>
      <h3>{running ? 'Waiting for the first result' : 'No results yet'}</h3>
      <p>{running ? 'Jev is evaluating the first scenario.' : hasKey ? 'Run the evaluation to see scores and answers here.' : 'Add your TypeSafe API key to run the evaluation.'}</p>
    </div>
  )
}

export function Results({ run, scenarioCount, hasKey }) {
  const [downloadsOpen, setDownloadsOpen] = useState(false)
  const canDownload = run.rawReport && run.status !== 'running'
  return (
    <section className="workspace-panel results-panel" aria-labelledby="results-heading">
      <div className="panel-heading">
        <div className="panel-title"><span className="panel-icon results-icon"><BarChart3 aria-hidden="true" /></span><h2 id="results-heading">Results</h2></div>
        <div className="download-control" onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDownloadsOpen(false)
        }} onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setDownloadsOpen(false)
            event.currentTarget.querySelector('button').focus()
          }
        }}>
          <Button variant="outline" size="sm" disabled={!canDownload} aria-expanded={downloadsOpen && canDownload} aria-controls="report-downloads" onClick={() => setDownloadsOpen((current) => !current)}>
            <Download /> Download <ChevronDown className="download-chevron" />
          </Button>
          {downloadsOpen && canDownload && (
            <div id="report-downloads" className="download-popover">
              <Button variant="ghost" size="sm" className="justify-start" onClick={() => { downloadReport(run, false); setDownloadsOpen(false) }}><FileJson2 /> JSON report</Button>
              <Button variant="ghost" size="sm" className="justify-start" disabled={!run.scenarios.length} onClick={() => { downloadReport(run, true); setDownloadsOpen(false) }}><FileText /> Terminal report</Button>
            </div>
          )}
        </div>
      </div>
      <RunSummary run={run} scenarioCount={scenarioCount} />
      <AnimatePresence initial={false}>
        {run.message && <motion.div className="results-message" role={run.status === 'error' ? 'alert' : 'status'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <CircleAlert aria-hidden="true" /> {run.message}
        </motion.div>}
      </AnimatePresence>
      {run.rawReport ? (
        <Tabs key={run.id} defaultValue="report" className="results-content">
          <TabsList className="results-tabs [&_button]:min-h-8 [&_button]:text-xs" aria-label="Result view">
            <TabsTrigger value="report">Scenarios</TabsTrigger>
            <TabsTrigger value="json">JSON</TabsTrigger>
          </TabsList>
          <TabsContent value="report">{run.scenarios.length ? <ScenarioResults scenarios={run.scenarios} /> : <ResultEmpty status={run.status} hasKey={hasKey} />}</TabsContent>
          <TabsContent value="json"><pre className="code-preview">{formatRawReport(run.rawReport)}</pre></TabsContent>
        </Tabs>
      ) : <ResultEmpty status={run.status} hasKey={hasKey} />}
    </section>
  )
}
