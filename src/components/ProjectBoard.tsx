import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { PRIORITIES } from '../lib/options'
import type { Area, Priority, Project, Task } from '../lib/options'
import { supabase } from '../lib/supabase'

interface Props {
  projects: Project[]
  /** True when the projects table has not been created in the database yet. */
  missing: boolean
  error: string | null
  loaded: boolean
  tasks: Task[]
  areas: Area[]
  onProjectsChanged: () => void
  onTasksChanged: () => void
}

type Panel = 'rename' | 'priority' | 'next' | 'add' | 'context' | null

const inputClass =
  'min-h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm placeholder:text-muted focus:outline-2 focus:outline-offset-0 focus:outline-accent'
const smallButton =
  'min-h-8 rounded-full border border-line px-3 text-xs text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-accent'

export function ProjectBoard({ projects, missing, error, loaded, tasks, areas, onProjectsChanged, onTasksChanged }: Props) {
  const [adding, setAdding] = useState(false)
  const [showSomeday, setShowSomeday] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks])
  const areaName = (id: string | null) => areas.find((a) => a.id === id)?.name ?? null
  const active = projects.filter((p) => p.status === 'active')
  const someday = projects.filter((p) => p.status === 'someday')
  const openTasks = useMemo(() => tasks.filter((t) => !t.done), [tasks])

  async function patch(id: string, values: Partial<Project>): Promise<boolean> {
    const { error: err } = await supabase.from('projects').update(values).eq('id', id)
    if (err) {
      setActionError(`Couldn't save: ${err.message}`)
      return false
    }
    setActionError(null)
    onProjectsChanged()
    return true
  }

  async function addNextStep(project: Project, title: string, priority: Priority): Promise<boolean> {
    // The id is made here so the project can point at the new task straight away.
    const id = crypto.randomUUID()
    const { error: taskErr } = await supabase
      .from('tasks')
      .insert({ id, title, priority, kind: 'quick', area_id: project.area_id })
    if (taskErr) {
      setActionError(`Couldn't add the step: ${taskErr.message}`)
      return false
    }
    onTasksChanged()
    return patch(project.id, { next_task_id: id })
  }

  function card(p: Project) {
    return (
      <ProjectCard
        key={p.id}
        project={p}
        areaName={areaName(p.area_id)}
        nextTask={p.next_task_id ? taskById.get(p.next_task_id) : undefined}
        openTasks={openTasks}
        areaLabel={areaName}
        onPatch={patch}
        onAddNextStep={addNextStep}
      />
    )
  }

  return (
    <section aria-labelledby="projects-heading" className="mt-10">
      <div className="mb-2 flex items-baseline gap-2 px-1">
        <h2 id="projects-heading" className="text-sm font-semibold">
          Your projects
        </h2>
        {!missing && <span className="text-sm text-muted">{loaded ? `${active.length} active` : 'Loading…'}</span>}
        {!missing && (
          <button
            type="button"
            onClick={() => setAdding((a) => !a)}
            aria-expanded={adding}
            className="ml-auto min-h-8 rounded-full border border-dashed border-line px-3 text-xs text-muted hover:bg-surface-2 hover:text-text"
          >
            + Add project
          </button>
        )}
      </div>

      {missing && (
        <div className="rounded-2xl border border-dashed border-line px-5 py-6 text-sm">
          <p className="font-medium">Projects aren't set up yet.</p>
          <p className="mt-1 text-muted">
            In Supabase, open <b>SQL Editor → New query</b>, paste everything from <code>supabase/projects.sql</code>, click{' '}
            <b>Run</b>, then reload this page.
          </p>
        </div>
      )}

      {(error || actionError) && (
        <p role="alert" className="mb-3 rounded-lg border border-danger/40 px-3 py-2 text-sm text-danger">
          {error ?? actionError}
        </p>
      )}

      {adding && !missing && (
        <AddProjectForm
          areas={areas}
          onCancel={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            onProjectsChanged()
          }}
        />
      )}

      {!missing && loaded && !error && active.length === 0 && !adding && (
        <div className="rounded-2xl border border-dashed border-line px-6 py-10 text-center">
          <p className="font-medium">No active projects yet.</p>
          <p className="mt-1 text-sm text-muted">Add one with the button above.</p>
        </div>
      )}

      <ul className="flex flex-col gap-3">{active.map(card)}</ul>

      {someday.length > 0 && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowSomeday((s) => !s)}
            aria-expanded={showSomeday}
            className="flex w-full items-center gap-2 px-1 py-1 text-sm text-muted hover:text-text"
          >
            <svg viewBox="0 0 12 12" className={`size-3 transition-transform ${showSomeday ? 'rotate-90' : ''}`} aria-hidden>
              <path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Someday <span className="tabular-nums">({someday.length})</span>
          </button>
          {showSomeday && <ul className="mt-2 flex flex-col gap-3">{someday.map(card)}</ul>}
        </div>
      )}
    </section>
  )
}

