// Page numbers with prev/next and ellipses. Renders nothing for a single page.
export const pageItems = (page, total) => {
    const pages = new Set([1, total, page - 1, page, page + 1]);
    const list = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
    const out = [];
    list.forEach((p, i) => {
        if (i > 0 && p - list[i - 1] > 1) out.push(`gap-${p}`);
        out.push(p);
    });
    return out;
};

// Slices `items` for the current page.
export const paginate = (items, page, perPage) => items.slice((page - 1) * perPage, page * perPage);

export default function Pagination({ page, totalPages, onChange, label = 'Pagination', className = '' }) {
    if (!totalPages || totalPages <= 1) return null;
    const go = (p) => {
        if (p >= 1 && p <= totalPages && p !== page) onChange(p);
    };
    return (
        <nav aria-label={label} className={`ga-pagination ${className}`}>
            <ul className="pagination justify-content-center flex-wrap mb-0">
                <li className={`page-item ${page === 1 ? 'disabled' : ''}`}>
                    <button type="button" className="page-link" onClick={() => go(page - 1)} disabled={page === 1} aria-label="Previous page">
                        <i className="fa-solid fa-chevron-left" aria-hidden="true" />
                    </button>
                </li>
                {pageItems(page, totalPages).map((p) =>
                    typeof p === 'string' ? (
                        <li key={p} className="page-item disabled" aria-hidden="true">
                            <span className="page-link">…</span>
                        </li>
                    ) : (
                        <li key={p} className={`page-item ${p === page ? 'active' : ''}`}>
                            <button
                                type="button"
                                className="page-link"
                                onClick={() => go(p)}
                                aria-current={p === page ? 'page' : undefined}
                                aria-label={`Page ${p}`}
                            >
                                {p}
                            </button>
                        </li>
                    )
                )}
                <li className={`page-item ${page === totalPages ? 'disabled' : ''}`}>
                    <button type="button" className="page-link" onClick={() => go(page + 1)} disabled={page === totalPages} aria-label="Next page">
                        <i className="fa-solid fa-chevron-right" aria-hidden="true" />
                    </button>
                </li>
            </ul>
        </nav>
    );
}
