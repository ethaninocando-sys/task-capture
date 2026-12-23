import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Status = 'pending' | 'approved' | 'rejected'

interface LessonProposal {
  id: string
  lesson: string
  reason: string | null
  status: Status
}

/** Database codes that mean "the table has not been created yet" (see supabase/lesson-proposals.sql). */
const TABLE_MISSING = new Set(['42P01', 'PGRST205'])

const button = 'min-h-10 rounded-lg px-4 text-sm font-medium disabled:opacity-50'

/** Lessons waiting for your answer. Shows nothing when there are none. */
export function LessonApprovals() {
  const [lessons, setLessons] = useState<LessonProposal[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('lesson_proposals')
      .select('id, lesson, reason, status')
      .is('handled_at', null)
      .order('created_at', { ascending: true })
    if (!err) {
      setError(null)
      setLessons(data as LessonProposal[])
    } else if (!TABLE_MISSING.has(err.code)) {
      setError(`Couldn't load lessons: ${err.message}`)
    }
  }, [])

  useEffect(() => {
    void load()
    const channel = supabase
      .channel('lesson-proposals-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lesson_proposals' }, () => void load())
      .subscribe()
    const onVisible = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      void supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load])

  async function answer(id: string, status: Status) {
    setBusy(id)
    const { data, error: err } = await supabase
      .from('lesson_proposals')
      .update({ status, decided_at: status === 'pending' ? null : new Date().toISOString() })
      .eq('id', id)
      .is('handled_at', null)
      .select('id')
    setBusy(null)
    if (err) {
      setError(`Couldn't save your answer: ${err.message}`)
      return
    }
    await load()
    if (data.length === 0) setError('Too late to change that one. Your first answer was already used.')
  }

  if (lessons.length === 0 && !error) return null
  const waiting = lessons.filter((l) => l.status === 'pending').length

  return (
    <section aria-labelledby="lessons-heading" className="mb-8">
      <div className="mb-2 flex items-baseline gap-2 px-1">
        <h2 id="lessons-heading" className="text-sm font-semibold">
          Lessons to approve
        </h2>
        <span className="text-sm text-muted">{waiting} waiting</span>
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-danger/40 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {lessons.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {lessons.map((l) => (
            <li key={l.id} className="p-4">
              <p className="text-sm break-words whitespace-pre-wrap">{l.lesson}</p>
              {l.reason && <p className="mt-1 text-xs break-words whitespace-pre-wrap text-muted">Why: {l.reason}</p>}
              {l.status === 'pending' ? (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={busy === l.id}
                    onClick={() => void answer(l.id, 'approved')}
                    className={`${button} bg-accent text-accent-text`}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busy === l.id}
                    onClick={() => void answer(l.id, 'rejected')}
                    className={`${button} border border-line hover:bg-surface-2`}
                  >
                    Don't approve
                  </button>
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-2 text-sm text-muted" role="status">
                  <span>{l.status === 'approved' ? 'Approved. Chief will save it soon.' : 'Not approved.'}</span>
                  <button
                    type="button"
                    disabled={busy === l.id}
                    onClick={() => void answer(l.id, 'pending')}
                    className="min-h-10 px-2 underline hover:text-text disabled:opacity-50"
                  >
                    Undo
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
