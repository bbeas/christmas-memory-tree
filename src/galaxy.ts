// Photo positions also anchor the smaller clouds of dust. X measures from the screen center.
// Each tuple gives horizontal offset, height within the usable sky, scale and tilt.
const wide = [
  [-0.105, 0.125, 0.31, 7],
  [-0.404, 0.405, 0.41, -11],
  [-0.266, 0.211, 0.49, 6],
  [-0.23, 0.655, 0.64, -8],
  [0, 0.49, 1, 0],
  [0.207, 0.31, 0.6, 8],
  [0.268, 0.782, 0.46, -7],
  [0.4, 0.527, 0.51, 5],
  [0.349, 0.117, 0.3, -9],
]
const tall = [
  [-0.337, 0.885, 0.36, -7],
  [-0.332, 0.147, 0.44, -9],
  [-0.094, 0.175, 0.32, 6],
  [-0.339, 0.564, 0.5, -9],
  [0, 0.485, 1, 0],
  [0.321, 0.34, 0.53, 7],
  [0.328, 0.79, 0.43, -6],
  [0.137, 0.112, 0.39, 9],
  [0.377, 0.603, 0.31, 6],
]
export const clusterCount = wide.length
export const middle = Math.floor(clusterCount / 2)
export function galaxy(w: number, h: number) {
  const portrait = h > w * 1.08
  const top = h < 530 ? 56 : w <= 800 ? 70 : 90
  const space = Math.max(105, h - top - (h < 530 ? 84 : 127))
  const size = Math.min(w * (portrait ? 0.374 : 0.202), space * (portrait ? 0.335 : 0.405), 340)
  const stars = (portrait ? tall : wide).map(([x, y, scale, tilt]) => ({
    x,
    y: (top + y * space) / h,
    scale,
    tilt,
  }))
  return { stars, size }
}
