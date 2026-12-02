import { useEffect, useRef, useState } from 'react'
import type { Session } from './types'

const TONES = ['lime', 'amber', 'coral', 'mist'] as const
const SHAPES = ['diamond', 'circle', 'square', 'triangle'] as const
type Tone = (typeof TONES)[number]
type Shape = (typeof SHAPES)[number]

const TONE_NAME: Record<Tone, string> = {
  lime: '荧绿',
  amber: '琥珀',
  coral: '珊瑚',
  mist: '雾白',
}
const SHAPE_NAME: Record<Shape, string> = {
  diamond: '菱形',
  circle: '圆形',
  square: '方形',
  triangle: '三角',
}
const TONE_HEX: Record<Tone, string> = {
  lime: '#d6ff4a',
  amber: '#ffc14a',
  coral: '#ff5c36',
  mist: '#d7e6d1',
}

const ROUND_MS = 45_000
const READY_MS = 3_000

type Mark = {
  id: number
  tone: Tone
  shape: Shape
  x: number
  y: number
  vx: number
  vy: number
  r: number
  flash: number
  born: number
}

type Particle = { x: number; y: number; r: number; life: number; ok: boolean }

type RT = {
  w: number
  h: number
  dpr: number
  phase: 'ready' | 'play' | 'done'
  rule: { tone: Tone; shape: Shape }
  marks: Mark[]
  particles: Particle[]
  nextId: number
  readyLeft: number
  left: number
  hits: number
  misses: number
  combo: number
  bestCombo: number
  reactions: number[]
  reduced: boolean
  saved: boolean
  started: boolean
}

