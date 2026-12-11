import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Offcanvas from 'react-bootstrap/Offcanvas';
import axios from '../config/axios';
import statesData from '../StatesAndDistricts.json';
import { PROPERTY_TYPES, PURPOSES, UNITS } from '../utils/labels';
import { areaInAcres, formatINR } from '../utils/format';
import { CardGridSkeleton, EmptyState, ErrorState, PageHeader, Pagination, PropertyCard, SearchBar, paginate } from '../components/ui';
import '../styles/pages/properties.css';

const PER_PAGE = 12;
const VIEW_KEY = 'ga.properties.view';

const SORTS = {
    newest: { label: 'Newest first', fn: (a, b) => new Date(b.createdAt) - new Date(a.createdAt) },
    priceAsc: { label: 'Price: low to high', fn: (a, b) => (a.price || 0) - (b.price || 0) },
    priceDesc: { label: 'Price: high to low', fn: (a, b) => (b.price || 0) - (a.price || 0) },
    views: { label: 'Most viewed', fn: (a, b) => (b.views || 0) - (a.views || 0) },
    area: {
        label: 'Largest area',
        fn: (a, b) => (areaInAcres(b.area, b.unitMeasurement) || 0) - (areaInAcres(a.area, a.unitMeasurement) || 0),
    },
};

// Filter keys kept in the URL so a filtered list can be shared.
const FILTER_KEYS = ['q', 'purpose', 'type', 'state', 'district', 'minPrice', 'maxPrice', 'minArea', 'maxArea', 'unit'];

const num = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));
const norm = (s) => (s || '').toString().toLowerCase();

