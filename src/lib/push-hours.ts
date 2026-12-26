import type { Push } from './api.ts'

/** Zu diesen Stunden kann die Erinnerung kommen. */
export const HOURS = [18, 19, 20, 21] as const
export const OFF: Push = { hour: null, cheers: false }