type Hud = {
  phase: RT['phase']
  tone: Tone
  shape: Shape
  seconds: number
  combo: number
  hits: number
  misses: number
  bestCombo: number
  medianMs?: number
  count: number
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function other<T>(arr: readonly T[], current: T): T {
  return pick(arr.filter((item) => item !== current))
}

function makeRule() {
  return { tone: pick(TONES), shape: pick(SHAPES) }
}

function isTarget(mark: Mark, rule: RT['rule']) {
  return mark.tone === rule.tone && mark.shape === rule.shape
}

function place(mark: Mark, w: number, h: number) {
  const pad = 28
  const top = 92
  const x1 = Math.max(pad + 20, w - pad)
  const y0 = Math.min(top, Math.max(20, h / 3))
  const y1 = Math.max(y0 + 20, h - pad)
  mark.x = pad + Math.random() * (x1 - pad)
  mark.y = y0 + Math.random() * (y1 - y0)
}

function markRadius(rt: RT) {
  return Math.max(22, Math.min(34, rt.w / 48))
}

function rollMark(rt: RT, forceTarget: boolean): Mark {
  const tone = forceTarget || Math.random() < 0.42 ? rt.rule.tone : other(TONES, rt.rule.tone)
  let shape: Shape
  if (forceTarget) shape = rt.rule.shape
  else if (tone === rt.rule.tone) shape = other(SHAPES, rt.rule.shape)
  else shape = Math.random() < 0.55 ? rt.rule.shape : other(SHAPES, rt.rule.shape)

  const speed = 52 + Math.random() * 74
  const angle = Math.random() * Math.PI * 2
  const mark: Mark = {
    id: rt.nextId++,
    tone,
    shape,
    x: 0,
    y: 0,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: markRadius(rt),
    flash: 0,
    born: performance.now(),
  }
  place(mark, rt.w || 800, rt.h || 600)
  return mark
}

function seed(rt: RT) {
  const count = rt.w > 1500 ? 16 : rt.w > 1000 ? 12 : 9
  const targets = rt.w > 1200 ? 3 : 2
  rt.marks = Array.from({ length: count }, (_, index) => rollMark(rt, index < targets))
}

function startRound(rt: RT) {
  rt.phase = 'ready'
  rt.rule = makeRule()
  rt.hits = 0
  rt.misses = 0
  rt.combo = 0
  rt.bestCombo = 0
  rt.reactions = []
  rt.particles = []
  rt.saved = false
  rt.readyLeft = READY_MS
  rt.left = ROUND_MS
  rt.started = true
  seed(rt)
}

function retarget(rt: RT, mark: Mark) {
  const others = rt.marks.some((item) => item !== mark && isTarget(item, rt.rule))
  const next = rollMark(rt, !others || Math.random() < 0.34)
  mark.tone = next.tone
  mark.shape = next.shape
  mark.vx = next.vx
  mark.vy = next.vy
  mark.born = performance.now()
  mark.flash = 0
  place(mark, rt.w, rt.h)
  if (!rt.marks.some((item) => isTarget(item, rt.rule))) {
    mark.tone = rt.rule.tone
    mark.shape = rt.rule.shape
  }
}

function drawShape(ctx: CanvasRenderingContext2D, shape: Shape, x: number, y: number, r: number) {
  ctx.beginPath()
  if (shape === 'circle') {
    ctx.arc(x, y, r, 0, Math.PI * 2)
  } else if (shape === 'square') {
    ctx.rect(x - r * 0.86, y - r * 0.86, r * 1.72, r * 1.72)
  } else if (shape === 'diamond') {
    ctx.moveTo(x, y - r * 1.2)
    ctx.lineTo(x + r * 0.92, y)
    ctx.lineTo(x, y + r * 1.2)
    ctx.lineTo(x - r * 0.92, y)
    ctx.closePath()
  } else {
    ctx.moveTo(x, y - r * 1.12)
    ctx.lineTo(x + r, y + r * 0.86)
    ctx.lineTo(x - r, y + r * 0.86)
    ctx.closePath()
  }
}

function draw(ctx: CanvasRenderingContext2D, rt: RT) {
  const { w, h, dpr } = rt
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#10140c'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#24301c'
  for (let y = 18; y < h; y += 28) {
    for (let x = 14; x < w; x += 28) ctx.fillRect(x, y, 1.4, 1.4)
  }

  ctx.save()
  ctx.globalAlpha = rt.phase === 'done' ? 0.38 : 1
  for (const mark of rt.marks) {
    ctx.save()
    ctx.translate(mark.x, mark.y)
    ctx.fillStyle = 'rgba(0,0,0,0.38)'
    drawShape(ctx, mark.shape, 2, 5, mark.r)
    ctx.fill()
    ctx.fillStyle = TONE_HEX[mark.tone]
    drawShape(ctx, mark.shape, 0, 0, mark.r)
    ctx.fill()
    if (mark.flash > 0) {
      ctx.strokeStyle = `rgba(255, 92, 54, ${mark.flash})`
      ctx.lineWidth = 3
      drawShape(ctx, mark.shape, 0, 0, mark.r + 7)
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.restore()

  for (const particle of rt.particles) {
    ctx.beginPath()
    ctx.strokeStyle = particle.ok
      ? `rgba(214, 255, 74, ${Math.max(0, particle.life)})`
      : `rgba(255, 92, 54, ${Math.max(0, particle.life)})`
    ctx.lineWidth = 2
    ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2)
    ctx.stroke()
  }
}

function median(values: number[]) {
  if (!values.length) return undefined
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

function contain(rt: RT, mark: Mark) {
  if (rt.w < 80 || rt.h < 160) return
  const edge = mark.r + 8
  const top = mark.r + 84
  const bottom = rt.h - mark.r - 16
  if (mark.x < edge) {
    mark.x = edge
    mark.vx = Math.abs(mark.vx)
  } else if (mark.x > rt.w - edge) {
    mark.x = rt.w - edge
    mark.vx = -Math.abs(mark.vx)
  }
  if (bottom <= top) return
  if (mark.y < top) {
    mark.y = top
    mark.vy = Math.abs(mark.vy)
  } else if (mark.y > bottom) {
    mark.y = bottom
    mark.vy = -Math.abs(mark.vy)
  }
}

export function SignalHunt({ onSave }: { onSave: (session: Session) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rtRef = useRef<RT | null>(null)
  const onSaveRef = useRef(onSave)
  onSaveRef.current = onSave
  const [hud, setHud] = useState<Hud>({
    phase: 'ready',
    tone: 'lime',
    shape: 'diamond',
    seconds: 45,
    combo: 0,
    hits: 0,
    misses: 0,
    bestCombo: 0,
    count: 3,
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const parent = canvas?.parentElement
    if (!canvas || !parent) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rt: RT = {
      w: 0,
      h: 0,
      dpr: 1,
      phase: 'ready',
      rule: { tone: 'lime', shape: 'diamond' },
      marks: [],
      particles: [],
      nextId: 1,
      readyLeft: READY_MS,
      left: ROUND_MS,
      hits: 0,
      misses: 0,
      combo: 0,
      bestCombo: 0,
      reactions: [],
      reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      saved: false,
      started: false,
    }
    rtRef.current = rt

    const resize = () => {
      const w = parent.clientWidth
      const h = parent.clientHeight
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      rt.w = w
      rt.h = h
      rt.dpr = dpr
      canvas.width = Math.max(1, Math.floor(w * dpr))
      canvas.height = Math.max(1, Math.floor(h * dpr))
      if (!rt.started && w > 80 && h > 160) startRound(rt)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(parent)

    const finish = () => {
      if (rt.phase === 'done' || rt.saved) return
      rt.phase = 'done'
      rt.saved = true
      onSaveRef.current({
        id: crypto.randomUUID(),
        mode: 'hunt',
        at: Date.now(),
        seconds: Math.round(ROUND_MS / 1000),
        hits: rt.hits,
        attempts: rt.hits + rt.misses,
        bestCombo: rt.bestCombo,
        medianMs: median(rt.reactions),
      })
    }

    let lastHud = ''
    const publish = () => {
      const seconds = rt.phase === 'play' ? Math.max(0, Math.ceil(rt.left / 1000)) : 45
      const count = rt.phase === 'ready' ? Math.max(1, Math.ceil(rt.readyLeft / 1000)) : 0
      const snap = [
        rt.phase,
        rt.rule.tone,
        rt.rule.shape,
        seconds,
        rt.combo,
        rt.hits,
        rt.misses,
        count,
        rt.bestCombo,
        rt.reactions.length,
      ].join('|')
      if (snap === lastHud) return
      lastHud = snap
      setHud({
        phase: rt.phase,
        tone: rt.rule.tone,
        shape: rt.rule.shape,
        seconds,
        combo: rt.combo,
        hits: rt.hits,
        misses: rt.misses,
        bestCombo: rt.bestCombo,
        medianMs: median(rt.reactions),
        count,
      })
    }

    let last = performance.now()
    let raf = 0
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!document.hidden && rt.started) {
        const tempo =
          (rt.reduced ? 0.35 : 1) *
          (rt.phase === 'play' ? 1 + Math.min(0.75, (ROUND_MS - rt.left) / ROUND_MS) : 0.42)
        for (const mark of rt.marks) {
          mark.x += mark.vx * dt * tempo
          mark.y += mark.vy * dt * tempo
          contain(rt, mark)
          mark.flash = Math.max(0, mark.flash - dt * 2.2)
        }
        rt.particles = rt.particles.filter((particle) => {
          particle.life -= dt * 1.35
          particle.r += dt * 48
          return particle.life > 0
        })
        if (rt.phase === 'ready') {
          rt.readyLeft -= dt * 1000
          if (rt.readyLeft <= 0) {
            rt.phase = 'play'
            rt.left = ROUND_MS
            const born = performance.now()
            for (const mark of rt.marks) mark.born = born
          }
        } else if (rt.phase === 'play') {
          rt.left -= dt * 1000
          if (rt.left <= 0) finish()
        }
      }
      draw(ctx, rt)
      publish()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    const onPointer = (event: PointerEvent) => {
      if (rt.phase !== 'play') return
      const rect = canvas.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      const hit = [...rt.marks].reverse().find((mark) => {
        const dx = mark.x - x
        const dy = mark.y - y
        return dx * dx + dy * dy <= (mark.r + 10) * (mark.r + 10)
      })
      if (!hit) return
      if (isTarget(hit, rt.rule)) {
        rt.hits += 1
        rt.combo += 1
        rt.bestCombo = Math.max(rt.bestCombo, rt.combo)
        rt.reactions.push(Math.max(0, performance.now() - hit.born))
        rt.particles.push({ x: hit.x, y: hit.y, r: hit.r, life: 1, ok: true })
        retarget(rt, hit)
      } else {
        rt.misses += 1
        rt.combo = 0
        hit.flash = 1
        rt.particles.push({ x: hit.x, y: hit.y, r: hit.r, life: 1, ok: false })
      }
    }
    canvas.addEventListener('pointerdown', onPointer)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      canvas.removeEventListener('pointerdown', onPointer)
    }
  }, [])

  const again = () => {
    const rt = rtRef.current
    if (!rt || rt.w < 80) return
    startRound(rt)
  }

  const attempts = hud.hits + hud.misses
  const accuracy = attempts === 0 ? 0 : Math.round((hud.hits / attempts) * 100)

  return (
    <div className="field">
      <canvas ref={canvasRef} aria-label="信号猎手场地。只点击规则指定的图形。" />
      <div className="hud">
        <p className="rule">
          只点
          <Swatch tone={hud.tone} shape={hud.shape} />
          <strong>
            {TONE_NAME[hud.tone]}
            {SHAPE_NAME[hud.shape]}
          </strong>
        </p>
        <p className="clock">
          <strong>{hud.phase === 'done' ? 0 : hud.seconds}</strong>
          <span>{hud.phase === 'ready' ? '准备' : `连击 ${hud.combo}`}</span>
        </p>
      </div>
      {hud.phase === 'ready' && (
        <p className="count" aria-live="polite">
          {hud.count}
        </p>
      )}
      {hud.phase === 'done' && (
        <div className="result">
          <p>
            这一轮准确率 {accuracy}%，命中 {hud.hits} 次，点错 {hud.misses} 次。
            {hud.medianMs != null ? `发现用时 ${hud.medianMs >= 1000 ? `${Math.round(hud.medianMs / 1000)} 秒` : `${hud.medianMs} 毫秒`}。` : ''}
            最佳连击 {hud.bestCombo}。
          </p>
          <button type="button" className="primary" onClick={again}>
            再来一轮
          </button>
        </div>
      )}
      <p className="live" aria-live="polite">
        {hud.phase === 'play' ? `命中 ${hud.hits}，点错 ${hud.misses}` : ''}
      </p>
    </div>
  )
}

function Swatch({ tone, shape }: { tone: Tone; shape: Shape }) {
  const fill = TONE_HEX[tone]
  return (
    <svg className="swatch" viewBox="0 0 24 24" aria-hidden="true">
      {shape === 'circle' && <circle cx="12" cy="12" r="8" fill={fill} />}
      {shape === 'square' && <rect x="5" y="5" width="14" height="14" fill={fill} />}
      {shape === 'diamond' && <polygon points="12,2 22,12 12,22 2,12" fill={fill} />}
      {shape === 'triangle' && <polygon points="12,3 22,20 2,20" fill={fill} />}
    </svg>
  )
}
