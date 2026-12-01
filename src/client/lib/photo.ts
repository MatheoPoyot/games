/** Turns a picked photo into a small square avatar (160px, centre crop) as a data URL of about 10 KB. */
export async function toAvatar(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = () => ko(new Error('Image illisible'))
      i.src = url
    })
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 160
    canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 160, 160)
    // WebP where the browser can encode it (Safari falls back to PNG: use JPEG there)
    for (const q of [0.82, 0.6, 0.4]) {
      let out = canvas.toDataURL('image/webp', q)
      if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', q)
      if (out.length <= 40_000) return out // the server refuses anything bigger
    }
    throw new Error('Photo trop lourde')
  } finally {
    URL.revokeObjectURL(url)
  }
}
