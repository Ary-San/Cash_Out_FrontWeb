export type TokenSource = 'MOVEMENTS' | 'GOALS' | 'GAMES' | 'PODIUMS' | 'RACES'

export interface Badge {
  key: string
  title: string
  description: string
  earnedAt: string
}

export interface GameStat {
  title: string
  bestScore: number
  plays: number
}

/** La tarjeta social: solo fichas ganadas, racha, insignias y juegos. Con hidden, solo el nombre. */
export interface SocialCard {
  userId: number
  name: string
  hidden: boolean
  monthEarned: number | null
  totalEarned: number | null
  sources: Record<TokenSource, number> | null
  streak: number
  bestStreak: number
  badges: Badge[]
  games: GameStat[]
  raceWins: number
  podiums: number
}

export interface FriendPerson {
  userId: number
  name: string
  since: string
}

export interface FriendRequest {
  id: number
  userId: number
  name: string
  createdAt: string
}

export interface FriendsList {
  friends: FriendPerson[]
  incoming: FriendRequest[]
  outgoing: FriendRequest[]
}

export interface SocialMe {
  code: string
  visible: boolean
  card: SocialCard
}

export interface RankingRow {
  position: number
  userId: number
  name: string
  tokens: number
  me: boolean
}

export interface WeeklyRanking {
  weekStart: string
  rows: RankingRow[]
}

export type UpDownChoice = 'UP' | 'FLAT' | 'DOWN'

/** Un caso del desafio: el resultado llega solo despues de responder. */
export interface ChallengeCase {
  id: number
  name: string
  sector: string
  date: string
  context: string
  outcome: UpDownChoice | null
  changePercent: number | null
  lesson: string | null
}

export interface UpDownChallenge {
  id: number
  opponentName: string
  sentByMe: boolean
  status: 'PENDING' | 'DONE' | 'DECLINED' | 'EXPIRED'
  myTurn: boolean
  myScore: number | null
  theirScore: number | null
  result: 'WON' | 'LOST' | 'TIE' | null
  expiresAt: string
  cases: ChallengeCase[]
  myAnswers: UpDownChoice[] | null
  theirAnswers: UpDownChoice[] | null
}

export interface SavingsMember {
  userId: number
  name: string
  me: boolean
  status: 'INVITED' | 'ACCEPTED' | 'DECLINED'
  /** Solo el mio; de los demas va null. */
  saved: number | null
  percent: number
  completed: boolean
}

export interface SavingsChallenge {
  id: number
  title: string
  target: number
  startsOn: string
  endsOn: string
  finished: boolean
  daysLeft: number
  myStatus: 'INVITED' | 'ACCEPTED' | 'DECLINED'
  members: SavingsMember[]
}

export interface SavingsChallengeRequest {
  title: string
  target: number
  startsOn?: string
  endsOn: string
  friendIds: number[]
}

export type RoomGame = 'RACE' | 'UPDOWN' | 'PORTFOLIO'
