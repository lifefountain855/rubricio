import { useId, useRef, useState } from 'react'
import { CodeXml, FileCode2, Eye, EyeOff, KeyRound, Plus, Trash2, Upload } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { fileNameFor, newQuestion, questionTypes, totalPoints } from '@/lib/rubric'

function Field({ label, value, onChange, hint, multiline, className, ...props }) {
  const id = useId()
  const Control = multiline ? Textarea : Input
  return (
    <div className="field">
      <Label htmlFor={id}>{label}</Label>
      <Control
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={className}
        {...props}
      />
      {hint && <span id={`${id}-hint`} className="field-hint">{hint}</span>}
    </div>
  )
}

function Toggle({ label, hint, checked, onChange }) {
  const id = useId()
  return (
    <div className="toggle-row">
      <div><Label htmlFor={id}>{label}</Label><p id={`${id}-hint`} className="field-hint">{hint}</p></div>
      <Switch id={id} aria-describedby={`${id}-hint`} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

function CriteriaEditor({ question, onChange }) {
  if (question.type === 'noul') {
    return (
      <div className="field-grid">
        <Field label="Yes criterion" value={question.yes} onChange={(yes) => onChange({ yes })} placeholder="Optional" multiline />
        <Field label="No criterion" value={question.no} onChange={(no) => onChange({ no })} placeholder="Optional" multiline />
      </div>
    )
  }

  const isScore = question.type === 'score'
  const field = isScore ? 'levels' : 'choices'
  const criteria = question[field]
  function update(index, value) {
    onChange({ [field]: criteria.map((item, position) => position === index ? value : item) })
  }

  return (
    <div className="field">
      <div className="criteria-heading">
        <span className="text-sm font-semibold">{isScore ? 'Score levels' : 'Answer options'}</span>
        <Button variant="ghost" size="sm" disabled={criteria.length >= (isScore ? 10 : 255)} onClick={() => onChange({ [field]: [...criteria, isScore ? '' : { name: '', description: '' }] })}>
          <Plus /> {isScore ? 'Add level' : 'Add option'}
        </Button>
      </div>
      {criteria.map((item, index) => (
        <div className="criteria-row" key={index}>
          <span className="criteria-number" aria-hidden="true">{isScore ? index : index + 1}</span>
          {isScore ? (
            <Textarea rows={1} className="min-h-10" aria-label={`Score level ${index}`} value={item} onChange={(event) => update(index, event.target.value)} placeholder="Describe this level" />
          ) : (
            <div className="grid w-full gap-2 sm:grid-cols-2">
              <Input aria-label={`Option ${index + 1} name`} value={item.name} onChange={(event) => update(index, { ...item, name: event.target.value })} placeholder="Option name" />
              <Input aria-label={`Option ${index + 1} description`} value={item.description} onChange={(event) => update(index, { ...item, description: event.target.value })} placeholder="Description (optional)" />
            </div>
          )}
          <Button aria-label={`Remove ${isScore ? `score level ${index}` : `option ${index + 1}`}`} variant="ghost" size="icon" disabled={criteria.length <= (isScore ? 2 : 1)} onClick={() => onChange({ [field]: criteria.filter((_, position) => position !== index) })}>
            <Trash2 />
          </Button>
        </div>
      ))}
    </div>
  )
}

function QuestionFields({ question, onChange, onRemove }) {
  const typeId = useId()
  const isScore = question.type === 'score'
  return (
    <div className="question-fields">
      <div className="field-grid">
        <Field label="Question title" value={question.title} onChange={(title) => onChange({ title })} placeholder="e.g. accuracy" />
        <div className="field">
          <Label htmlFor={typeId}>Question type</Label>
          <NativeSelect id={typeId} value={question.type} onChange={(event) => onChange({ type: event.target.value })}>
            {Object.entries(questionTypes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </NativeSelect>
        </div>
      </div>
      <Field label="Instructions" value={question.instructions} onChange={(instructions) => onChange({ instructions })} multiline rows={2} />
      <div className={isScore ? 'field-grid' : 'field'}>
        {isScore && <Field label="Points" type="number" min="0" step="any" value={question.points} onChange={(points) => onChange({ points })} />}
        <Field
          label={isScore ? 'Score tolerance' : question.type === 'choice' ? 'Confidence tolerance' : 'Yes threshold'}
          type="number" min="0" max="1" step="any" value={question.tolerance}
          onChange={(tolerance) => onChange({ tolerance })} placeholder="Use global tolerance"
        />
      </div>
      <CriteriaEditor question={question} onChange={onChange} />
      {!isScore && <p className="field-hint">{questionTypes[question.type]} answers appear in results without contributing points.</p>}
      <Button className="justify-self-start text-destructive hover:text-destructive" variant="ghost" size="sm" onClick={onRemove}>
        <Trash2 /> Remove question
      </Button>
    </div>
  )
}

export function RubricEditor({ questions, setQuestions }) {
  const [openQuestions, setOpenQuestions] = useState([])
  const addButton = useRef(null)
  function addQuestion() {
    const question = newQuestion()
    setQuestions((current) => [...current, question])
    setOpenQuestions((current) => [...current, question.id])
    requestAnimationFrame(() => document.getElementById(question.id)?.scrollIntoView?.({ block: 'nearest' }))
  }
  function removeQuestion(id) {
    setQuestions((current) => current.filter((question) => question.id !== id))
    setOpenQuestions((current) => current.filter((openId) => openId !== id))
    addButton.current?.focus()
  }

  return (
    <>
      <div className="editor-section-heading">
        <div><h2>Rubric questions</h2><p>{questions.length} {questions.length === 1 ? 'question' : 'questions'} <span aria-hidden="true"> / </span> {totalPoints(questions)} points per scenario</p></div>
        <Button ref={addButton} variant="soft" size="sm" onClick={addQuestion}><Plus /> Add question</Button>
      </div>
      <Accordion type="multiple" value={openQuestions} onValueChange={setOpenQuestions} className="question-list">
        {questions.map((question, index) => (
          <AccordionItem className="question-card" id={question.id} value={question.id} key={question.id}>
            <AccordionTrigger className="question-trigger">
              <span className="question-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <span className="question-summary">
                <span className="question-title">{question.title.trim() || 'Untitled question'}</span>
                <span className="question-instructions">{question.instructions || 'Add instructions'}</span>
              </span>
              <span className="question-tag">{questionTypes[question.type]}</span>
              {question.type === 'score' && <span className="question-points">{question.points || 0} pts</span>}
            </AccordionTrigger>
            <AccordionContent className="border-t border-border">
              <QuestionFields
                question={question}
                onChange={(changes) => setQuestions((current) => current.map((item) => item.id === question.id ? { ...item, ...changes } : item))}
                onRemove={() => removeQuestion(question.id)}
              />
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      {questions.length === 0 && <p className="blank-editor">Add a question to build your rubric.</p>}
    </>
  )
}

export function SourceSummary({ file, bundled, count, loading }) {
  return (
    <>
      <span className="source-icon"><FileCode2 aria-hidden="true" /></span>
      <span className="source-copy">
        <strong>{file?.name ?? 'No scenario file'}</strong>
        <span>{loading ? 'Reading file…' : `${count} ${count === 1 ? 'scenario' : 'scenarios'}${bundled ? ' from the bundled example' : ''}`}</span>
      </span>
    </>
  )
}

export function InputEditor({ settings, updateSettings, files, file, bundled, source, scenarios, discardedContent, onFiles, onExample }) {
  const fileInput = useRef(null)

  return (
    <>
      <div className="editor-section-heading">
        <div><h2>Scenario input</h2><p>Choose a file to split into scenarios.</p></div>
      </div>
      <div className="source-picker">
        <div className="source-row"><SourceSummary file={file} bundled={bundled} count={scenarios.length} loading={source.loading} /></div>
        <Input ref={fileInput} type="file" multiple aria-label="Upload scenario files" className="sr-only" tabIndex={-1} onChange={(event) => {
          if (event.target.files.length) onFiles(Array.from(event.target.files))
          event.target.value = ''
        }} />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => fileInput.current.click()}><Upload /> Choose files</Button>
          <Button variant="ghost" size="sm" onClick={onExample}><CodeXml /> Use example</Button>
        </div>
        {files.length > 1 && <p className="field-hint">{files.length} files selected. The pattern and index select <code>{fileNameFor(settings)}</code>.</p>}
        {source.error && <p className="text-sm text-destructive" role="alert">{source.error}</p>}
      </div>
      <div className="field-grid input-settings">
        <Field label="File name pattern" value={settings.fileFormat} onChange={(fileFormat) => updateSettings({ fileFormat })} hint="*** is replaced by the index." />
        <Field label="File index" type="number" step="1" value={settings.defaultIndex} onChange={(defaultIndex) => updateSettings({ defaultIndex })} />
        <Field label="File encoding" value={settings.fileEncoding} onChange={(fileEncoding) => updateSettings({ fileEncoding })} />
        <Field label="Scenario delimiter" value={settings.delimiter} onChange={(delimiter) => updateSettings({ delimiter })} multiline className="min-h-10" rows={1} />
      </div>
      <Toggle label="Discard the last segment" hint={discardedContent ? 'The final segment contains text and is excluded.' : 'Use for files that end with a delimiter.'} checked={settings.popLast} onChange={(popLast) => updateSettings({ popLast })} />
      {scenarios.length > 0 && <details className="file-preview"><summary>Preview first scenario</summary><pre>{scenarios[0]}</pre></details>}
    </>
  )
}

export function SettingsEditor({ settings, updateSettings, apiKey, setApiKey }) {
  const [visible, setVisible] = useState(false)

  return (
    <>
      <div className="editor-section-heading">
        <div><h2>Run settings</h2><p>Set up your TypeSafe connection and evaluation.</p></div>
      </div>
      <div className="field settings-key">
        <Label htmlFor="api-key"><KeyRound aria-hidden="true" className="mr-1 inline size-3.5" /> TypeSafe API key</Label>
        <div className="relative">
          <Input
            id="api-key" type={visible ? 'text' : 'password'} value={apiKey} onChange={(event) => setApiKey(event.target.value)}
            placeholder="Enter your API key" className="pr-11" autoComplete="off" spellCheck={false} aria-describedby="api-key-hint"
          />
          <Button aria-label={visible ? 'Hide API key' : 'Show API key'} aria-controls="api-key" aria-pressed={visible} variant="ghost" size="icon" className="absolute right-1 top-1" onClick={() => setVisible((current) => !current)}>
            {visible ? <EyeOff /> : <Eye />}
          </Button>
        </div>
        <p id="api-key-hint" className="field-hint">Your key clears when you reload or close this tab.</p>
      </div>
      <div className="field-grid input-settings">
        <Field label="Jev model" value={settings.model} onChange={(model) => updateSettings({ model })} />
        <Field label="Global confidence tolerance" type="number" min="0" max="1" step="any" value={settings.tolerance} onChange={(tolerance) => updateSettings({ tolerance })} />
      </div>
      <Toggle label="Test mode" hint="Evaluate only the first scenario." checked={settings.testing} onChange={(testing) => updateSettings({ testing })} />
    </>
  )
}
