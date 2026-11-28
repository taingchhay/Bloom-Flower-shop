import { API_URL } from './api';

/**
 * The one place image URLs are built. Product images can be stored as:
 *  - /images/...           photos shipped with the front end (frontend/public)
 *  - /uploads/...          files uploaded through the admin (served by the API)
 *  - https://... / blob:   bucket/CDN URLs, or a local preview
 *  - images/... (no "/")   treated as /images/...; a relative path would otherwise
 *                          resolve against the current page (e.g. /shop/images/...)
 *                          and break when a deep link like /shop/5 is reloaded
 */
export function getImageUrl(src) {
  if (!src || typeof src !== 'string') return null;
  const value = src.trim();
  if (!value) return null;
  if (/^(https?:|data:|blob:)/i.test(value)) return value;
  const absolute = value.startsWith('/') ? value : `/${value}`;
  if (absolute.startsWith('/uploads/')) return `${API_URL}${absolute}`;
  return absolute;
}
