import models from '../models/index.js';

/** Development addresses (realistic Cambodian format, fictional recipients). */
const addressesByEmail = {
    'dara@example.com': [
        { label: 'Home', recipientName: 'Dara Chan', recipientPhone: '012 345 678', street: 'No. 24, Street 278', commune: 'Boeung Keng Kang I', city: 'Chamkarmon', province: 'Phnom Penh', postalCode: '12302', country: 'Cambodia' },
        { label: "Mom's house", recipientName: 'Srey Chan', recipientPhone: '011 908 765', street: 'No. 7, Street 63', commune: 'Tonle Basac', city: 'Chamkarmon', province: 'Phnom Penh', postalCode: '12301', country: 'Cambodia' },
    ],
    'sokha@example.com': [
        { label: 'Home', recipientName: 'Sokha Lim', recipientPhone: '017 222 333', street: 'Sivatha Road, near Old Market', commune: 'Svay Dangkum', city: 'Siem Reap', province: 'Siem Reap', postalCode: '17252', country: 'Cambodia' },
    ],
};

const shippingAddressSeed = async () => {
    for (const [email, addresses] of Object.entries(addressesByEmail)) {
        const user = await models.User.findOne({ where: { email } });
        if (!user) continue;
        if (await models.ShippingAddress.count({ where: { userId: user.id } })) {
            console.log(`Addresses for ${email}: already present, skipping`);
            continue;
        }
        await models.ShippingAddress.bulkCreate(addresses.map((a) => ({ ...a, userId: user.id })));
        console.log(`Addresses for ${email}: inserted ${addresses.length}`);
    }
};

export default shippingAddressSeed;
