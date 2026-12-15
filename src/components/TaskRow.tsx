import { useState } from 'react'
import type { FormEvent } from 'react'
import { describeDeadline } from '../lib/dates'
import { longDate, parseQuickDeadline } from '../lib/deadline'
import { KINDS, PRIORITIES, labelFor } from '../lib/options'
import type { Priority, Task } from '../lib/options'

interface Props {
  task: Task
  /** The task's area name, or null when it has none. */
  areaName: string | null
  onToggle: (task: Task) => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
  /** "Close it": the button is passed so the confetti can start from it. */
  onClose: (task: Task, button: HTMLElement) => void
  onSetPriority: (task: Task, priority: Priority) => void
  onSetDeadline: (task: Task, deadline: string | null) => void
}

const toneClass = {
  overdue: 'text-danger font-medium',
  today: 'text-warn font-medium',
  soon: 'text-text',
  later: 'text-muted',
} as const

const smallButton =
  'min-h-8 rounded-full border border-line px-3 text-xs text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-accent'

export function TaskRow({ task, areaName, onToggle, onEdit, onDelete, onClose, onSetPriority, onSetDeadline }: Props) {
  const due = task.deadline ? describeDeadline(task.deadline) : null
  const [panel, setPanel] = useState<'priority' | 'deadline' | null>(null)
  const [deadlineText, setDeadlineText] = useState('')

  const parsed = parseQuickDeadline(deadlineText)

  function saveDeadline(e: FormEvent) {
    e.preventDefault()
    if (!parsed) return
    onSetDeadline(task, parsed)
    setPanel(null)
  }

  return (
    <li className="group px-4 py-3">
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={task.done}
          aria-label={task.done ? `Mark "${task.title}" not done` : `Mark "${task.title}" done`}
          onClick={() => onToggle(task)}
          className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
            task.done ? 'border-accent bg-accent text-accent-text' : 'border-muted/60 hover:border-text'
          }`}
        >
          {task.done && (
            <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
              <path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>

        {/* Click the task to edit it. */}
        <button
          type="button"
          onClick={() => onEdit(task)}
          title="Edit task"
          className="-mx-1.5 -my-1 min-w-0 flex-1 cursor-pointer rounded-md px-1.5 py-1 text-left hover:bg-surface-2/60 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className={`block text-[15px] leading-snug break-words whitespace-pre-wrap ${task.done ? 'text-muted line-through' : ''}`}>
            {task.title}
          </span>
          {task.notes && (
            <span className="mt-1 flex min-w-0 items-baseline gap-1.5 text-[13px] text-muted">
              <span aria-hidden>📝</span>
              <span className="sr-only">Note:</span>
              <span className="truncate">{task.notes.trim().split('\n')[0]}</span>
            </span>
          )}
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            <span className={areaName ? '' : 'italic'}>{areaName ?? 'No area'}</span>
            <span aria-hidden>·</span>
            <span>{labelFor(KINDS, task.kind)}</span>
            {due && !task.done && (
              <>
                <span aria-hidden>·</span>
                <span className={toneClass[due.tone]}>{due.label}</span>
              </>
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onDelete(task)}
          aria-label={`Delete "${task.title}"`}
          className="shrink-0 rounded-md p-1 text-muted opacity-60 hover:bg-surface-2 hover:text-danger hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
        >
          <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {!task.done && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-8">
          <button
            type="button"
            onClick={(e) => onClose(task, e.currentTarget)}
            className="min-h-8 rounded-full bg-accent px-3 text-xs font-medium text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Close it
          </button>
          <button
            type="button"
            aria-expanded={panel === 'priority'}
            onClick={() => setPanel(panel === 'priority' ? null : 'priority')}
            className={smallButton}
          >
            Change priority
          </button>
          <button
            type="button"
            aria-expanded={panel === 'deadline'}
            onClick={() => {
              setDeadlineText('')
              setPanel(panel === 'deadline' ? null : 'deadline')
            }}
            className={smallButton}
          >
            Add new deadline
          </button>
        </div>
      )}

      {!task.done && panel === 'priority' && (
        <div role="radiogroup" aria-label="New priority" className="mt-2 flex flex-wrap gap-1.5 pl-8">
          {PRIORITIES.map((p) => (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={task.priority === p.value}
              onClick={() => {
                if (p.value !== task.priority) onSetPriority(task, p.value)
                setPanel(null)
              }}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors ${
                task.priority === p.value ? 'border-accent bg-accent text-accent-text' : 'border-line bg-surface hover:bg-surface-2'
              }`}
            >
              <span className={`size-2 rounded-full ${p.dot}`} aria-hidden />
              <span className="font-semibold">{p.value}</span>
              <span>{p.label}</span>
            </button>
          ))}
        </div>
      )}

      {!task.done && panel === 'deadline' && (
        <form onSubmit={saveDeadline} className="mt-2 flex flex-col gap-2 pl-8">
          <input
            autoFocus
            aria-label="New deadline: type 28 for the next 28th, or 28-12 for 28 December"
            value={deadlineText}
            onChange={(e) => setDeadlineText(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setPanel(null)}
            placeholder="28 (next 28th) or 28-12 (28 Dec)"
            className="min-h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm placeholder:text-muted focus:outline-2 focus:outline-offset-0 focus:outline-accent"
          />
          <p className={`text-xs ${deadlineText.trim() && !parsed ? 'text-danger' : 'text-muted'}`} aria-live="polite">
            {!deadlineText.trim()
              ? task.deadline
                ? `Now: ${longDate(task.deadline)}`
                : 'No deadline yet'
              : parsed
                ? longDate(parsed)
                : 'Not a date. Try 28 or 28-12.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={!parsed}
              className="min-h-9 rounded-lg bg-accent px-4 text-sm font-medium text-accent-text disabled:opacity-50"
            >
              Save deadline
            </button>
            {task.deadline && (
              <button
                type="button"
                onClick={() => {
                  onSetDeadline(task, null)
                  setPanel(null)
                }}
                className="min-h-9 rounded-lg border border-line px-4 text-sm hover:bg-surface-2"
              >
                Remove deadline
              </button>
            )}
            <button type="button" onClick={() => setPanel(null)} className="min-h-9 rounded-lg px-3 text-sm text-muted underline">
              Cancel
            </button>
          </div>
        </form>
      )}
    </li>
  )
}
