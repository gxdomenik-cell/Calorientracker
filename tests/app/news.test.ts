import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { NEWS, NOTES } from '../../src/data/news.ts'

const read = (dir: string): string => readdirSync(dir, { withFileTypes: true }).map((f) => (f.isDirectory() ? read(`${dir}/${f.name}`) : /\.tsx?$/.test(f.name) && !/^(news|Report|Fresh)\.tsx?$/.test(f.name) ? readFileSync(`${dir}/${f.name}`, 'utf8') : '')).join('\n')
const steps = NEWS.chapters.flatMap((c) => c.steps)

describe('Bericht nach einer neuen Version', () => {
  it('nennt nur Knöpfe, die es in der App wirklich gibt', () => {
    const app = read('src')
    const labels = [...new Set(steps.flatMap((s) => s.text.split('*').filter((_, i) => i % 2)))]
    expect(labels.length).toBeGreaterThan(5)
    expect(labels.filter((l) => !new RegExp(`['">]${l}['"<:]`).test(app))).toEqual([])
    for (const s of steps) expect(s.text.split('*').length % 2).toBe(1)
  })
  it('zeigt nur Bilder und Zeichen, die es gibt', () => {
    const signs = readFileSync('src/components/Report.tsx', 'utf8').match(/SIGNS[^{]*\{([^}]*)\}/)![1].split(',').map((s) => s.split(':')[0].trim())
    const pictures = readdirSync('src/assets/food').map((f) => f.replace('.webp', ''))
    for (const name of [...steps.map((s) => s.show), ...NEWS.chapters.map((c) => c.show)]) expect([...signs, ...pictures, 'snap']).toContain(name)
  })
  it('hat zu jeder Zeile der kleinen Nachrichten ein Zeichen', () => {
    const signs = readFileSync('src/components/NoteSheet.tsx', 'utf8').match(/ICONS[^{]*\{([^}]*)\}/)![1].split(',').map((s) => s.split(':')[0].trim())
    for (const p of NOTES.flatMap((n) => n.points)) expect(signs).toContain(p.show)
    expect(new Set(NOTES.map((n) => n.id)).size).toBe(NOTES.length)
  })
  it('verrät die Überraschung im Kühlschrank nicht', () => {
    expect(JSON.stringify([NEWS, NOTES])).not.toMatch(/monster|kühlschrank|sammelkarte/i)
  })
})
