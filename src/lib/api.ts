import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '../config.ts'
import { BAKERY_CODES } from './bakery.ts'
import { berlin, fromBerlin } from './dates.ts'
import { INGREDIENT_CODES } from './dishes.ts'
import { DRINK_CODES } from './drinks.ts'
import type { Sip } from './monsters.ts'
import { pickPer100, whole } from './nutrition.ts'
import { KIT_CODES } from './kit.ts'
import { SNACK_CODES } from './snacks.ts'
import type { Entry, Favorite, Food, Icon, Item, Meal, OwnRecipe, Per100, Place, Product, ProductInput, Settings, Source } from './types.ts'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storageKey: 'kz-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

export class AppError extends Error {
  code: string
  retryAfter: number
  constructor(code: string, message: string, retryAfter = 0) {
    super(message)
    this.code = code
    this.retryAfter = retryAfter
  }
}

const offline = () => new AppError('offline', 'Keine Verbindung. Bitte prüfe dein Internet und versuch es noch einmal.')
const needOnline = () => { if (!navigator.onLine) throw new AppError('offline', 'Du bist offline. Speichern geht erst wieder mit Internet.') }
export const messageOf = (e: unknown) => (e instanceof AppError ? e.message : 'Das hat nicht geklappt. Bitte versuch es noch einmal.')

interface Result<T> { data: T | null; error: { message: string; code?: string } | null; status?: number }
async function run<T>(query: PromiseLike<Result<T>>): Promise<T> {
  let result: Result<T>
  try {
    result = await query
  } catch {
    throw offline()
  }
  if (result.error) {
    if (!navigator.onLine || result.status === 0 || /fetch|network|load failed/i.test(result.error.message)) throw offline()
    throw new AppError(result.error.code ?? 'db', 'Das hat nicht geklappt. Bitte versuch es noch einmal.')
  }
  return result.data as T
}

/** Ruft eine Server-Funktion auf. Fehlermeldungen kommen schon auf Deutsch vom Server. */
export async function callFunction<T>(name: string, body: unknown, options: { login?: boolean; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }
  if (options.login !== false) {
    const { data } = await supabase.auth.getSession()
    if (!data.session) throw new AppError('login', 'Bitte melde dich neu an.')
    headers.Authorization = `Bearer ${data.session.access_token}`
  }
  let res: Response
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
      method: 'POST', headers, body: JSON.stringify(body), signal: options.signal, cache: 'no-store',
    })
  } catch (e) {
    if (options.signal?.aborted) throw e
    throw offline()
  }
  const data = await res.json().catch(() => null)
  if (res.ok && data) return data as T
  if (res.status === 401) throw new AppError('login', 'Bitte melde dich neu an.')
  throw new AppError(data?.error ?? 'server', data?.error ? data.message : 'Das hat nicht geklappt. Bitte versuch es noch einmal.', data?.retry_after ?? 0)
}

// ---------- Konto ----------

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (!error) return
  if (error.code === 'invalid_credentials') throw new AppError('login', 'E-Mail oder Passwort stimmt nicht.')
  if (error.status === 429) throw new AppError('login', 'Zu viele Versuche. Bitte warte kurz.')
  throw error.status ? new AppError('login', 'Die Anmeldung hat nicht geklappt.') : offline()
}

export async function changePassword(current: string, next: string) {
  const { data } = await supabase.auth.getUser()
  if (!data.user?.email) throw offline()
  const check = await supabase.auth.signInWithPassword({ email: data.user.email, password: current })
  if (check.error) throw check.error.status ? new AppError('password', 'Das aktuelle Passwort stimmt nicht.') : offline()
  const { error } = await supabase.auth.updateUser({ password: next, current_password: current })
  if (error?.code === 'same_password') throw new AppError('password', 'Bitte wähle ein anderes Passwort als bisher.')
  if (error) throw new AppError('password', 'Das Passwort konnte nicht geändert werden.')
}

