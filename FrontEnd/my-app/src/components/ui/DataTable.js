import { useMemo, useState } from 'react';

// Client-side table. columns: [{ key, header, render(row), sortValue(row), className }].
// Under 768px rows stack into cards (each cell shows its header via data-label).
export default function DataTable({ columns, rows, rowKey = (r) => r._id, empty, caption, className = '', rowClassName }) {
    const [sort, setSort] = useState(null); // { key, dir }

    const sorted = useMemo(() => {
        if (!sort) return rows;
        const col = columns.find((c) => c.key === sort.key);
        if (!col?.sortValue) return rows;
        const dir = sort.dir === 'asc' ? 1 : -1;
        return [...rows].sort((a, b) => {
            const va = col.sortValue(a);
            const vb = col.sortValue(b);
            if (va === vb) return 0;
            if (va === null || va === undefined) return 1;
            if (vb === null || vb === undefined) return -1;
            return va > vb ? dir : -dir;
        });
    }, [rows, sort, columns]);

    const toggle = (key) => setSort((s) => (s?.key === key ? (s.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' }));

    if (!rows.length && empty) return empty;

    return (
        <div className={`ga-table-wrap ${className}`}>
            <table className="table ga-table align-middle mb-0">
                {caption && <caption className="ga-visually-hidden">{caption}</caption>}
                <thead>
                    <tr>
                        {columns.map((c) => {
                            const active = sort?.key === c.key;
                            return (
                                <th
                                    key={c.key}
                                    scope="col"
                                    className={c.className}
                                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                                >
                                    {c.sortValue ? (
                                        <button type="button" className="ga-table__sort" onClick={() => toggle(c.key)}>
                                            {c.header}
                                            <i
                                                className={`fa-solid ${active ? (sort.dir === 'asc' ? 'fa-arrow-up' : 'fa-arrow-down') : 'fa-sort'}`}
                                                aria-hidden="true"
                                            />
                                        </button>
                                    ) : (
                                        c.header
                                    )}
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {sorted.map((row) => (
                        <tr key={rowKey(row)} className={rowClassName ? rowClassName(row) : undefined}>
                            {columns.map((c) => (
                                <td key={c.key} data-label={typeof c.header === 'string' ? c.header : c.label || ''} className={c.className}>
                                    {c.render ? c.render(row) : row[c.key]}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
