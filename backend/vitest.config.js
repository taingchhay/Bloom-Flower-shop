import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'node',
        fileParallelism: false,
        testTimeout: 20000,
        hookTimeout: 30000,
        env: { JWT_USER_SECRET: process.env.JWT_USER_SECRET || 'unit-test-secret' },
    },
});
