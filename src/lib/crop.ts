export interface Box { x: number; y: number; width: number; height: number }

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
