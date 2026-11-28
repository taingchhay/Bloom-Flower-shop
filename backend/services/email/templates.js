/**
 * Email templates: simple branded HTML plus a plain-text version.
 * Everything comes from config/store.js; all user content is escaped.
 * No external images except the optional STORE_LOGO_URL.
 */

import store from '../../config/store.js';

export const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const money = (amount) =>
    new Intl.NumberFormat(store.locale, { style: 'currency', currency: store.currency }).format(Number(amount) || 0);

export const orderNumber = (id) => `#${String(id).padStart(5, '0')}`;

const formatDay = (isoDate) => (isoDate
    ? new Intl.DateTimeFormat(store.locale, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`))
    : '');

const formatSlot = (slot) => (slot ? slot.replace('-', ' – ') : '');

const addressLines = (a) => (a
    ? [a.recipientName && `${a.recipientName}${a.recipientPhone ? ` · ${a.recipientPhone}` : ''}`,
        [a.street, a.commune, a.city, a.province, a.postalCode, a.country].filter(Boolean).join(', ')].filter(Boolean)
    : []);

/** Wraps body HTML in the shared branded layout. */
function layout({ title, bodyHtml, bodyText }) {
    const brand = escapeHtml(store.name);
    const header = store.logoUrl
        ? `<img src="${escapeHtml(store.logoUrl)}" alt="${brand}" height="32" style="display:block;height:32px">`
        : `<span style="font-family:Georgia,serif;font-size:22px;font-weight:600;color:#1f2328">${brand}</span>`;
    const contact = store.contactEmail
        ? `Questions? Reply to this email or write to <a href="mailto:${escapeHtml(store.contactEmail)}" style="color:#264f37">${escapeHtml(store.contactEmail)}</a>.`
        : '';

    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:#fbf8f4;font-family:Arial,Helvetica,sans-serif;color:#1f2328">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf8f4;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px">
        <tr><td style="padding:24px 28px;border-bottom:1px solid #e7e5e4">${header}</td></tr>
        <tr><td style="padding:28px;font-size:15px;line-height:1.6">
          <h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:22px;font-weight:600">${escapeHtml(title)}</h1>
          ${bodyHtml}
        </td></tr>
        <tr><td style="padding:20px 28px;border-top:1px solid #e7e5e4;font-size:13px;color:#57534e">${contact}</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

    const text = [store.name, '', title, '', bodyText, '', store.contactEmail ? `Questions? Write to ${store.contactEmail}` : '']
        .join('\n').trim();
    return { html, text };
}

const button = (href, label) =>
    `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;background:#be3f6a;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">${escapeHtml(label)}</a></p>`;

const p = (text) => `<p style="margin:0 0 12px">${text}</p>`;

// ---------------------------------------------------------------- accounts

export function passwordResetEmail({ username, link, minutes }) {
    const title = 'Reset your password';
    return {
        subject: `${store.name}: reset your password`,
        ...layout({
            title,
            bodyHtml: p(`Hi ${escapeHtml(username)},`)
                + p('We received a request to reset the password for your account. Use the button below to choose a new one.')
                + button(link, 'Choose a new password')
                + p(`This link works once and expires in ${minutes} minutes. If you didn’t ask for this, you can ignore this email — your password won’t change.`),
            bodyText: `Hi ${username},\n\nUse this link to choose a new password (works once, expires in ${minutes} minutes):\n${link}\n\nIf you didn't ask for this, ignore this email.`,
        }),
    };
}

export function googleAccountResetEmail({ username, loginLink }) {
    const title = 'Sign in with Google';
    return {
        subject: `${store.name}: how to sign in`,
        ...layout({
            title,
            bodyHtml: p(`Hi ${escapeHtml(username)},`)
                + p('Someone asked to reset the password for this email address. Your account uses Google Sign-In, so it has no password to reset.')
                + p('To sign in, choose <strong>Sign in with Google</strong> on the login page.')
                + button(loginLink, 'Go to login'),
            bodyText: `Hi ${username},\n\nYour account uses Google Sign-In, so it has no password to reset. Choose "Sign in with Google" on the login page:\n${loginLink}`,
        }),
    };
}

// ---------------------------------------------------------------- orders

function orderSummary(order) {
    const items = order.OrderItems || [];
    const pickup = order.fulfillmentMethod === 'pickup';
    const rows = items.map((i) => `<tr>
        <td style="padding:6px 0">${escapeHtml(i.quantity)} × ${escapeHtml(i.flowerName)}</td>
        <td style="padding:6px 0;text-align:right">${money(i.totalPrice)}</td></tr>`).join('');
    const totalRow = (label, value, bold) => `<tr><td style="padding:4px 0;${bold ? 'font-weight:bold' : 'color:#57534e'}">${label}</td><td style="padding:4px 0;text-align:right;${bold ? 'font-weight:bold' : ''}">${value}</td></tr>`;
    const when = `${formatDay(order.deliveryDate)}, ${formatSlot(order.deliverySlot)}`;
    const where = pickup
        ? `Pickup in store${store.address ? ` — ${escapeHtml(store.address)}` : ''}`
        : addressLines(order.addressSnapshot).map(escapeHtml).join('<br>');

    const html = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;border-top:1px solid #e7e5e4;border-bottom:1px solid #e7e5e4">${rows}</table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${totalRow('Subtotal', money(order.subtotal))}
        ${totalRow(pickup ? 'Pickup' : 'Delivery', money(order.shippingFee))}
        ${totalRow('Tax', money(order.tax))}
        ${totalRow('Total', money(order.total), true)}
      </table>
      <p style="margin:20px 0 4px;font-weight:bold">${pickup ? 'Pickup' : 'Delivery'}</p>
      <p style="margin:0 0 12px">${escapeHtml(when)}<br>${where}</p>
      ${order.cardMessage ? `<p style="margin:0 0 12px;color:#57534e">Card message: “${escapeHtml(order.cardMessage)}”</p>` : ''}`;

    const text = [
        ...items.map((i) => `${i.quantity} x ${i.flowerName}  ${money(i.totalPrice)}`),
        '',
        `Subtotal ${money(order.subtotal)}`,
        `${pickup ? 'Pickup' : 'Delivery'} ${money(order.shippingFee)}`,
        `Tax ${money(order.tax)}`,
        `Total ${money(order.total)}`,
        '',
        `${pickup ? 'Pickup' : 'Delivery'}: ${when}`,
        pickup ? `Pickup in store${store.address ? ` — ${store.address}` : ''}` : addressLines(order.addressSnapshot).join('\n'),
        order.cardMessage ? `Card message: "${order.cardMessage}"` : '',
    ].filter((line) => line !== null).join('\n');

    return { html, text };
}

const orderLink = (order) => `${store.frontendUrl}/orders/${order.id}`;

export function orderReceivedEmail(order) {
    const number = orderNumber(order.id);
    const summary = orderSummary(order);
    return {
        subject: `${store.name}: order ${number} received`,
        ...layout({
            title: `Thank you — order ${number} received`,
            bodyHtml: p('We’ve received your order. It is <strong>awaiting payment verification</strong>: we’ll check your transfer and email you once it’s confirmed.')
                + summary.html + button(orderLink(order), 'View your order'),
            bodyText: `We've received your order ${number}. It is awaiting payment verification: we'll email you once it's confirmed.\n\n${summary.text}\n\nView your order: ${orderLink(order)}`,
        }),
    };
}

