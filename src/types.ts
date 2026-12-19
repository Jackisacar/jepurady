export type TextBlock = { id: string; type: 'text'; text: string }
export type ImageBlock = { id: string; type: 'image'; src: string; alt: string }
export type Block = TextBlock | ImageBlock
export type Content = Block[]

export interface Clue { id: string; value: number; question: Content; answer: Content }
export interface Category { id: string; name: string; clues: Clue[] }
export interface Round { id: string; name: string; categories: Category[] }
export interface FinalRound {
  id: string
  category: string
  prompt: Content
  answer: Content
  wagering: boolean
  /** Points for correct/incorrect when wagering is off. */
  value: number
}
export interface Game {
  id: string
  title: string
  rounds: Round[]
  finals: FinalRound[]
  updatedAt: number
}

export interface Team { id: string; name: string }
export interface ScoreEntry {
  id: string
  teamId: string
  amount: number
  reason: string
  kind: 'award' | 'deduct' | 'bonus' | 'adjust' | 'final'
  clueId?: string
  finalId?: string
  at: number
}
export interface FinalState {
  wagers: Record<string, number>
  wagersLocked: boolean
  promptRevealed: boolean
  answerRevealed: boolean
}
export interface Session {
  gameId: string
  teams: Team[]
  /** clue ids the host has finished with */
  played: Record<string, true>
  history: ScoreEntry[]
  finals: Record<string, FinalState>
  /** last viewed round or final id */
  stage?: string
  /** false = show team setup first; missing on older sessions = already set up */
  setupDone?: boolean
}
