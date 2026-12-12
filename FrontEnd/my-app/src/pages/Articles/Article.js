import { useState } from 'react';
import { useFormik } from 'formik';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { createArticle } from '../../redux-slices/articlesSlice';
import { PageHeader, PhotoPicker, usePhotos } from '../../components/ui';
import { readingTime } from '../../utils/format';
import { ARTICLE_CATEGORIES } from '../../utils/labels';
import '../../styles/pages/create-property.css';
import '../../styles/pages/articles.css';

export default function ArticleForm() {
    const dispatch = useDispatch();
    const photos = usePhotos(1);
    const [preview, setPreview] = useState(false);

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
            if (photos.busy) return;
            try {
                const formData = new FormData();
                formData.append('title', values.title);
                formData.append('body', values.body);
                formData.append('category', values.category);
                photos.appendTo(formData);
                await dispatch(createArticle(formData)).unwrap();
                toast.success('Article created successfully', { autoClose: 1000 });
                resetForm();
                photos.reset();
                setPreview(false);
            } catch (err) {
                toast.error('Article creation failed. ' + (err?.errors?.[0]?.msg || err?.error || err?.message || ''));
            }
        },
    });

    const v = formik.values;
    const showErr = (name) => (formik.touched[name] || formik.submitCount > 0) && formik.errors[name];
    const cls = (base, name) => `${base} ${showErr(name) ? 'is-invalid' : ''}`;
    const err = (name) => (showErr(name) ? <div className="invalid-feedback" id={`art-${name}-error`}>{formik.errors[name]}</div> : null);
    const words = v.body.trim() ? v.body.trim().split(/\s+/).length : 0;

    return (
        <div className="page-create-article ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Insights', to: '/articles' }, { label: 'New article' }]}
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
                        <PhotoPicker photos={photos} id="art-file" label="Cover image (optional)" disabled={formik.isSubmitting} />
                    </div>

                    <div className="cp-footer">
                        <Link to="/articles" className="btn btn-outline-secondary">
                            Cancel
                        </Link>
                        <button type="submit" className="btn btn-primary" disabled={formik.isSubmitting || photos.busy}>
                            {formik.isSubmitting && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                            Submit
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
