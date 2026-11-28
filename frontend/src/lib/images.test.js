import { describe, it, expect } from 'vitest';
import { getImageUrl } from './images';
import { API_URL } from './api';

describe('getImageUrl', () => {
  it('serves bundled photos from the front end', () => {
    expect(getImageUrl('/images/flowers/red-rose-bouquet.webp')).toBe('/images/flowers/red-rose-bouquet.webp');
  });

  it('makes relative paths absolute so deep links (e.g. /shop/5) do not break them', () => {
    expect(getImageUrl('images/flowers/red-rose-bouquet.webp')).toBe('/images/flowers/red-rose-bouquet.webp');
  });

  it('points uploads at the API origin', () => {
    expect(getImageUrl('/uploads/123-abc.webp')).toBe(`${API_URL}/uploads/123-abc.webp`);
    expect(getImageUrl('uploads/123-abc.webp')).toBe(`${API_URL}/uploads/123-abc.webp`);
  });

  it('keeps absolute, data and blob URLs, and returns null for nothing', () => {
    expect(getImageUrl('https://images.example.com/flowers/a.webp')).toBe('https://images.example.com/flowers/a.webp');
    expect(getImageUrl('blob:http://localhost:3001/abc')).toBe('blob:http://localhost:3001/abc');
    expect(getImageUrl('')).toBeNull();
    expect(getImageUrl(null)).toBeNull();
  });
});
