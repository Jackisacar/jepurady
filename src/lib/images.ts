const MAX_BYTES = 15 * 1024 * 1024
const MAX_DIM = 1600

const readAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error('Could not read that file.'))
    r.readAsDataURL(blob)
  })

/** Reads an image file into a data URL, shrinking very large rasters so saved games stay small. */
export async function fileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error(`"${file.name}" is not an image.`)
  if (file.size > MAX_BYTES) throw new Error(`"${file.name}" is larger than 15 MB.`)
  const original = await readAsDataUrl(file)
  if (/svg|gif/.test(file.type)) return original
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, MAX_DIM / Math.max(bmp.width, bmp.height))
    if (scale === 1) return original
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * scale)
    c.height = Math.round(bmp.height * scale)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    return c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9)
  } catch {
    return original
  }
}
