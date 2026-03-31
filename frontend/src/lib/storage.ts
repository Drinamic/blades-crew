const STORAGE_URL = (import.meta.env.VITE_STORAGE_URL as string | undefined)
  ?? 'http://localhost:9000';

/**
 * Costruisce l'URL di un asset su MinIO.
 * @param bucket  - nome bucket (es. 'blades', 'rackets', 'tips')
 * @param slug    - slug dell'oggetto (es. 'hell-scythe')
 * @param ext     - estensione da provare per prima (default 'png')
 */
export function getAssetUrl(bucket: string, slug: string, ext = 'png'): string {
  return `${STORAGE_URL}/${bucket}/${slug}.${ext}`;
}
