import { useEffect, useRef, useState } from 'react'
import { formatSpan } from './storage'
import type { Session } from './types'

const PLANS = [
  { id: 'warm', label: '60 秒热身', seconds: 60, height: '22%' },
  { id: 'five', label: '5 分钟', seconds: 300, height: '42%' },
  { id: 'fifteen', label: '15 分钟', seconds: 900, height: '68%' },
  { id: 'twentyfive', label: '25 分钟', seconds: 1500, height: '100%' },
]

const SLIPS = [
  { title: '微信', body: '小组作业群有 28 条新消息' },
  { title: '短视频', body: '再看一条就回去写' },
  { title: '外卖', body: '你的订单已放在门口' },
  { title: '浏览器', body: '一篇写着五分钟就能读完的文章' },
  { title: '日历', body: '今晚还有一件没做完的事' },
  { title: '同学', body: '在吗，这题你看了吗' },
]

type Slip = (typeof SLIPS)[number]

type Live = {
  planSeconds: number
  startedAt: number
  endAt: number
  resisted: number
  grabbed: number
  saved: boolean
  nextSlipAt: number
  slip: Slip | null
  slipUntil: number
  status: string
  lastTitle: string
}

function gap(planSeconds: number, first: boolean) {
  if (planSeconds <= 60) return (first ? 4 : 8 + Math.random() * 5) * 1000
  return (first ? 16 : 24 + Math.random() * 18) * 1000
}

function nextSlip(lastTitle: string) {
  const pool = SLIPS.filter((slip) => slip.title !== lastTitle)
  return pool[Math.floor(Math.random() * pool.length)]
}

export function LampWatch({ onSave }: { onSave: (session: Session) => void }) {
  const onSaveRef = useRef(onSave)
  onSaveRef.current = onSave
  const liveRef = useRef<Live | null>(null)
  const [screen, setScreen] = useState<'pick' | 'run' | 'done'>('pick')
  const [tick, setTick] = useState(0)
  const [summary, setSummary] = useState<Session | null>(null)

  useEffect(() => {
    return () => {
      const live = liveRef.current
      if (!live || live.saved) return
      const kept = Math.max(0, Math.round((Date.now() - live.startedAt) / 1000))
      if (kept < 5) return
      live.saved = true
      onSaveRef.current(toSession(live, kept))
    }
  }, [])

  useEffect(() => {
    if (screen !== 'run') return
    const id = window.setInterval(() => {
      const live = liveRef.current
      if (!live || live.saved) return
      const now = Date.now()
      if (live.slip && now >= live.slipUntil) {
        live.slip = null
        live.resisted += 1
        live.status = '放下了。'
        live.nextSlipAt = now + gap(live.planSeconds, false)
      }
      const remain = live.endAt - now
      if (!live.slip && now >= live.nextSlipAt && remain > 6000) {
        const slip = nextSlip(live.lastTitle)
        live.slip = slip
        live.lastTitle = slip.title
        live.slipUntil = now + 4500
        live.status = ''
      }
      if (remain <= 0) finish(live)
      setTick(now)
    }, 200)
    return () => window.clearInterval(id)
  }, [screen])

  function finish(live: Live) {
    if (live.saved) return
    live.saved = true
    const kept = Math.max(0, Math.min(live.planSeconds, Math.round((Date.now() - live.startedAt) / 1000)))
    const session = toSession(live, kept)
    setSummary(session)
    if (kept > 0) onSaveRef.current(session)
    setScreen('done')
  }

  function start(seconds: number) {
    const now = Date.now()
    liveRef.current = {
      planSeconds: seconds,
      startedAt: now,
      endAt: now + seconds * 1000,
      resisted: 0,
      grabbed: 0,
      saved: false,
      nextSlipAt: now + gap(seconds, true),
      slip: null,
      slipUntil: 0,
      status: '弹出的事情先放着。',
      lastTitle: '',
    }
    setSummary(null)
    setScreen('run')
    setTick(now)
  }

  function grab() {
    const live = liveRef.current
    if (!live?.slip) return
    live.slip = null
    live.grabbed += 1
    live.status = '点开了。这一下记成被带走。'
    live.nextSlipAt = Date.now() + gap(live.planSeconds, false)
    setTick(Date.now())
  }

  if (screen === 'pick') {
    return (
      <div className="plans">
        <p className="plans-lead">选一段你愿意守住的时间。</p>
        {PLANS.map((plan) => (
          <button key={plan.id} type="button" className="plan" onClick={() => start(plan.seconds)}>
            <span className="plan-col" style={{ height: plan.height }}>
              <span>{plan.label}</span>
            </span>
          </button>
        ))}
      </div>
    )
  }

  const live = liveRef.current
  if (screen === 'done' && summary) {
    return (
      <div className="bench done-bench">
        <p className="plans-lead">
          守住了 {formatSpan(summary.seconds)}
          {summary.plannedSeconds && summary.seconds < summary.plannedSeconds
            ? `，这场原本是 ${formatSpan(summary.plannedSeconds)}。`
            : '。'}
        </p>
        <p className="bench-copy">
          挡住 {summary.resisted ?? 0} 次弹出，点开 {summary.grabbed ?? 0} 次。已记在这台设备上。
        </p>
        <button type="button" className="primary" onClick={() => setScreen('pick')}>
          再守一段
        </button>
      </div>
    )
  }

  if (!live) return null
  const remain = Math.max(0, live.endAt - Date.now())
  const totalMs = live.planSeconds * 1000
  const lit = Math.round((remain / totalMs) * 24)
  const clock = formatClock(remain)
  void tick

  return (
    <div className="bench">
      <div className="fuse" aria-hidden="true">
        {Array.from({ length: 24 }, (_, index) => (
          <span key={index} className={index < lit ? 'seg on' : 'seg'} />
        ))}
      </div>
      <div className="bench-main">
        <p className="clock lamp-clock">
          <strong>{clock}</strong>
          <span>
            挡住 {live.resisted} · 被带走 {live.grabbed}
          </span>
        </p>
        <p className="bench-copy">{live.status}</p>
        <button type="button" className="ghost" onClick={() => finish(live)}>
          结束并记下
        </button>
        {live.slip && (
          <button type="button" className="slip" onClick={grab}>
            <strong>{live.slip.title}</strong>
            <span>{live.slip.body}</span>
            <em>点开算被带走，放着不管就是守住</em>
          </button>
        )}
      </div>
    </div>
  )
}

function toSession(live: Live, seconds: number): Session {
  return {
    id: crypto.randomUUID(),
    mode: 'lamp',
    at: live.startedAt,
    seconds,
    resisted: live.resisted,
    grabbed: live.grabbed,
    plannedSeconds: live.planSeconds,
  }
}

function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}
