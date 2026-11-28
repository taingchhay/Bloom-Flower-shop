import models from '../models/index.js';
import bcrypt from 'bcryptjs';

/**
 * Development accounts only. Password comes from SEED_PASSWORD
 * (default "bloomshop-dev-123"). Never run against production.
 */
const users = [
    { username: 'dara', email: 'dara@example.com', phone: '012 345 678', role: 'customer' },
    { username: 'sokha', email: 'sokha@example.com', phone: '017 222 333', role: 'customer' },
    { username: 'admin', email: 'admin@example.com', phone: '023 456 789', role: 'admin' },
];

const userSeed = async () => {
    const password = process.env.SEED_PASSWORD || 'bloomshop-dev-123';
    const hashedPassword = await bcrypt.hash(password, parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12);

    for (const user of users) {
        const [, created] = await models.User.findOrCreate({
            where: { email: user.email },
            defaults: { ...user, password: hashedPassword },
        });
        console.log(`User ${user.email}: ${created ? 'created' : 'already exists'}`);
    }
};

export default userSeed;
