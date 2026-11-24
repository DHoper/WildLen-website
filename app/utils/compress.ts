/**
 * Prepares a photo for upload in the browser:
 *  - downsizes to at most `maxSide` px (phone photos are often 12–50 MP)
 *  - re-encodes, which strips EXIF metadata — most importantly GPS coordinates,
 *    so a sensitive animal's exact location never leaks through the image file.
 *
 * Formats the browser can't decode (e.g. HEIC in Chrome) are returned unchanged;
 * Cloudinary strips their metadata on its side.
 */
export async function prepareImage(file: File, maxSide = 2560, quality = 0.9): Promise<File> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return file
  }

  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return file
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  // Keep PNG for graphics with transparency; photos become JPEG.
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
  if (!blob) return file
  // If re-encoding made a small PNG bigger, keep the original (it has no GPS EXIF anyway).
  if (type === 'image/png' && blob.size > file.size && scale === 1) return file

  const name = file.name.replace(/\.\w+$/, type === 'image/png' ? '.png' : '.jpg')
  return new File([blob], name, { type, lastModified: file.lastModified })
}
