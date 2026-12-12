import { useCallback, useEffect, useRef, useState } from 'react';
import { IMAGE_TYPES, appendImages } from '../../utils/images';
import shrinkImage from '../../utils/shrinkImage';
import Photo from './Photo';

const signature = (items) => items.map((i) => i.key).join('|');
const release = (items) => items.forEach((i) => i.file && URL.revokeObjectURL(i.src));

// State for a form's photos. items: { key, src, path } for stored photos and
// { key, src, file } for new ones; the first item is the cover.
export function usePhotos(max) {
    const [items, setItems] = useState([]);
    const [initial, setInitial] = useState('');
    const [errors, setErrors] = useState([]);
    const [busy, setBusy] = useState(false);
    const current = useRef([]);
    const session = useRef(0); // changes on reset, so photos still being prepared for a closed form are dropped
    const nextKey = useRef(0);

    const update = useCallback((next) => {
        current.current = next;
        setItems(next);
    }, []);

    useEffect(
        () => () => {
            session.current += 1;
            release(current.current);
        },
        []
    );

    // Start again from a record's stored photos (or none).
    const reset = useCallback(
        (paths = []) => {
            session.current += 1;
            release(current.current);
            const next = paths.map((path) => ({ key: path, src: path, path }));
            update(next);
            setInitial(signature(next));
            setErrors([]);
            setBusy(false);
        },
        [update]
    );

    const add = async (fileList) => {
        const files = Array.from(fileList || []);
        if (!files.length || busy) return;
        const mySession = session.current;
        // A single photo is replaced by the next one chosen.
        const room = max === 1 ? 1 : max - current.current.length;
        const problems = [];
        if (files.length > room) problems.push(max === 1 ? 'Only one image can be used' : `You can add up to ${max} photos`);

        setErrors([]);
        setBusy(true);
        for (const original of files.slice(0, room)) {
            try {
                const file = await shrinkImage(original);
                if (session.current !== mySession) return;
                nextKey.current += 1;
                const item = { key: `new-${nextKey.current}`, src: URL.createObjectURL(file), file };
                if (max === 1) release(current.current);
                update(max === 1 ? [item] : [...current.current, item]);
            } catch (err) {
                problems.push(`${original.name}: ${err.message}`);
            }
            if (session.current !== mySession) return;
        }
        setErrors(problems);
        setBusy(false);
    };

    const remove = (key) => {
        release(current.current.filter((i) => i.key === key));
        update(current.current.filter((i) => i.key !== key));
        setErrors([]);
    };

    const makeCover = (key) => {
        const cover = current.current.find((i) => i.key === key);
        if (cover) update([cover, ...current.current.filter((i) => i.key !== key)]);
    };

    const changed = signature(items) !== initial;
    // Adds the photos to a form, only when they were changed.
    const appendTo = (formData) => {
        if (changed) appendImages(formData, items);
    };

    return { items, max, errors, busy, changed, add, remove, makeCover, reset, appendTo };
}

// Choose, preview, remove and order photos. `photos` comes from usePhotos().
export default function PhotoPicker({ photos, id, label = 'Photos', disabled = false }) {
    const { items, max, errors, busy, add, remove, makeCover } = photos;
    const [dragOver, setDragOver] = useState(false);
    const listRef = useRef(null);
    const inputRef = useRef(null);
    const single = max === 1;
    const canAdd = single || items.length < max;
    const locked = disabled || busy;

    // The pressed button goes away with these actions, so keep focus inside the picker.
    const act = (action, key) => {
        action(key);
        setTimeout(() => (listRef.current || inputRef.current)?.focus(), 0);
    };

    return (
        <div className="ga-photos" role="group" aria-labelledby={`${id}-label`}>
            <div className="ga-photos__head">
                <span id={`${id}-label`} className="form-label mb-0">
                    {label}
                </span>
                {!single && (
                    <span className="ga-photos__count">
                        {items.length} of {max}
                    </span>
                )}
            </div>

            {items.length > 0 && (
                <ul className={`ga-photos__list ${single ? 'is-single' : ''}`} ref={listRef} tabIndex={-1} aria-label="Chosen photos">
                    {items.map((item, i) => (
                        <li key={item.key} className="ga-photos__item">
                            <div className="ga-photos__frame">
                                <Photo src={item.src} alt={single ? 'Chosen image' : `Photo ${i + 1}`} loading="eager" />
                                {i === 0 && !single && <span className="ga-photos__cover">Cover</span>}
                            </div>
                            <div className="ga-photos__actions">
                                {i > 0 && (
                                    <button type="button" className="btn btn-link btn-sm" onClick={() => act(makeCover, item.key)} disabled={locked}>
                                        Make cover<span className="ga-visually-hidden"> photo {i + 1}</span>
                                    </button>
                                )}
                                <button type="button" className="btn btn-link btn-sm ga-photos__remove" onClick={() => act(remove, item.key)} disabled={locked}>
                                    Remove<span className="ga-visually-hidden"> {single ? 'image' : `photo ${i + 1}`}</span>
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {canAdd && (
                <label
                    className={`ga-photos__drop ${dragOver ? 'is-over' : ''} ${items.length ? 'is-compact' : ''}`}
                    onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(false);
                        if (!locked) add(e.dataTransfer.files);
                    }}
                >
                    <input
                        ref={inputRef}
                        id={id}
                        type="file"
                        accept={IMAGE_TYPES.join(',')}
                        multiple={!single}
                        className="ga-visually-hidden"
                        disabled={locked}
                        aria-describedby={errors.length ? `${id}-error` : undefined}
                        onChange={(e) => {
                            add(e.target.files);
                            e.target.value = ''; // so the same file can be chosen again
                        }}
                    />
                    {!items.length && <i className="fa-regular fa-image ga-photos__icon" aria-hidden="true" />}
                    <span className="ga-photos__title">
                        {items.length ? (single ? 'Choose a different image' : 'Add more photos') : single ? 'Drag an image here or click to browse' : 'Drag photos here or click to browse'}
                    </span>
                    <span className="ga-photos__hint">JPG, PNG, WebP or GIF, up to 15 MB{single ? '' : ' each'}</span>
                </label>
            )}

            <p className="ga-photos__status" role="status">
                {busy ? 'Preparing photos…' : ''}
            </p>
            {errors.length > 0 && (
                <div className="invalid-feedback d-block" id={`${id}-error`} role="alert">
                    {errors.map((message, i) => (
                        <div key={i}>{message}</div>
                    ))}
                </div>
            )}
        </div>
    );
}