/** Wer auf diesem Gerät angemeldet ist. Klappt auch ohne Internet. */
export function storedUser(): string | null {
  try {
    return JSON.parse(localStorage.getItem('kz-auth') ?? 'null')?.user?.id ?? null
  } catch {
    return null
  }
}

const CACHE = 'kz:'
export const cache = {
  get<T>(key: string): T | undefined {
    try {
      const text = localStorage.getItem(CACHE + key)
      return text ? (JSON.parse(text) as T) : undefined
    } catch {
      return undefined
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(CACHE + key, JSON.stringify(value))
    } catch {
      this.clear() // Speicher voll: lieber leer anfangen
    }
  },
  clear() {
    for (const key of Object.keys(localStorage)) if (key.startsWith(CACHE)) localStorage.removeItem(key)
  },
}

export async function signOut() {
  cache.clear()
  await supabase.auth.signOut({ scope: 'local' })
  cache.clear()
}

export const isMember = async () => (await run(supabase.from('kz_members').select('user_id').limit(1))).length > 0

const NO_SETTINGS: Settings = {
  display_name: null, goal_kcal: null, goal_protein: null, goal_carbs: null, goal_fat: null,
  goal_type: null, sex: null, birth_year: null, height_cm: null, weight_kg: null, target_kg: null, activity: null, pace: null,
  share_food: false,
}
export async function loadSettings(): Promise<Settings> {
  const row = await run(supabase.from('kz_settings').select(Object.keys(NO_SETTINGS).join(',')).maybeSingle())
  return { ...NO_SETTINGS, ...(row as Settings | null) }
}
export const saveSettings = (user: string, values: Partial<Settings>) =>
  run(supabase.from('kz_settings').upsert({ user_id: user, ...values }))

// ---------- Lebensmittel ----------

export const foodsLoaded = async () => (await run(supabase.from('kz_foods').select('code').limit(1))).length > 0
export const importFoods = () => callFunction<{ rows: number }>('kz-import-foods', {})

export async function searchFoods(text: string, signal?: AbortSignal): Promise<Food[]> {
  let query = supabase.rpc('kz_match_foods', { terms: [text], max_rows: 25 })
  if (signal) query = query.abortSignal(signal)
  return (await run(query)) as Food[]
}
export const loadFood = async (code: string) =>
  (await run(supabase.from('kz_foods').select('*').eq('code', code).maybeSingle())) as Food | null

export const loadProducts = async () =>
  (await run(supabase.from('kz_products').select('*').order('updated_at', { ascending: false }).limit(300))) as Product[]
export const findProduct = async (barcode: string) =>
  (await run(supabase.from('kz_products').select('*').eq('barcode', barcode).maybeSingle())) as Product | null
export const deleteProduct = (id: string) => run(supabase.from('kz_products').delete().eq('id', id))

export async function saveProduct(user: string, p: ProductInput) {
  const row = {
    ...pickPer100(p), user_id: user, barcode: p.barcode, name: p.name, brand: p.brand, base_unit: p.base_unit,
    serving: p.serving, source: p.source, image_url: p.image_url ?? null, updated_at: new Date().toISOString(),
  }
  if (p.barcode) await run(supabase.from('kz_products').upsert(row, { onConflict: 'user_id,barcode' }))
  else await run(supabase.from('kz_products').insert(row))
}

export interface OffProduct extends Per100 {
  barcode: string; name: string; brand: string | null; base_unit: 'g' | 'ml'; serving: number | null; prepared: boolean
  size: number | null; image: string | null
  /** Schon im eigenen Bestand. */
  own?: boolean
}
/** Markenprodukte aus der eigenen Liste, schnell genug fürs Tippen. */
export async function searchCatalog(text: string, signal?: AbortSignal): Promise<OffProduct[]> {
  let query = supabase.rpc('kz_search_catalog', { q: text, max_rows: 25 })
    .select('barcode,name,brand,base_unit,serving,size,image,kcal,protein,carbs,fat,sugar,fiber,sat_fat,salt')
  if (signal) query = query.abortSignal(signal)
  return ((await run(query)) as Omit<OffProduct, 'prepared'>[]).map((p) => ({ ...p, prepared: false }))
}
export const lookupBarcode = (barcode: string) =>
  callFunction<{ found: false } | { found: true; product: OffProduct }>('kz-barcode', { barcode })
