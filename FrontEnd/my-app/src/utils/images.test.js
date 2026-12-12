import { API_URL } from '../config/axios';
import fileUrl from './fileUrl';
import { appendImages, coverOf, imagesOf } from './images';

jest.mock('../config/axios', () => ({ API_URL: 'http://api.test' }));

describe('fileUrl', () => {
    test('puts the API address in front of stored paths', () => {
        expect(fileUrl('/api/image/abc')).toBe(`${API_URL}/api/image/abc`);
    });
    test('leaves complete URLs alone', () => {
        ['data:image/png;base64,AAAA', 'blob:http://x/1', 'https://cdn.test/a.jpg'].forEach((url) => expect(fileUrl(url)).toBe(url));
    });
    test('is empty without a path', () => {
        expect(fileUrl(undefined)).toBe('');
    });
});

describe('imagesOf / coverOf', () => {
    test('uses the images list, cover first', () => {
        expect(imagesOf({ images: ['a', 'b'], file: 'old' })).toEqual(['a', 'b']);
        expect(coverOf({ images: ['a', 'b'] })).toBe('a');
    });
    test('falls back to the old single file', () => {
        expect(imagesOf({ images: [], file: 'old' })).toEqual(['old']);
    });
    test('is empty when there are no images', () => {
        expect(imagesOf({})).toEqual([]);
        expect(coverOf(null)).toBe('');
    });
});

describe('appendImages', () => {
    test('sends new files and the full order', () => {
        const a = new File(['a'], 'a.jpg');
        const b = new File(['b'], 'b.jpg');
        const form = new FormData();
        appendImages(form, [{ file: a }, { path: '/api/image/1' }, { file: b }]);
        expect(form.getAll('images').map((f) => f.name)).toEqual(['a.jpg', 'b.jpg']);
        expect(JSON.parse(form.get('imageOrder'))).toEqual(['new:0', '/api/image/1', 'new:1']);
    });
    test('an empty list means no photos', () => {
        const form = new FormData();
        appendImages(form, []);
        expect(form.get('imageOrder')).toBe('[]');
    });
});
