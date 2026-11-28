/** Lado mas largo de la foto que se manda: alcanza para leer una boleta y pesa poco. */
const MAX_SIDE = 1600

/**
 * Achica la foto en el navegador y la pasa a JPEG antes de mandarla: una foto del
 * celular pesa varios MB y Claude no necesita tanto para leer una boleta.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo preparar la foto'))), 'image/jpeg', 0.85),
  )
}
