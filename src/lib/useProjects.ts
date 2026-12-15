import { useCallback, useEffect, useState } from 'react'
import type { Project } from './options'
import { supabase } from './supabase'

/** Database codes that mean "the projects table has not been created yet" (see supabase/projects.sql). */
const TABLE_MISSING = new Set(['42P01', 'PGRST205'])

/** Loads your projects and keeps them fresh when they change on another device. */
export function useProjects() {
  const [projects, setProjects] = useState<Project[]>([])
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('projects')
      .select('*')
      .order('priority', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true })
    if (err) {
      if (err.code && TABLE_MISSING.has(err.code)) {
        setMissing(true)
        setError(null)
      } else {
        setError(`Couldn't load projects: ${err.message}`)
      }
    } else {
      setMissing(false)
      setError(null)
      setProjects(data as Project[])
    }
    setLoaded(true)
  }, [])

  useEffect(() => {
    void load()
    const channel = supabase
      .channel('projects-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () => void load())
      .subscribe()
    const onVisible = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      void supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load])

  return { projects, missing, error, loaded, reload: load }
}
