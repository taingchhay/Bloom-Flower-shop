import crypto from 'crypto';

/** Random, unguessable file name, e.g. 1764123456789-3f9a1c0b2d4e6f81.webp */
export const randomKey = (extension = 'webp') => `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${extension}`;