export const searchBrands = async (search: string, signal?: AbortSignal) =>
  (await callFunction<{ products: OffProduct[] }>('kz-barcode', { search }, { signal })).products

// ---------- Foto ----------

export interface MealScan {
  kind: 'food' | 'label' | 'none'
  is_food: boolean
  label?: LabelScan
  meal_name: string
  icon: Icon
  hidden_fat_question: string | null
  items: { name: string; food_name: string | null; grams: number; grams_min: number; grams_max: number; confidence: string
    unit: 'g' | 'ml'; source: Source; source_ref: string | null; per100: Per100 | null; sure?: boolean; products?: OffProduct[] }[]
}
/** Eine Speisekarte: jedes Gericht mit seinen Bestandteilen. */
export type MenuScan = { is_menu: boolean; dishes: { name: string; items: MealScan['items'] }[] }
export type LabelScan = { is_label: boolean; name: string | null; brand: string | null; base_unit: 'g' | 'ml' } & Per100

export const scanMeal = (image: string, hint: string, signal: AbortSignal) =>
  callFunction<MealScan>('kz-scan', { mode: 'meal', image, hint }, { signal })
/** Dasselbe Ergebnis wie bei einem Foto, nur aus einem geschriebenen Satz. */
export const readMeal = (text: string, signal: AbortSignal) =>
  callFunction<MealScan>('kz-scan', { mode: 'text', text }, { signal })
/** Schreibt eine Aufnahme auf. audio: Art und Inhalt als JSON. */
export const listen = (audio: string, signal: AbortSignal) =>
  callFunction<{ text: string }>('kz-scan', { mode: 'voice', audio: JSON.parse(audio) }, { signal })
export const scanMenu = (image: string, signal: AbortSignal) =>
  callFunction<MenuScan>('kz-scan', { mode: 'menu', image }, { signal })
export const scanLabel = (image: string, signal: AbortSignal) =>
  callFunction<LabelScan>('kz-scan', { mode: 'label', image }, { signal })

/** Was auf dem Bildschirmfoto einer Uhr- oder Gesundheits-App steht. total_kcal: mit Ruheverbrauch. */
export type MoveScan = { is_health: boolean; steps: number | null; pulse: number | null; active_kcal: number | null; total_kcal: number | null }
export const scanMove = (image: string, signal: AbortSignal) =>
  callFunction<MoveScan>('kz-scan', { mode: 'move', image }, { signal })

// ---------- Tagebuch ----------

/** Alle Tage mit Einträgen, neueste zuerst. */
export const loadDiaryDays = async () =>
  ((await run(supabase.from('kz_diary_days').select('day').order('day', { ascending: false }).limit(1000))) as { day: string }[]).map((r) => r.day)

/** burned_kcal: nur durch Bewegung, ohne den Ruheverbrauch. */
export interface Daily { day: string; water_ml: number | null; weight_kg: number | null; steps: number | null; pulse: number | null; burned_kcal: number | null }
export const loadDaily = async (from: string, to: string) =>
  (await run(supabase.from('kz_daily').select('day,water_ml,weight_kg,steps,pulse,burned_kcal').gte('day', from).lte('day', to).order('day'))) as Daily[]
export const loadWeights = async () =>
  ((await run(supabase.from('kz_daily').select('day,weight_kg').not('weight_kg', 'is', null).order('day', { ascending: false }).limit(1000))) as { day: string; weight_kg: number }[]).reverse()
