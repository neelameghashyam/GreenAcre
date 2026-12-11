import { useEffect, useState } from 'react';
import { useFormik } from 'formik';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { createArticle } from '../../redux-slices/articlesSlice';
import { PageHeader } from '../../components/ui';
import { readingTime } from '../../utils/format';
import { ARTICLE_CATEGORIES } from '../../utils/labels';
import '../../styles/pages/create-property.css';
import '../../styles/pages/articles.css';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export default function ArticleForm() {
    const dispatch = useDispatch();
    const [file, setFile] = useState(null);
    const [fileError, setFileError] = useState('');
    const [previewUrl, setPreviewUrl] = useState('');
    const [dragOver, setDragOver] = useState(false);
    const [preview, setPreview] = useState(false);
    const [fileKey, setFileKey] = useState(0);

    const formik = useFormik({
        initialValues: { title: '', body: '', category: '' },
        validate: (values) => {
            const errors = {};
            if (!values.title) errors.title = 'Title is required';
            if (!values.body) errors.body = 'Body is required';
            if (!values.category) errors.category = 'Category is required';
            return errors;
        },
        onSubmit: async (values, { resetForm }) => {
            if (fileError) return;
            try {
                const formData = { file, title: values.title, body: values.body, category: values.category };
                await dispatch(createArticle(formData)).unwrap();
                toast.success('Article created successfully', { autoClose: 1000 });
                resetForm();
                setFile(null);
                setPreview(false);
                setFileKey((k) => k + 1);
            } catch (err) {
                toast.error('Article creation failed. ' + (err?.errors?.[0]?.msg || err?.error || err?.message || ''));
            }
        },
    });

    useEffect(() => {
        if (!file) {
            setPreviewUrl('');
            return undefined;
        }
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    const pickFile = (f) => {
        if (!f) return;
        setFile(f);
        if (!IMAGE_TYPES.includes(f.type)) setFileError('Choose a JPG, PNG, WebP or GIF image');
        else if (f.size > MAX_FILE_BYTES) setFileError('The image must be 5 MB or smaller');
        else setFileError('');
    };

    const v = formik.values;
    const showErr = (name) => (formik.touched[name] || formik.submitCount > 0) && formik.errors[name];
    const cls = (base, name) => `${base} ${showErr(name) ? 'is-invalid' : ''}`;
    const err = (name) => (showErr(name) ? <div className="invalid-feedback" id={`art-${name}-error`}>{formik.errors[name]}</div> : null);
    const words = v.body.trim() ? v.body.trim().split(/\s+/).length : 0;

    return (
        <div className="page-create-article ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Insights', to: '/articles' }, { label: 'New article' }]}
                eyebrow="Staff"
                title="Create Article"
                subtitle="Published articles appear on the public Insights page straight away."
            />
            <div className="cp-card ga-card">
                <form onSubmit={formik.handleSubmit} encType="multipart/form-data" noValidate>
                    <div className="mb-4">
                        <label className="form-label" htmlFor="art-title">Title</label>
                        <input
                            id="art-title"
                            type="text"
                            name="title"
                            className={cls('form-control form-control-lg', 'title')}
                            value={v.title}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            aria-invalid={showErr('title') ? true : undefined}
                            aria-describedby={showErr('title') ? 'art-title-error' : undefined}
                        />
                        {err('title')}
                    </div>

                    <div className="mb-4">
                        <label className="form-label" htmlFor="art-category">Category</label>
                        <select
                            id="art-category"
                            name="category"
                            className={cls('form-select', 'category')}
                            value={v.category}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            aria-invalid={showErr('category') ? true : undefined}
                            aria-describedby={showErr('category') ? 'art-category-error' : undefined}
                        >
                            <option value="">Select category</option>
                            {Object.entries(ARTICLE_CATEGORIES).map(([k, label]) => (
                                <option key={k} value={k}>{label}</option>
                            ))}
                        </select>
                        {err('category')}
                    </div>

                    <div className="mb-4">
                        <div className="art-body-head">
                            <label className="form-label mb-0" htmlFor="art-body">Body</label>
                            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setPreview((p) => !p)} aria-pressed={preview}>
                                <i className={`fa-regular ${preview ? 'fa-pen-to-square' : 'fa-eye'} me-2`} aria-hidden="true" />
                                {preview ? 'Back to editing' : 'Preview'}
                            </button>
                        </div>
                        {preview ? (
                            <div className="art-preview ga-pre-line" aria-live="polite">
                                {v.body || <span className="text-muted">Nothing to preview yet.</span>}
                            </div>
                        ) : (
                            <textarea
                                id="art-body"
                                name="body"
                                rows={12}
                                className={cls('form-control', 'body')}
                                value={v.body}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                aria-invalid={showErr('body') ? true : undefined}
                                aria-describedby={showErr('body') ? 'art-body-error' : 'art-body-help'}
                            />
                        )}
                        {!preview && err('body')}
                        <div className="cp-counter" id="art-body-help">
                            {words} {words === 1 ? 'word' : 'words'}
                            {words > 0 && ` · about ${readingTime(v.body)} min read`} · Line breaks are kept.
                        </div>
                    </div>

                    <div className="mb-2">
                        <span className="form-label d-block">Cover image (optional)</span>
                        <label
                            htmlFor="art-file"
                            className={`cp-drop ${dragOver ? 'is-over' : ''} ${fileError ? 'is-invalid' : ''} ${previewUrl ? 'has-preview' : ''}`}
                            onDragOver={(e) => {
                                e.preventDefault();
                                setDragOver(true);
                            }}
                            onDragLeave={() => setDragOver(false)}
                            onDrop={(e) => {
                                e.preventDefault();
                                setDragOver(false);
                                pickFile(e.dataTransfer.files[0]);
                            }}
                        >
                            {previewUrl ? (
                                <>
                                    <img src={previewUrl} alt="Selected cover" className="cp-drop__preview" />
                                    <span className="cp-drop__change">
                                        <i className="fa-solid fa-arrows-rotate me-2" aria-hidden="true" />
                                        Change image
                                    </span>
                                </>
                            ) : (
                                <>
                                    <i className="fa-regular fa-image cp-drop__icon" aria-hidden="true" />
                                    <span className="cp-drop__title">Drag an image here or click to browse</span>
                                    <span className="cp-drop__hint">JPG, PNG, WebP or GIF, up to 5 MB</span>
                                </>
                            )}
                        </label>
                        <input
                            key={fileKey}
                            id="art-file"
                            type="file"
                            name="file"
                            accept={IMAGE_TYPES.join(',')}
                            className="ga-visually-hidden"
                            onChange={(e) => pickFile(e.target.files[0])}
                        />
                        {file && <p className="cp-file-name">{file.name}</p>}
                        {fileError && <div className="invalid-feedback d-block">{fileError}</div>}
                    </div>

                    <div className="cp-footer">
                        <Link to="/articles" className="btn btn-outline-secondary">
                            Cancel
                        </Link>
                        <button type="submit" className="btn btn-primary" disabled={formik.isSubmitting}>
                            {formik.isSubmitting && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                            Submit
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
