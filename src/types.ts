export type Mode = 'hunt' | 'lamp'

export type Session = {
  id: string
  mode: Mode
  at: number
  seconds: number
  hits?: number
  attempts?: number
  bestCombo?: number
  medianMs?: number
  resisted?: number
  grabbed?: number
  plannedSeconds?: number
}