/** Trägt Wasser, Gewicht oder Bewegung für einen Tag ein. Alles nicht Genannte bleibt, wie es ist. */
export async function saveDaily(user: string, day: string, values: { water_ml: number } | { weight_kg: number } | Pick<Daily, 'steps' | 'pulse' | 'burned_kcal'>) {
  needOnline()
  await run(supabase.from('kz_daily').upsert({ user_id: user, day, ...values }, { onConflict: 'user_id,day' }))
}

const byTime = (from: string, to: string) =>
  supabase.from('kz_entries').select('*').gte('day', from).lte('day', to)
    .order('eaten_at').order('created_at').order('id')

/** Holt alle Zeilen in Blöcken, der Server liefert höchstens 1.000 auf einmal. */
export async function loadEntries(from: string, to: string): Promise<Entry[]> {
  const all: Entry[] = []
  for (let start = 0; ; start += 1000) {
    const page = (await run(byTime(from, to).range(start, start + 999))) as Entry[]
    all.push(...page)
    if (page.length < 1000) return all
  }
}
export const loadGroup = async (id: string) =>
  (await run(supabase.from('kz_entries').select('*').eq('group_id', id).order('created_at').order('id'))) as Entry[]
export const loadRecent = async () =>
  (await run(supabase.from('kz_entries').select('*').lte('day', berlin().day).order('eaten_at', { ascending: false }).limit(60))) as Entry[]
/** Vom ältesten zum neuesten. */
export const loadSips = async () =>
  (await run(supabase.from('kz_entries').select('id,name,group_name,amount,pieces,unit,day,kcal_100').or('name.ilike.%monster%,group_name.ilike.%monster%')
    .order('eaten_at').order('created_at').order('id').limit(1000))) as Sip[]

export interface MealDraft {
  groupId?: string
  name: string
  icon: Icon
  meal: Meal
  day: string
  time: string
  items: Item[]
}

/** Speichert eine ganze Mahlzeit. original: bisherige Zeilen beim Bearbeiten. */
export async function saveMeal(user: string, draft: MealDraft, original: Entry[] = []) {
  needOnline()
  for (const item of draft.items) if (item.product) await saveProduct(user, item.product)
  const eaten_at = fromBerlin(draft.day, draft.time)
  const group_id = draft.groupId ?? crypto.randomUUID()
  const rows = draft.items.map((item) => ({
    id: item.id ?? crypto.randomUUID(),
    user_id: user, day: berlin(eaten_at).day, meal: draft.meal, name: item.name, amount: whole(item), pieces: item.pieces ?? 1, unit: item.unit,
    ...Object.fromEntries(Object.entries(pickPer100(item.per100)).map(([k, v]) => [`${k}_100`, v])),
    source: item.source, source_ref: item.source_ref, eaten_at, group_id, group_name: draft.name.trim().slice(0, 120) || null, icon: draft.icon,
  }))
  await run(supabase.from('kz_entries').upsert(rows))
  const gone = original.filter((e) => !rows.some((r) => r.id === e.id)).map((e) => e.id)
  if (gone.length) await run(supabase.from('kz_entries').delete().in('id', gone))
}
export const deleteGroup = (id: string) => run(supabase.from('kz_entries').delete().eq('group_id', id))

// ---------- Rezepte ----------

/** Nährwerte der Zutaten aus den mitgelieferten Rezepten. Sie ändern sich nicht, einmal je Start genügt. */
const once = (codes: string[]) => {
  let loading: Promise<Food[]> | null = null
  return () => (loading ??= (async () => (await run(supabase.from('kz_foods').select('*').in('code', codes))) as Food[])().catch((e) => { loading = null; throw e }))
}
export const loadIngredients = once(INGREDIENT_CODES)
/** Backwaren, Imbiss und Getränke, ebenso. */
export const loadBakery = once(BAKERY_CODES)
export const loadSnacks = once(SNACK_CODES)
export const loadDrinks = once(DRINK_CODES)
export const loadKit = once(KIT_CODES)

