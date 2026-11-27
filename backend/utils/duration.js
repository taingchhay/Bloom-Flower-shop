/** "24h", "7d", "30m", "3600" (seconds, like jsonwebtoken) → milliseconds. */
export function durationToMs(value, fallbackMs = 24 * 60 * 60 * 1000) {
    const match = /^(\d+)\s*(s|m|h|d)?$/i.exec(String(value ?? '').trim());
    if (!match) return fallbackMs;
    const unit = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[(match[2] || 's').toLowerCase()];
    return Number(match[1]) * unit;
}