function ProjectCard({
  project,
  areaName,
  nextTask,
  openTasks,
  areaLabel,
  onPatch,
  onAddNextStep,
}: {
  project: Project
  areaName: string | null
  nextTask: Task | undefined
  openTasks: Task[]
  areaLabel: (id: string | null) => string | null
  onPatch: (id: string, values: Partial<Project>) => Promise<boolean>
  onAddNextStep: (project: Project, title: string, priority: Priority) => Promise<boolean>
}) {
  const [panel, setPanel] = useState<Panel>(null)
  const [text, setText] = useState('')
  const [stepPriority, setStepPriority] = useState<Priority>('B')
  const [busy, setBusy] = useState(false)

  const hasNext = Boolean(nextTask && !nextTask.done)
  const needsNext = project.status === 'active' && !hasNext

  function toggle(next: Exclude<Panel, null>) {
    if (panel === next) {
      setPanel(null)
      return
    }
    setPanel(next)
    setText(
      next === 'rename'
        ? project.name
        : next === 'priority'
          ? (project.priority?.toString() ?? '')
          : next === 'context'
            ? (project.notes ?? '')
            : next === 'next'
              ? (hasNext && nextTask ? nextTask.id : '')
              : '',
    )
  }

  async function save(e?: FormEvent) {
    e?.preventDefault()
    if (busy) return
    setBusy(true)
    let ok = false
    if (panel === 'rename') {
      const name = text.trim()
      ok = name ? await onPatch(project.id, { name }) : false
    } else if (panel === 'priority') {
      const n = text.trim() === '' ? null : Number(text)
      ok = n === null || (Number.isInteger(n) && n >= 1 && n <= 99) ? await onPatch(project.id, { priority: n }) : false
    } else if (panel === 'next') {
      ok = await onPatch(project.id, { next_task_id: text || null })
    } else if (panel === 'add') {
      const title = text.trim()
      ok = title ? await onAddNextStep(project, title, stepPriority) : false
    } else if (panel === 'context') {
      ok = await onPatch(project.id, { notes: text.trim() || null })
    }
    setBusy(false)
    if (ok) setPanel(null)
  }

  return (
    <li
      className={`rounded-2xl border bg-surface p-4 ${needsNext ? 'border-danger/60' : 'border-line'}`}
      data-needs-next={needsNext ? 'true' : 'false'}
    >
      <div className="flex items-start gap-3">
        <span
          title="Priority number (lower is more important)"
          className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-text tabular-nums"
        >
          {project.priority ?? '–'}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] leading-snug font-semibold break-words">{project.name}</h3>
          <p className="mt-0.5 text-xs text-muted">
            <span className={areaName ? '' : 'italic'}>{areaName ?? 'No area'}</span>
            {project.status !== 'active' && <span> · {project.status}</span>}
          </p>
          {project.outcome && <p className="mt-2 text-[13px] text-muted">Done when: {project.outcome}</p>}
          {project.notes && panel !== 'context' && (
            <p className="mt-2 flex gap-1.5 text-[13px] text-muted">
              <span aria-hidden>📝</span>
              <span className="line-clamp-2">{project.notes}</span>
            </p>
          )}
          <p className={`mt-2 text-sm ${needsNext ? 'font-medium text-danger' : ''}`}>
            {hasNext && nextTask ? (
              <>
                <span className="text-muted">Next: </span>
                {nextTask.title}
                {areaLabel(nextTask.area_id) ? <span className="text-muted"> · {areaLabel(nextTask.area_id)}</span> : null}
              </>
            ) : project.status === 'active' ? (
              'No next step'
            ) : (
              <span className="text-muted">No next step</span>
            )}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-10">
        <button type="button" onClick={() => toggle('add')} aria-expanded={panel === 'add'} className={smallButton}>
          + Add next step
        </button>
        <button type="button" onClick={() => toggle('next')} aria-expanded={panel === 'next'} className={smallButton}>
          Change next step
        </button>
        <button type="button" onClick={() => toggle('priority')} aria-expanded={panel === 'priority'} className={smallButton}>
          Set priority
        </button>
        <button type="button" onClick={() => toggle('rename')} aria-expanded={panel === 'rename'} className={smallButton}>
          Rename
        </button>
        <button type="button" onClick={() => toggle('context')} aria-expanded={panel === 'context'} className={smallButton}>
          {project.notes ? 'Edit context' : 'Add context'}
        </button>
      </div>

      {panel && (
        <form onSubmit={save} className="mt-3 flex flex-col gap-2 pl-10">
          {panel === 'rename' && (
            <input
              autoFocus
              aria-label="Project name"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={120}
              className={inputClass}
            />
          )}
          {panel === 'priority' && (
            <input
              autoFocus
              aria-label="Priority number, 1 is the most important"
              inputMode="numeric"
              value={text}
              onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 2))}
              placeholder="1 to 99 (1 is the most important). Empty clears it."
              className={inputClass}
            />
          )}
          {panel === 'next' && (
            <select aria-label="Next step" value={text} onChange={(e) => setText(e.target.value)} className={inputClass}>
              <option value="">No next step</option>
              {openTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.priority} · {t.title.length > 70 ? `${t.title.slice(0, 70)}…` : t.title}
                </option>
              ))}
            </select>
          )}
          {panel === 'add' && (
            <>
              <input
                autoFocus
                aria-label="New next step"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="An action you could start in 10 minutes"
                className={inputClass}
              />
              <div role="radiogroup" aria-label="Priority of the new step" className="flex flex-wrap gap-1.5">
                {PRIORITIES.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    role="radio"
                    aria-checked={stepPriority === p.value}
                    onClick={() => setStepPriority(p.value)}
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs ${
                      stepPriority === p.value ? 'border-accent bg-accent text-accent-text' : 'border-line bg-surface'
                    }`}
                  >
                    <span className={`size-2 rounded-full ${p.dot}`} aria-hidden />
                    {p.value}
                  </button>
                ))}
              </div>
            </>
          )}
          {panel === 'context' && (
            <textarea
              autoFocus
              aria-label="Context for this project"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Anything I should know about this project"
              className="w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-sm placeholder:text-muted focus:outline-2 focus:outline-offset-0 focus:outline-accent"
            />
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-9 rounded-lg bg-accent px-4 text-sm font-medium text-accent-text disabled:opacity-60"
            >
              {busy ? 'Saving…' : panel === 'add' ? 'Add and set as next step' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => setPanel(null)}
              className="min-h-9 rounded-lg border border-line px-4 text-sm hover:bg-surface-2"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </li>
  )
}

function AddProjectForm({
  areas,
  onCancel,
  onSaved,
}: {
  areas: Area[]
  onCancel: () => void
  onSaved: () => void
}) {
  const [name, setName] = useState('')
  const [areaId, setAreaId] = useState('')
  const [outcome, setOutcome] = useState('')
  const [priority, setPriority] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || saving) return
    setSaving(true)
    setError(null)
    const { error: err } = await supabase.from('projects').insert({
      name: name.trim(),
      area_id: areaId || null,
      outcome: outcome.trim() || null,
      priority: priority ? Number(priority) : null,
    })
    setSaving(false)
    if (err) setError(`Couldn't save: ${err.message}`)
    else onSaved()
  }

  return (
    <form onSubmit={submit} className="mb-3 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <input
        autoFocus
        aria-label="Project name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={120}
        placeholder="Project name"
        className={inputClass}
      />
      <textarea
        aria-label="What done looks like"
        rows={2}
        value={outcome}
        onChange={(e) => setOutcome(e.target.value)}
        placeholder="What done looks like (optional)"
        className="w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-sm placeholder:text-muted focus:outline-2 focus:outline-offset-0 focus:outline-accent"
      />
      <div className="flex gap-2">
        <select aria-label="Area" value={areaId} onChange={(e) => setAreaId(e.target.value)} className={inputClass}>
          <option value="">No area</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <input
          aria-label="Priority number, 1 is the most important"
          inputMode="numeric"
          value={priority}
          onChange={(e) => setPriority(e.target.value.replace(/\D/g, '').slice(0, 2))}
          placeholder="Priority no."
          className={`${inputClass} max-w-32`}
        />
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving || !name.trim()}
          className="min-h-9 rounded-lg bg-accent px-4 text-sm font-medium text-accent-text disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Add project'}
        </button>
        <button type="button" onClick={onCancel} className="min-h-9 rounded-lg border border-line px-4 text-sm hover:bg-surface-2">
          Cancel
        </button>
      </div>
    </form>
  )
}