export const loadRecipes = async () =>
  (await run(supabase.from('kz_recipes').select('id,name,meals,portions,minutes,steps,weight,items').order('name').limit(500))) as OwnRecipe[]
export async function saveRecipe(user: string, { items, ...recipe }: Omit<OwnRecipe, 'items'> & { items: Item[] }) {
  needOnline()
  for (const item of items) if (item.product) await saveProduct(user, item.product)
  await run(supabase.from('kz_recipes').upsert({
    ...recipe, user_id: user, updated_at: new Date().toISOString(),
    items: items.map(({ name, amount, unit, per100, source, source_ref }) => ({ name, amount, unit, per100: pickPer100(per100), source, source_ref })),
  }))
}
export const deleteRecipe = (id: string) => run(supabase.from('kz_recipes').delete().eq('id', id))

// ---------- Lieblinge ----------

export const loadFavorites = async () =>
  (await run(supabase.from('kz_favorites').select('id,name,items,place_id').order('name'))) as Favorite[]
export async function saveFavorite(favorite: Favorite) {
  needOnline()
  await run(supabase.from('kz_favorites').upsert(favorite))
}
export const deleteFavorite = (id: string) => run(supabase.from('kz_favorites').delete().eq('id', id))

export const loadPlaces = async () => (await run(supabase.from('kz_places').select('id,name,picture').order('name'))) as Place[]
export async function savePlace(place: Place) {
  needOnline()
  await run(supabase.from('kz_places').upsert(place))
}
/** Nimmt die Gerichte darin mit. */
export const deletePlace = (id: string) => run(supabase.from('kz_places').delete().eq('id', id))

// ---------- Freunde ----------

export interface Friend {
  /** Zeichen zum Anfeuern, bei einem selbst leer. */
  friend?: string | null
  name: string | null
  me: boolean
  current_days: number
  best_days: number
  /** null, solange im eigenen Tagebuch noch kein Monster steht. */
  cards: Omit<Sip, 'id'>[] | null
  /** null heißt: nicht freigegeben. */
  food: { name: string; meal: Meal; icon: Icon; kcal: number }[] | null
}
export const loadFriends = async () => (await run(supabase.rpc('kz_friends'))) as Friend[]

/** pushed: Es kommt sofort als Nachricht aufs Handy, sonst steht es beim nächsten Öffnen in der App. */
export async function sendCheer(friend: string) {
  needOnline()
  return callFunction<{ pushed: boolean }>('kz-cheer', { friend })
}
export interface Cheer { friend: string; name: string | null; times: number; last: string }
/** Wer mich angefeuert hat, das Neueste zuerst. */
export const loadCheers = async () => (await run(supabase.rpc('kz_cheers_new'))) as Cheer[]
export const cheersSeen = (until: string) => run(supabase.rpc('kz_cheers_seen', { p_until: until }))

// ---------- Nachrichten aufs Handy ----------

/** Was dieses Gerät bekommen möchte. hour: Erinnerung am Abend, cheers: Anfeuerungen. */
export interface Push { hour: number | null; cheers: boolean }

export const pushKey = async () => (await run(supabase.rpc('kz_push_key'))) as string | null
export const loadPush = async (endpoint: string) =>
  (await run(supabase.from('kz_push').select('hour,cheers').eq('endpoint', endpoint).maybeSingle())) as Push | null
export async function savePush(device: { endpoint: string; p256dh: string; auth: string }, { hour, cheers }: Push) {
  needOnline()
  await run(supabase.from('kz_push').upsert({ ...device, hour, cheers }, { onConflict: 'endpoint' }))
}
export const removePush = (endpoint: string) => run(supabase.from('kz_push').delete().eq('endpoint', endpoint))
