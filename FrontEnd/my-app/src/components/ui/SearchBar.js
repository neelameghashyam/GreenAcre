import { useEffect, useMemo, useRef, useState } from 'react';
import debounce from 'lodash.debounce';

// Search input with an icon. onSearch is debounced; the input itself stays responsive.
export default function SearchBar({ value = '', onSearch, placeholder = 'Search…', label = 'Search', delay = 250, id = 'ga-search', className = '' }) {
    const [text, setText] = useState(value);
    const onSearchRef = useRef(onSearch);
    onSearchRef.current = onSearch;
    const emit = useMemo(() => debounce((v) => onSearchRef.current(v), delay), [delay]);

    useEffect(() => setText(value), [value]);
    useEffect(() => () => emit.cancel(), [emit]);

    return (
        <div className={`ga-search ${className}`}>
            <label htmlFor={id} className="ga-visually-hidden">
                {label}
            </label>
            <i className="fa-solid fa-magnifying-glass ga-search__icon" aria-hidden="true" />
            <input
                id={id}
                type="search"
                className="form-control ga-search__input"
                placeholder={placeholder}
                value={text}
                onChange={(e) => {
                    setText(e.target.value);
                    emit(e.target.value);
                }}
            />
        </div>
    );
}
