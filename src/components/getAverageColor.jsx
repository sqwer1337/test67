export function getAverageColorFromImage(img) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight

  ctx.drawImage(img, 0, 0)

  const data = ctx.getImageData(
    0,
    0,
    canvas.width,
    canvas.height
  ).data

  let r = 0, g = 0, b = 0
  const count = data.length / 4

  for (let i = 0; i < data.length; i += 4) {
    r += data[i]
    g += data[i + 1]
    b += data[i + 2]
  }

  return `rgb(${(r / count) | 0}, ${(g / count) | 0}, ${(b / count) | 0})`
}
