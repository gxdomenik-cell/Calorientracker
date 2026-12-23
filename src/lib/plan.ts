// Berechnet das Tagesziel. Reine Formeln, keine KI.
export type GoalType = 'lose' | 'maintain' | 'gain' | 'bulk'
export type Sex = 'female' | 'male' | 'neutral'
export type Activity = 'low' | 'light' | 'medium' | 'high'

export interface Body {
  goal_type: GoalType | null
  sex: Sex | null
  birth_year: number | null
  height_cm: number | null
  weight_kg: number | null
  target_kg: number | null
  activity: Activity | null
  /** Kilo pro Woche. */
  pace: number | null
}
export type FullBody = { [K in Exclude<keyof Body, 'target_kg' | 'pace'>]: NonNullable<Body[K]> } & Pick<Body, 'target_kg' | 'pace'>

export interface Plan {
  kcal: number; protein: number; carbs: number; fat: number
  /** Grundumsatz und Tagesbedarf ohne Zu- oder Abnehmen. */
  basal: number; need: number
  /** Tatsächliches Tempo, falls die Untergrenze greift, und Wochen bis zum Wunschgewicht. */
  pace: number; weeks: number | null
  /** Weniger, als gesund ist: Das muss die Person bestätigen. */
  unhealthy: boolean
  /** Tiefer rechnet die App nicht. */
  limited: boolean
}

/** Mifflin-St Jeor: Unterschied zwischen den Geschlechtern, "neutral" liegt in der Mitte. */
const SEX = { female: -161, male: 5, neutral: -78 }
const FACTOR: Record<Activity, number> = { low: 1.2, light: 1.375, medium: 1.55, high: 1.725 }
/** Darunter ist es nicht mehr gesund. Erwachsene können das bestätigen, unter 18 ist hier Schluss. */
export const FLOOR: Record<Sex, number> = { female: 1200, male: 1500, neutral: 1350 }
/** Weniger gibt es nur unter ärztlicher Aufsicht. */
export const LOWEST = 800
const KCAL_PER_KG = 7700
/** Bulking: 2, 2,5 und 3 Kilo im Monat. */
export const PACES: Record<GoalType, number[]> = { lose: [0.25, 0.5, 1], maintain: [], gain: [0.1, 0.25, 0.4], bulk: [0.46, 0.575, 0.69] }
/** Kilo im Monat, auf halbe Kilo gerundet. */
export const perMonth = (pace: number) => Math.round((pace * 365.25) / 12 / 7 * 2) / 2

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2
const kgAt = (value: number, cm: number) => value * (cm / 100) ** 2
export const minHealthy = (cm: number) => Math.ceil(kgAt(18.5, cm) * 2) / 2

/** Eiweiß nach Gewicht, bei hohem Gewicht nach dem Normalbereich, höchstens 35 % der Kalorien. Fett 30 %, der Rest Kohlenhydrate. */
export function macros(kcal: number, { goal_type, weight_kg: kg, height_cm: cm }: FullBody) {
  const protein = Math.round(Math.min(Math.min(kg, kgAt(27, cm)) * (goal_type === 'maintain' ? 1.4 : 1.8), (kcal * 0.35) / 4))
  const fat = Math.round((kcal * 0.3) / 9)
  return { protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) }
}

export function plan(body: FullBody, year: number): Plan {
  const { sex, height_cm: cm, weight_kg: kg, goal_type: goal } = body
  const basal = 10 * kg + 6.25 * cm - 5 * (year - body.birth_year) + SEX[sex]
  const need = basal * FACTOR[body.activity]
  const wanted = goal === 'maintain' ? 0 : body.pace ?? PACES[goal][1]
  const direction = goal === 'lose' ? -1 : 1
  const raw = need + (direction * wanted * KCAL_PER_KG) / 7
  const young = year - body.birth_year < 18
  const least = Math.min(need, young ? FLOOR[sex] : LOWEST)
  const kcal = Math.round((goal === 'lose' ? Math.max(raw, least) : raw) / 10) * 10
  const limited = goal === 'lose' && raw < least - 5
  // Im Wachstum sind schon mehr als 15 % unter dem Bedarf zu viel
  const unhealthy = goal === 'lose' && kcal < Math.min(need, young ? Math.max(FLOOR[sex], need * 0.85) : FLOOR[sex]) - 5
  const pace = limited ? Math.max(0, ((need - kcal) * 7) / KCAL_PER_KG) : wanted

  const distance = body.target_kg === null || goal === 'maintain' ? 0 : (body.target_kg - kg) * direction
  return { kcal, ...macros(kcal, body), basal: Math.round(basal), need: Math.round(need), pace, unhealthy, limited, weeks: distance > 0 && pace > 0.01 ? Math.ceil(distance / pace) : null }
}

export function isFull(b: Body): b is FullBody {
  return Boolean(b.goal_type && b.sex && b.birth_year && b.height_cm && b.weight_kg && b.activity)
}

/** Bei Untergewicht rechnet die App kein Abnehmen aus. */
export const tooThin = (b: Body) => Boolean(b.goal_type === 'lose' && b.weight_kg && b.height_cm && bmi(b.weight_kg, b.height_cm) < 18.5)

/** Grenzen für das Wunschgewicht. */
export function targetRange(b: Body): [number, number] {
  const kg = b.weight_kg ?? 70
  if (b.goal_type === 'gain' || b.goal_type === 'bulk') return [kg + 0.5, Math.min(350, kg + 60)]
  const low = Math.max(30, minHealthy(b.height_cm ?? 170))
  return [Math.min(low, kg - 0.5), kg - 0.5]
}
