import { useEffect, useState } from 'react';
import Modal from './Modal';
import Photo from './Photo';

// A listing's photos: the large one opens full size; with several there are
// previous/next buttons, thumbnails and arrow keys. Photos that can't load are left out.
export default function Gallery({ images, title, icon = 'fa-regular fa-image' }) {
    const [failed, setFailed] = useState([]);
    const [selected, setSelected] = useState(0);
    const [zoomed, setZoomed] = useState(false);

    const photos = images.filter((src) => !failed.includes(src));
    const count = photos.length;
    const index = Math.min(selected, Math.max(0, count - 1));
    const src = photos[index];
    const many = count > 1;
    const go = (step) => setSelected((index + step + count) % count);
    const fail = (path) => setFailed((list) => (list.includes(path) ? list : [...list, path]));

    const onArrows = (e) => {
        if (!many || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
        e.preventDefault();
        go(e.key === 'ArrowLeft' ? -1 : 1);
    };

    // In the full-size view focus sits on the dialog itself, so listen on the window.
    useEffect(() => {
        if (!zoomed) return undefined;
        window.addEventListener('keydown', onArrows);
        return () => window.removeEventListener('keydown', onArrows);
    });

    if (!count) {
        return (
            <div className="ga-gallery__empty">
                <i className={icon} aria-hidden="true" />
                <span>No photo provided</span>
            </div>
        );
    }

    const alt = many ? `${title}, photo ${index + 1} of ${count}` : title;
    const arrows = many && (
        <>
            <button type="button" className="ga-gallery__arrow ga-gallery__arrow--prev" onClick={() => go(-1)} aria-label="Previous photo">
                <i className="fa-solid fa-chevron-left" aria-hidden="true" />
            </button>
            <button type="button" className="ga-gallery__arrow ga-gallery__arrow--next" onClick={() => go(1)} aria-label="Next photo">
                <i className="fa-solid fa-chevron-right" aria-hidden="true" />
            </button>
        </>
    );

    return (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions
        <div className="ga-gallery" onKeyDown={zoomed ? undefined : onArrows}>
            <div className="ga-gallery__main">
                <button type="button" className="ga-gallery__open" onClick={() => setZoomed(true)} aria-label="Enlarge photo">
                    <Photo key={src} src={src} alt={alt} loading="eager" onError={() => fail(src)} />
                    <span className="ga-gallery__zoom" aria-hidden="true">
                        {many ? `${index + 1} / ${count}` : 'View full photo'}
                    </span>
                </button>
                {arrows}
            </div>

            {many && (
                <ul className="ga-gallery__thumbs" aria-label="Photos">
                    {photos.map((path, i) => (
                        <li key={path}>
                            <button type="button" className="ga-gallery__thumb" onClick={() => setSelected(i)} aria-current={i === index ? 'true' : undefined} aria-label={`Show photo ${i + 1}`}>
                                <Photo src={path} alt="" onError={() => fail(path)} />
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <Modal show={zoomed} onHide={() => setZoomed(false)} centered size="xl" contentClassName="ga-lightbox" aria-label="Photo">
                <Modal.Header closeButton closeVariant="white">
                    <Modal.Title as="h2" className="h6 mb-0">
                        {title}
                        {many && ` (${index + 1} of ${count})`}
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Photo key={src} src={src} alt={alt} loading="eager" />
                    {arrows}
                </Modal.Body>
            </Modal>
        </div>
    );
}
