import { useCallback, useRef, useState } from 'react'
import { LampWatch } from './LampWatch'
import { LogBook } from './LogBook'
import { SignalHunt } from './SignalHunt'
import { lampTodayLabel, loadSessions, saveSessions } from './storage'
import type { Session } from './types'

type View = 'hunt' | 'lamp' | 'log'

const VIEWS: { id: View; label: string }[] = [
  { id: 'hunt', label: '信号猎手' },
  { id: 'lamp', label: '守灯' },
  { id: 'log', label: '记录' },
]

export function App() {
  const [view, setView] = useState<View>('hunt')
  const [sessions, setSessions] = useState<Session[]>(() => loadSessions())
  const sessionsRef = useRef(sessions)
  sessionsRef.current = sessions

  const save = useCallback((session: Session) => {
    const next = [session, ...sessionsRef.current].slice(0, 80)
    sessionsRef.current = next
    saveSessions(next)
    setSessions(next)
  }, [])

  const clear = useCallback(() => {
    setSessions([])
    saveSessions([])
  }, [])

  return (
    <div className="shell">
      <header className="top">
        <h1>聚光</h1>
        <nav className="nav" aria-label="训练">
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={view === item.id ? 'page' : undefined}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <p className="today">{lampTodayLabel(sessions)}</p>
      </header>
      <main className={view === 'log' ? 'stage scroll' : 'stage'}>
        {view === 'hunt' && <SignalHunt onSave={save} />}
        {view === 'lamp' && <LampWatch onSave={save} />}
        {view === 'log' && <LogBook sessions={sessions} onClear={clear} />}
      </main>
    </div>
  )
}