export default function Home() {
    const [params, setParams] = useSearchParams();
    const [posts, setPosts] = useState(null); // null = loading
    const [error, setError] = useState(false);
    const [showFilters, setShowFilters] = useState(false);
    const [view, setView] = useState(() => {
        try {
            return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
        } catch {
            return 'grid';
        }
    });
    const resultsRef = useRef(null);

    const f = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || '']));
    const unit = f.unit || 'acres';
    const sort = SORTS[params.get('sort')] ? params.get('sort') : 'newest';
    const page = Math.max(1, Number(params.get('page')) || 1);

    const update = useCallback(
        (changes, { keepPage = false } = {}) => {
            setParams(
                (prev) => {
                    const next = new URLSearchParams(prev);
                    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
                    if (!keepPage) next.delete('page');
                    return next;
                },
                { replace: true }
            );
        },
        [setParams]
    );

    const load = useCallback(async () => {
        setError(false);
        setPosts(null);
        try {
            const response = await axios.get('/api/property/posts');
            setPosts(response.data.filter((post) => post.approved));
        } catch (err) {
            console.error('Error fetching posts:', err);
            setError(true);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const changeView = (v) => {
        setView(v);
        try {
            localStorage.setItem(VIEW_KEY, v);
        } catch {
            /* storage unavailable: keep the choice for this visit only */
        }
    };

    const districts = useMemo(() => statesData.find((s) => s.state === f.state)?.districts || [], [f.state]);

    const filtered = useMemo(() => {
        if (!posts) return [];
        const q = norm(f.q).trim();
        const minP = num(f.minPrice);
        const maxP = num(f.maxPrice);
        // Area bounds are entered in `unit`; compare everything in acres.
        const minA = num(f.minArea) !== null ? areaInAcres(f.minArea, unit) : null;
        const maxA = num(f.maxArea) !== null ? areaInAcres(f.maxArea, unit) : null;
        return posts
            .filter((p) => {
                if (q && ![p.description, p.address, p.city, p.state, p.pincode, p.propertyType].some((v) => norm(v).includes(q))) return false;
                if (f.purpose && p.type !== f.purpose) return false;
                if (f.type && norm(p.propertyType).replace(/\s+/g, '') !== norm(f.type).replace(/\s+/g, '')) return false;
                if (f.state && p.state !== f.state) return false;
                if (f.district && p.city !== f.district) return false;
                if (minP !== null && !(p.price >= minP)) return false;
                if (maxP !== null && !(p.price <= maxP)) return false;
                if (minA !== null || maxA !== null) {
                    const a = areaInAcres(p.area, p.unitMeasurement);
                    if (a === null) return false;
                    if (minA !== null && a < minA - 1e-9) return false;
                    if (maxA !== null && a > maxA + 1e-9) return false;
                }
                return true;
            })
            .sort(SORTS[sort].fn);
    }, [posts, f.q, f.purpose, f.type, f.state, f.district, f.minPrice, f.maxPrice, f.minArea, f.maxArea, unit, sort]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    const currentPage = Math.min(page, totalPages);
    const pageItems = paginate(filtered, currentPage, PER_PAGE);

    const goToPage = (p) => {
        update({ page: p > 1 ? String(p) : '' }, { keepPage: true });
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const clearAll = () => setParams(sort !== 'newest' ? { sort } : {}, { replace: true });

    // Chips for every active filter, each removable on its own.
    const active = [
        f.q && { key: 'q', label: `“${f.q}”` },
        f.purpose && { key: 'purpose', label: PURPOSES[f.purpose] || f.purpose },
        f.type && { key: 'type', label: f.type },
        f.state && { key: 'state', label: f.state, also: { district: '' } },
        f.district && { key: 'district', label: f.district },
        (f.minPrice || f.maxPrice) && {
            key: 'price',
            label: `Price ${f.minPrice ? formatINR(f.minPrice, { compact: true }) : 'any'} – ${f.maxPrice ? formatINR(f.maxPrice, { compact: true }) : 'any'}`,
            clear: { minPrice: '', maxPrice: '' },
        },
        (f.minArea || f.maxArea) && {
            key: 'area',
            label: `Area ${f.minArea || 'any'} – ${f.maxArea || 'any'} ${unit}`,
            clear: { minArea: '', maxArea: '' },
        },
    ].filter(Boolean);

    const filterPanel = (
        <form
            className="props-filters"
            onSubmit={(e) => {
                e.preventDefault();
                setShowFilters(false);
                resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            aria-label="Filter properties"
        >
            <fieldset className="props-filters__group">
                <legend>Purpose</legend>
                <div className="ga-chips">
                    {Object.entries(PURPOSES).map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            className="ga-chip"
                            aria-pressed={f.purpose === value}
                            onClick={() => update({ purpose: f.purpose === value ? '' : value })}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </fieldset>

            <div className="props-filters__group">
                <label htmlFor="propertyType" className="form-label">
                    Property Type
                </label>
                <select id="propertyType" className="form-select" value={f.type} onChange={(e) => update({ type: e.target.value })}>
                    <option value="">All types</option>
                    {PROPERTY_TYPES.map((t) => (
                        <option key={t} value={t}>
                            {t}
                        </option>
                    ))}
                </select>
            </div>

            <div className="props-filters__group">
                <label htmlFor="state" className="form-label">
                    State
                </label>
                <select id="state" className="form-select" value={f.state} onChange={(e) => update({ state: e.target.value, district: '' })}>
                    <option value="">All states</option>
                    {statesData.map((st) => (
                        <option key={st.state} value={st.state}>
                            {st.state}
                        </option>
                    ))}
                </select>
            </div>

            <div className="props-filters__group">
                <label htmlFor="district" className="form-label">
                    District
                </label>
                <select id="district" className="form-select" value={f.district} onChange={(e) => update({ district: e.target.value })} disabled={!f.state}>
                    <option value="">{f.state ? 'All districts' : 'Choose a state first'}</option>
                    {districts.map((d) => (
                        <option key={d} value={d}>
                            {d}
                        </option>
                    ))}
                </select>
            </div>

            <fieldset className="props-filters__group">
                <legend>Price (₹)</legend>
                <div className="props-filters__range">
                    <label className="ga-visually-hidden" htmlFor="minPrice">
                        Minimum price
                    </label>
                    <input
                        id="minPrice"
                        type="number"
                        min="0"
                        inputMode="numeric"
                        className="form-control"
                        placeholder="Min"
                        value={f.minPrice}
                        onChange={(e) => update({ minPrice: e.target.value })}
                    />
                    <span aria-hidden="true">–</span>
                    <label className="ga-visually-hidden" htmlFor="maxPrice">
                        Maximum price
                    </label>
                    <input
                        id="maxPrice"
                        type="number"
                        min="0"
                        inputMode="numeric"
                        className="form-control"
                        placeholder="Max"
                        value={f.maxPrice}
                        onChange={(e) => update({ maxPrice: e.target.value })}
                    />
                </div>
            </fieldset>

            <fieldset className="props-filters__group">
                <legend>Area</legend>
                <div className="props-filters__range">
                    <label className="ga-visually-hidden" htmlFor="minArea">
                        Minimum area
                    </label>
                    <input
                        id="minArea"
                        type="number"
                        min="0"
                        step="any"
                        className="form-control"
                        placeholder="Min"
                        value={f.minArea}
                        onChange={(e) => update({ minArea: e.target.value })}
                    />
                    <span aria-hidden="true">–</span>
                    <label className="ga-visually-hidden" htmlFor="maxArea">
                        Maximum area
                    </label>
                    <input
                        id="maxArea"
                        type="number"
                        min="0"
                        step="any"
                        className="form-control"
                        placeholder="Max"
                        value={f.maxArea}
                        onChange={(e) => update({ maxArea: e.target.value })}
                    />
                </div>
                <label htmlFor="areaUnit" className="ga-visually-hidden">
                    Area unit
                </label>
                <select id="areaUnit" className="form-select mt-2" value={unit} onChange={(e) => update({ unit: e.target.value === 'acres' ? '' : e.target.value })}>
                    {Object.entries(UNITS).map(([value, label]) => (
                        <option key={value} value={value}>
                            {label}
                        </option>
                    ))}
                </select>
                <p className="props-filters__hint">Listings in other units are converted for comparison.</p>
            </fieldset>

            <div className="props-filters__actions">
                <button type="submit" className="btn btn-primary">
                    Search
                </button>
                <button type="button" className="btn btn-link" onClick={clearAll} disabled={active.length === 0}>
                    Clear all
                </button>
            </div>
        </form>
    );

    const resultCount = posts ? `${filtered.length} ${filtered.length === 1 ? 'property' : 'properties'}` : 'Loading listings…';

    return (
        <div className="page-properties ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Properties' }]}
                eyebrow="Marketplace"
                title="Agricultural properties"
                subtitle="Farm land, dairy and poultry farms and agri-industrial plots, reviewed by our moderators."
            />

            <div className="props-layout">
                <Offcanvas show={showFilters} onHide={() => setShowFilters(false)} responsive="lg" placement="start" className="props-sidebar" aria-labelledby="props-filters-title">
                    <Offcanvas.Header closeButton>
                        <Offcanvas.Title as="h2" id="props-filters-title" className="h5 mb-0">
                            Filters
                        </Offcanvas.Title>
                    </Offcanvas.Header>
                    <Offcanvas.Body>{filterPanel}</Offcanvas.Body>
                </Offcanvas>

                <section className="props-results" ref={resultsRef} aria-label="Results">
                    <div className="ga-toolbar props-toolbar">
                        <SearchBar
                            id="props-search"
                            value={f.q}
                            onSearch={(v) => update({ q: v.trim() })}
                            placeholder="Search by place, pincode or description"
                            label="Search properties"
                        />
                        <button type="button" className="btn btn-outline-primary d-lg-none" onClick={() => setShowFilters(true)} aria-controls="props-filters-title">
                            <i className="fa-solid fa-sliders me-2" aria-hidden="true" />
                            Filters{active.length > 0 && ` (${active.length})`}
                        </button>
                        <label htmlFor="props-sort" className="ga-visually-hidden">
                            Sort by
                        </label>
                        <select id="props-sort" className="form-select" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}>
                            {Object.entries(SORTS).map(([k, s]) => (
                                <option key={k} value={k}>
                                    {s.label}
                                </option>
                            ))}
                        </select>
                        <div className="props-view" role="group" aria-label="Layout">
                            <button type="button" className="props-view__btn" aria-pressed={view === 'grid'} aria-label="Grid view" onClick={() => changeView('grid')}>
                                <i className="fa-solid fa-table-cells-large" aria-hidden="true" />
                            </button>
                            <button type="button" className="props-view__btn" aria-pressed={view === 'list'} aria-label="List view" onClick={() => changeView('list')}>
                                <i className="fa-solid fa-list" aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    <div className="props-summary">
                        <p className="props-summary__count" aria-live="polite">
                            {resultCount}
                        </p>
                        {active.length > 0 && (
                            <ul className="ga-chips props-summary__chips" aria-label="Active filters">
                                {active.map((a) => (
                                    <li key={a.key}>
                                        <button
                                            type="button"
                                            className="ga-chip ga-chip--removable"
                                            onClick={() => update(a.clear || { [a.key]: '', ...(a.also || {}) })}
                                            aria-label={`Remove filter ${a.label}`}
                                        >
                                            {a.label}
                                            <i className="fa-solid fa-xmark" aria-hidden="true" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {error ? (
                        <ErrorState title="Couldn't load properties" onRetry={load} />
                    ) : posts === null ? (
                        <CardGridSkeleton count={6} className="ga-grid ga-grid--3 props-grid" />
                    ) : filtered.length === 0 ? (
                        <EmptyState
                            icon="fa-solid fa-magnifying-glass-location"
                            title={posts.length ? 'No properties match' : 'No properties listed yet'}
                            action={
                                active.length > 0 ? (
                                    <button type="button" className="btn btn-primary" onClick={clearAll}>
                                        Clear filters
                                    </button>
                                ) : null
                            }
                        >
                            {posts.length ? 'Try widening your search or removing a filter.' : 'New listings appear here once a moderator approves them.'}
                        </EmptyState>
                    ) : (
                        <>
                            <div className={view === 'list' ? 'props-list' : 'ga-grid props-grid'}>
                                {pageItems.map((post) => (
                                    <PropertyCard key={post._id} post={post} layout={view} />
                                ))}
                            </div>
                            <Pagination page={currentPage} totalPages={totalPages} onChange={goToPage} label="Property pages" className="mt-5" />
                        </>
                    )}
                </section>
            </div>
        </div>
    );
}