export function paymentConfirmedEmail(order) {
    const number = orderNumber(order.id);
    const summary = orderSummary(order);
    return {
        subject: `${store.name}: payment confirmed for order ${number}`,
        ...layout({
            title: 'Payment confirmed',
            bodyHtml: p(`Thank you — we’ve received your payment for order ${number}. Our florists will prepare your flowers for the date below.`)
                + summary.html + button(orderLink(order), 'View your order'),
            bodyText: `We've received your payment for order ${number}. Our florists will prepare your flowers.\n\n${summary.text}\n\nView your order: ${orderLink(order)}`,
        }),
    };
}

export function statusUpdateEmail(order, status, reason) {
    const number = orderNumber(order.id);
    const pickup = order.fulfillmentMethod === 'pickup';
    const copy = {
        out_for_delivery: pickup
            ? { title: 'Your flowers are ready for pickup', line: `Order ${number} is ready. You can collect it${store.address ? ` at ${store.address}` : ' in store'}.` }
            : { title: 'Your flowers are on the way', line: `Order ${number} is out for delivery today.` },
        delivered: pickup
            ? { title: 'Order picked up', line: `Order ${number} has been picked up. We hope you love your flowers!` }
            : { title: 'Order delivered', line: `Order ${number} has been delivered. We hope they love the flowers!` },
        cancelled: { title: `Order ${number} cancelled`, line: `Order ${number} has been cancelled.` },
    }[status];
    if (!copy) return null;

    const reasonHtml = status === 'cancelled' && reason ? p(`Reason: ${escapeHtml(reason)}`) : '';
    const refundHtml = status === 'cancelled' && order.paymentStatus === 'completed'
        ? p('You paid for this order, so we will contact you about the refund.') : '';
    return {
        subject: `${store.name}: ${copy.title.toLowerCase()}`,
        ...layout({
            title: copy.title,
            bodyHtml: p(escapeHtml(copy.line)) + reasonHtml + refundHtml + button(orderLink(order), 'View your order'),
            bodyText: [copy.line, status === 'cancelled' && reason ? `Reason: ${reason}` : '',
                status === 'cancelled' && order.paymentStatus === 'completed' ? 'You paid for this order, so we will contact you about the refund.' : '',
                `View your order: ${orderLink(order)}`].filter(Boolean).join('\n\n'),
        }),
    };
}

export function newOrderShopEmail(order) {
    const number = orderNumber(order.id);
    const summary = orderSummary(order);
    const customer = order.User ? `${order.User.username} <${order.User.email}>` : '';
    const adminLink = `${store.frontendUrl}/admin/orders?order=${order.id}`;
    return {
        subject: `New order ${number} — ${money(order.total)}, awaiting payment check`,
        ...layout({
            title: `New order ${number}`,
            bodyHtml: p(`Customer: ${escapeHtml(customer)}`)
                + (order.paymentReference ? p(`Payment reference: ${escapeHtml(order.paymentReference)}`) : p('No payment reference given.'))
                + summary.html + button(adminLink, 'Open in admin'),
            bodyText: `Customer: ${customer}\n${order.paymentReference ? `Payment reference: ${order.paymentReference}` : 'No payment reference given.'}\n\n${summary.text}\n\nOpen in admin: ${adminLink}`,
        }),
    };
}
