export interface Box { x: number; y: number; width: number; height: number }

/** Wie groß die Fläche zum Lesen wird und wie sie ins Kamerabild zurückfindet. Zum Lesen reichen 1280 Punkte. tilt dreht um 45 Grad: So steht ein schräger Strichcode wieder gerade genug. */
export function viewOf(box: Box, tilt: boolean) {
  const turned = (box.width + box.height) * Math.SQRT1_2
  const [w, h] = tilt ? [turned, turned] : [box.width, box.height]
  const scale = Math.min(1, 1280 / Math.max(w, h))
  const [width, height] = [Math.round(w * scale), Math.round(h * scale)]
  return {
    width, height, scale, angle: tilt ? Math.PI / 4 : 0,
    back: (x: number, y: number) => {
      const [dx, dy] = [(x - width / 2) / scale, (y - height / 2) / scale]
      const [sx, sy] = tilt ? [(dx + dy) * Math.SQRT1_2, (dy - dx) * Math.SQRT1_2] : [dx, dy]
      return { x: box.x + box.width / 2 + sx, y: box.y + box.height / 2 + sy }
    },
  }
}
export const inside = (p: { x: number; y: number }, box: Box) => p.x >= box.x && p.x <= box.x + box.width && p.y >= box.y && p.y <= box.y + box.height

/** Welcher Teil des Kamerabilds hinter einer Fläche auf dem Bildschirm liegt. Das Bild füllt seinen Kasten und wird dabei beschnitten (object-fit: cover). */
export function cropOf(frame: { width: number; height: number }, video: Box, area: Box, margin = 0): Box {
  const scale = Math.max(video.width / frame.width, video.height / frame.height)
  const left = video.x + (video.width - frame.width * scale) / 2
  const top = video.y + (video.height - frame.height * scale) / 2
  const [dx, dy] = [area.width * margin, area.height * margin]
  const cut = (from: number, to: number, max: number) => [Math.max(0, Math.floor(from)), Math.min(max, Math.ceil(to))]
  const [x1, x2] = cut((area.x - dx - left) / scale, (area.x + area.width + dx - left) / scale, frame.width)
  const [y1, y2] = cut((area.y - dy - top) / scale, (area.y + area.height + dy - top) / scale, frame.height)
  return { x: x1, y: y1, width: Math.max(1, x2 - x1), height: Math.max(1, y2 - y1) }
}
