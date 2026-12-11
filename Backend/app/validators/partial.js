// Turns a "create" schema into an "edit" schema: every field becomes optional,
// but any field that IS sent must still pass the original rules.
export const toPartialSchema = (schema) =>
    Object.fromEntries(
        Object.entries(schema).map(([field, rules]) => {
            const { exists, ...rest } = rules;
            return [field, { ...rest, optional: true }];
        })
    );
