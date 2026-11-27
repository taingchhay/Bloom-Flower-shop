import { describe, it, expect } from 'vitest';
import { resolvePorts } from '../config/env.js';

describe('resolvePorts', () => {
    it('uses 3000/3001 by default, with local URLs to match', () => {
        expect(resolvePorts({})).toEqual({
            apiPort: 3000,
            webPort: 3001,
            corsOrigins: ['http://localhost:3001'],
            frontendUrl: 'http://localhost:3001',
        });
    });

    it('lets CORS_ORIGINS and FRONTEND_URL follow WEB_PORT when they are not set', () => {
        const ports = resolvePorts({ API_PORT: '4000', WEB_PORT: '4001' });
        expect(ports).toMatchObject({ apiPort: 4000, webPort: 4001, frontendUrl: 'http://localhost:4001' });
        expect(ports.corsOrigins).toEqual(['http://localhost:4001']);
    });

    it('keeps explicit values', () => {
        const ports = resolvePorts({
            WEB_PORT: '4001',
            CORS_ORIGINS: 'https://shop.example.com, https://www.shop.example.com',
            FRONTEND_URL: 'https://shop.example.com/',
        });
        expect(ports.corsOrigins).toEqual(['https://shop.example.com', 'https://www.shop.example.com']);
        expect(ports.frontendUrl).toBe('https://shop.example.com');
    });

    it('falls back to PORT (set by hosting platforms) when API_PORT is unset, and ignores invalid ports', () => {
        expect(resolvePorts({ PORT: '10000' }).apiPort).toBe(10000);
        expect(resolvePorts({ API_PORT: '4000', PORT: '10000' }).apiPort).toBe(4000);
        expect(resolvePorts({ API_PORT: 'abc', WEB_PORT: '70000' })).toMatchObject({ apiPort: 3000, webPort: 3001 });
    });
});
