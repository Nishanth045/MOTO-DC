/**
 * Normalizes VITE_API_URL so API requests work both through the Vite dev proxy
 * (empty string) and when an explicit origin or base URL ending in /api/v1 is configured.
 */
export function resolveApiOrigin(rawValue = import.meta.env?.VITE_API_URL) {
  const trimmed = String(rawValue || '').trim().replace(/\/+$/, '')
  return trimmed.replace(/\/api(?:\/v1)?$/i, '')
}

export const API_ORIGIN = import.meta.env?.MODE === 'combined' ? '' : resolveApiOrigin()
