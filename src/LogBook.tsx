import { useState } from 'react'
import { formatSpan, summarizeToday } from './storage'
import type { Session } from './types'

export function LogBook({ sessions, onClear }: { sessions: Session[]; onClear: () => void }) {
  const [armed, setArmed] = useState(false)

  return (
    <section className="book">
      <h2>记录</h2>
      <p className="today-line">{summarizeToday(sessions)}</p>
      {sessions.length === 0 ? (
        <p className="bench-copy">信号猎手和守灯的结果都会按时间排在这里。</p>
      ) : (
        <ol className="entries">
          {sessions.map((session) => (
            <li key={session.id}>
              <p>{describe(session)}</p>
              <time dateTime={new Date(session.at).toISOString()}>
                {new Date(session.at).toLocaleString('zh-CN', {
                  month: 'numeric',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
            </li>
          ))}
        </ol>
      )}
      {sessions.length > 0 && (
        <div className="clear-row">
          <button
            type="button"
            className="ghost"
            onClick={() => {
              if (!armed) {
                setArmed(true)
                return
              }
              onClear()
              setArmed(false)
            }}
          >
            {armed ? '再点一次，清空这台设备上的记录' : '清空记录'}
          </button>
          {armed && (
            <button type="button" className="ghost" onClick={() => setArmed(false)}>
              取消
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function formatLag(ms: number) {
  if (ms >= 1000) return `，发现用时 ${Math.round(ms / 1000)} 秒`
  return `，发现用时 ${ms} 毫秒`
}

function describe(session: Session) {
  if (session.mode === 'hunt') {
    const attempts = session.attempts ?? 0
    const hits = session.hits ?? 0
    const accuracy = attempts === 0 ? 0 : Math.round((hits / attempts) * 100)
    const reaction = session.medianMs != null ? formatLag(session.medianMs) : ''
    return `信号猎手 · 准确率 ${accuracy}% · 连击 ${session.bestCombo ?? 0}${reaction}`
  }
  return `守灯 · 守住 ${formatSpan(session.seconds)} · 挡住 ${session.resisted ?? 0} 次 · 点开 ${session.grabbed ?? 0} 次`
}
