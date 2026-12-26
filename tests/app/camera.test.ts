import { describe, expect, it } from 'vitest'
import { mainCamera } from '../../src/lib/camera.ts'

const cameras = (...labels: string[]) => labels.map((label, i) => ({ kind: 'videoinput' as const, label, deviceId: `id${i}` }))

describe('Welche Kamera', () => {
  it('nimmt bei mehreren hinten die mit der kleinsten Nummer, egal in welcher Reihenfolge', () => {
    expect(mainCamera(cameras('camera2 1, facing front', 'camera2 3, facing front', 'camera2 2, facing back', 'camera2 0, facing back'))).toBe('id3')
    expect(mainCamera(cameras('camera2 0, facing back', 'camera2 1, facing front', 'camera2 10, facing back'))).toBe('id0')
    expect(mainCamera(cameras('Camera 2, Facing back, Orientation 90', 'Camera 0, Facing back, Orientation 90'))).toBe('id1')
  })
  it('lässt dem Browser die Wahl, wenn es nur eine gibt, Namen fehlen oder es ein iPhone ist', () => {
    expect(mainCamera(cameras('camera2 1, facing front', 'camera2 0, facing back'))).toBeNull()
    expect(mainCamera(cameras('', '', ''))).toBeNull()
    expect(mainCamera(cameras('Front Camera', 'Back Dual Wide Camera', 'Back Ultra Wide Camera', 'Back Camera'))).toBeNull()
    expect(mainCamera(cameras('Rückkamera', 'Ultra-Weitwinkelkamera (Rückseite)', 'Frontkamera'))).toBeNull()
    expect(mainCamera([])).toBeNull()
  })
})
