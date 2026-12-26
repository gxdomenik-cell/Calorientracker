// Live-Bild öffnen, auf dem richtigen Objektiv.
const SIZE = { width: { ideal: 1920 }, height: { ideal: 1440 } }
const ANY: (MediaTrackConstraints | true)[] = [{ facingMode: 'environment', ...SIZE }, { facingMode: 'environment' }, true]
/** So lange braucht manches Handy, bis die Kamera nach dem letzten Gebrauch wieder frei ist. */
const FREE = 350

const named = (e: unknown, ...names: string[]) => e instanceof DOMException && names.includes(e.name)
export const refused = (e: unknown) => named(e, 'NotAllowedError', 'SecurityError')
export const occupied = (e: unknown) => named(e, 'NotReadableError', 'AbortError')

/** Android nummeriert seine Kameras, die 0 ist die Hauptkamera. Gibt es hinten mehrere, nimmt der Browser sonst oft das Weitwinkel: Das stellt nicht scharf und hat kein Licht. */
export function mainCamera(list: Pick<MediaDeviceInfo, 'kind' | 'label' | 'deviceId'>[]): string | null {
  const back = list.flatMap((d) => {
    const number = d.kind === 'videoinput' && /camera\d?\s+(\d+)\W.*\bback\b/i.exec(d.label)?.[1]
    return number && d.deviceId ? [{ id: d.deviceId, number: Number(number) }] : []
  })
  return back.length > 1 ? back.reduce((a, b) => (b.number < a.number ? b : a)).id : null
}
const findMain = async () => mainCamera(await navigator.mediaDevices.enumerateDevices().catch(() => []))

async function first(wanted: (MediaTrackConstraints | true)[]): Promise<MediaStream> {
  let last: unknown
  for (const video of wanted) {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: false, video })
    } catch (e) {
      if (refused(e)) throw e
      last = e
      if (occupied(e)) await new Promise((r) => setTimeout(r, FREE))
    }
  }
  throw last
}
const exactly = (id: string) => first([{ deviceId: { exact: id }, ...SIZE }, { deviceId: { exact: id } }])
const orAny = (e: unknown) => { if (refused(e)) throw e; return first(ANY) }

export async function openCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError')
  const known = await findMain()
  if (known) return exactly(known).catch(orAny)
  const stream = await first(ANY)
  // Die Namen der Kameras verrät der Browser erst nach der Erlaubnis
  const main = await findMain()
  if (!main || stream.getVideoTracks()[0]?.getSettings().deviceId === main) return stream
  stream.getTracks().forEach((t) => t.stop())
  return exactly(main).catch(orAny)
}

type Lit = MediaTrackCapabilities & { torch?: boolean }
export const hasLight = (track: MediaStreamTrack) => Boolean((track.getCapabilities?.() as Lit | undefined)?.torch)
/** Kurz nach dem Start lehnen manche Kameras einmal ab. */
export async function setLight(track: MediaStreamTrack, on: boolean): Promise<void> {
  const apply = () => track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] })
  await apply().catch(async () => { await new Promise((r) => setTimeout(r, 300)); await apply() })
}
