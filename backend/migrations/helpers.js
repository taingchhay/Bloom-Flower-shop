/**
 * Shared helpers for migrations and the pre-flight check.
 * (File name doesn't start with a digit, so umzug doesn't treat it as a migration.)
 */

/**
 * Looks up the real type of orders."orderStatus" in the current schema.
 * Returns null if the column doesn't exist, otherwise
 * { typeName, isEnum, labels } — labels are the enum values in order.
 */
export async function findOrderStatusType(sequelize, transaction) {
    const [rows] = await sequelize.query(`
        SELECT t.typname AS "typeName",
               t.typtype AS "typeKind",
               string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder) AS labels
        FROM pg_attribute a
        JOIN pg_class c ON c.oid = a.attrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_type t ON t.oid = a.atttypid
        LEFT JOIN pg_enum e ON e.enumtypid = t.oid
        WHERE c.relname = 'orders' AND n.nspname = current_schema()
          AND a.attname = 'orderStatus' AND NOT a.attisdropped
        GROUP BY t.typname, t.typtype`, { transaction });

    if (rows.length === 0) return null;
    const [row] = rows;
    return {
        typeName: row.typeName,
        isEnum: row.typeKind === 'e',
        labels: row.labels ? row.labels.split(',') : [],
    };
}

/**
 * Throws a clear error unless orders."orderStatus" is an enum we can convert.
 * Used by the migration before it changes anything.
 */
export async function requireOrderStatusEnum(sequelize, transaction) {
    const info = await findOrderStatusType(sequelize, transaction);
    if (!info) {
        throw new Error('Pre-flight failed: column orders."orderStatus" was not found. Nothing was changed. Check that you are connected to the right database.');
    }
    if (!info.isEnum) {
        throw new Error(`Pre-flight failed: orders."orderStatus" has type "${info.typeName}", expected a Postgres enum. Nothing was changed. Convert it to an enum manually or contact the developer.`);
    }
    return info;
}
