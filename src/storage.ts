import type { Session } from './types'

const KEY = 'juguang.sessions.v1'

export function loadSessions(): Session[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    return data.filter(
      (item): item is Session =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as Session).id === 'string' &&
        ((item as Session).mode === 'hunt' || (item as Session).mode === 'lamp'),
    )
  } catch {
    return []
  }
}

export function saveSessions(sessions: Session[]) {
  localStorage.setItem(KEY, JSON.stringify(sessions.slice(0, 80)))
}

function startOfToday(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
}

export function lampTodayLabel(sessions: Session[], now = new Date()) {
  const start = startOfToday(now)
  const seconds = sessions
    .filter((session) => session.mode === 'lamp' && session.at >= start)
    .reduce((sum, session) => sum + session.seconds, 0)
  if (seconds >= 60) return `守灯 ${Math.floor(seconds / 60)} 分钟`
  if (seconds > 0) return `守灯 ${seconds} 秒`
  return '守灯 0 分钟'
}

export function summarizeToday(sessions: Session[], now = new Date()) {
  const start = startOfToday(now)
  const today = sessions.filter((session) => session.at >= start)
  if (!today.length) return '今天还没有记录。打完一轮，就会留在这台浏览器里。'

  const lampSeconds = today
    .filter((session) => session.mode === 'lamp')
    .reduce((sum, session) => sum + session.seconds, 0)
  const hits = today.reduce((sum, session) => sum + (session.mode === 'hunt' ? session.hits ?? 0 : 0), 0)
  const attempts = today.reduce(
    (sum, session) => sum + (session.mode === 'hunt' ? session.attempts ?? 0 : 0),
    0,
  )

  const parts: string[] = []
  if (lampSeconds >= 60) parts.push(`守住 ${Math.round(lampSeconds / 60)} 分钟`)
  else if (lampSeconds > 0) parts.push(`守住 ${lampSeconds} 秒`)
  if (attempts > 0) parts.push(`猎手准确率 ${Math.round((hits / attempts) * 100)}%`)
  if (!parts.length) return '今天还没有记下一局训练。'
  return `今天${parts.join('，')}。`
}

export function formatSpan(seconds: number) {
  const safe = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(safe / 60)
  const remain = safe % 60
  if (minutes <= 0) return `${remain} 秒`
  if (remain === 0) return `${minutes} 分钟`
  return `${minutes} 分 ${remain} 秒`
}
