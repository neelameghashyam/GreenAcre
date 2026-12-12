import { useContext, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { fetchArticles, editArticle, deleteArticle } from '../../redux-slices/articlesSlice';
import AuthContext from '../../context/AuthContext';
import { Badge, CardGridSkeleton, ConfirmModal, EmptyState, ErrorState, Modal, PageHeader } from '../../components/ui';
import fileUrl from '../../utils/fileUrl';
import { formatDate, readingTime } from '../../utils/format';
import { ARTICLE_CATEGORIES } from '../../utils/labels';
import '../../styles/pages/articles.css';

const excerpt = (text = '', max = 220) => {
    const t = text.replace(/\s+/g, ' ').trim();
    return t.length > max ? `${t.slice(0, max).replace(/\s\S*$/, '')}…` : t;
};

function ArticleImage({ article, className }) {
    return article.file ? (
        <img src={fileUrl(article.file)} alt="" className={className} loading="lazy" />
    ) : (
        <span className={`${className} art-img--empty`} aria-hidden="true">
            <i className="fa-solid fa-newspaper" />
        </span>
    );
}

export default function ArticlesAll() {
    const dispatch = useDispatch();
    const { data: articles, status, error } = useSelector((state) => state.articles);
    const { state } = useContext(AuthContext);
    const isStaff = state.user && (state.user.role === 'admin' || state.user.role === 'moderator');

    const [category, setCategory] = useState('');
    const [editing, setEditing] = useState(null);
    const [formData, setFormData] = useState({ title: '', body: '', category: '' });
    const [selectedFile, setSelectedFile] = useState(null);
    const [saving, setSaving] = useState(false);
    const [toDelete, setToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        if (status === 'idle') dispatch(fetchArticles());
    }, [dispatch, status]);

    const sorted = useMemo(() => [...(articles || [])].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)), [articles]);
    const filtered = category ? sorted.filter((a) => a.category === category) : sorted;
    const [featured, ...rest] = filtered;

    const counts = useMemo(() => {
        const c = { '': sorted.length };
        Object.keys(ARTICLE_CATEGORIES).forEach((k) => {
            c[k] = sorted.filter((a) => a.category === k).length;
        });
        return c;
    }, [sorted]);

    const loading = (status === 'idle' || status === 'loading') && !(articles || []).length;
    const failed = status === 'failed' && !(articles || []).length;

    const startEdit = (article) => {
        setEditing(article);
        setFormData({ title: article.title || '', body: article.body || '', category: article.category || '' });
        setSelectedFile(null);
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        const articleData = new FormData();
        articleData.append('title', formData.title);
        articleData.append('body', formData.body);
        articleData.append('category', formData.category);
        if (selectedFile) articleData.append('file', selectedFile);
        setSaving(true);
        const resultAction = await dispatch(editArticle({ id: editing._id, formData: articleData }));
        setSaving(false);
        if (editArticle.fulfilled.match(resultAction)) {
            toast('Article updated successfully', { autoClose: 1000 });
            setEditing(null);
            dispatch(fetchArticles());
        } else {
            toast.error('Failed to update article');
        }
    };

    const handleDelete = async () => {
        if (!toDelete) return;
        setDeleting(true);
        const resultAction = await dispatch(deleteArticle(toDelete._id));
        setDeleting(false);
        if (deleteArticle.fulfilled.match(resultAction)) {
            toast('Article deleted successfully', { autoClose: 1000 });
            setToDelete(null);
            dispatch(fetchArticles());
        } else {
            toast.error('Failed to delete article');
        }
    };

    const change = (e) => setFormData((f) => ({ ...f, [e.target.name]: e.target.value }));

    const staffControls = (article) =>
        isStaff && (
            <div className="art-staff">
                <button type="button" onClick={() => startEdit(article)} className="btn btn-sm btn-warning">
                    Edit
                </button>
                <button type="button" onClick={() => setToDelete(article)} className="btn btn-sm btn-outline-danger">
                    Delete
                </button>
            </div>
        );

    const tabs = [{ key: '', label: 'All' }, ...Object.entries(ARTICLE_CATEGORIES).map(([key, label]) => ({ key, label }))];

    return (
        <div className="page-articles ga-container ga-page">
            <PageHeader
                eyebrow="Articles"
                title="Insights"
                subtitle="News, guides and research on farming, land and agri-business in India."
                actions={
                    isStaff && (
                        <Link to="/article" className="btn btn-primary">
                            <i className="fa-solid fa-pen-to-square me-2" aria-hidden="true" />
                            New article
                        </Link>
                    )
                }
            />

            <div className="ga-tabs art-tabs" role="tablist" aria-label="Article category">
                {tabs.map((t) => (
                    <button key={t.key || 'all'} type="button" role="tab" className="ga-tabs__tab" aria-selected={category === t.key} onClick={() => setCategory(t.key)}>
                        {t.label}
                        <span className="ga-tabs__count">{counts[t.key] ?? 0}</span>
                    </button>
                ))}
            </div>

            {loading ? (
                <CardGridSkeleton count={6} />
            ) : failed ? (
                <ErrorState title="Couldn't load articles" onRetry={() => dispatch(fetchArticles())}>
                    {error}
                </ErrorState>
            ) : !featured ? (
                <EmptyState icon="fa-regular fa-newspaper" title={category ? 'No articles in this category yet' : 'No articles yet'}>
                    {category ? 'Try another category.' : 'Check back soon for news and guides.'}
                </EmptyState>
            ) : (
                <>
                    <article className="art-featured ga-card">
                        <Link to={`/article/${featured._id}`} className="art-featured__media" tabIndex={-1} aria-hidden="true">
                            <ArticleImage article={featured} className="art-img" />
                        </Link>
                        <div className="art-featured__body">
                            <div className="art-meta">
                                <Badge tone="gold">{ARTICLE_CATEGORIES[featured.category] || featured.category || 'Article'}</Badge>
                                <span>Latest</span>
                            </div>
                            <h2 className="art-featured__title">
                                <Link to={`/article/${featured._id}`}>{featured.title}</Link>
                            </h2>
                            <p className="art-featured__excerpt ga-truncate-3">{excerpt(featured.body, 320)}</p>
                            <p className="art-date">
                                {formatDate(featured.createdAt)} · {readingTime(featured.body)} min read
                            </p>
                            <div className="art-actions">
                                <Link to={`/article/${featured._id}`} className="btn btn-primary">
                                    Read article
                                </Link>
                                {staffControls(featured)}
                            </div>
                        </div>
                    </article>

                    {rest.length > 0 && (
                        <ul className="art-grid">
                            {rest.map((article) => (
                                <li key={article._id}>
                                    <article className="art-card ga-card ga-card--hover">
                                        <Link to={`/article/${article._id}`} className="art-card__media" tabIndex={-1} aria-hidden="true">
                                            <ArticleImage article={article} className="art-img" />
                                        </Link>
                                        <div className="art-card__body">
                                            <div className="art-meta">
                                                <Badge tone="neutral">{ARTICLE_CATEGORIES[article.category] || article.category || 'Article'}</Badge>
                                                <span>{formatDate(article.createdAt)}</span>
                                            </div>
                                            <h3 className="art-card__title">
                                                <Link to={`/article/${article._id}`}>{article.title}</Link>
                                            </h3>
                                            <p className="art-card__excerpt ga-truncate-2">{excerpt(article.body, 160)}</p>
                                            <div className="art-actions">
                                                <Link to={`/article/${article._id}`} className="art-read">
                                                    Read article <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                                                </Link>
                                                {staffControls(article)}
                                            </div>
                                        </div>
                                    </article>
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}

            <Modal show={!!editing} onHide={() => setEditing(null)} centered aria-labelledby="edit-article-title">
                <Modal.Header closeButton>
                    <Modal.Title id="edit-article-title" as="h2" className="h5">Edit article</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                <form onSubmit={handleUpdate} encType="multipart/form-data">
                    <div className="mb-3">
                        <label className="form-label" htmlFor="edit-title">Title</label>
                        <input id="edit-title" type="text" name="title" className="form-control" value={formData.title} onChange={change} required />
                    </div>
                    <div className="mb-3">
                        <label className="form-label" htmlFor="edit-category">Category</label>
                        <select id="edit-category" name="category" className="form-select" value={formData.category} onChange={change}>
                            <option value="">Select category</option>
                            {Object.entries(ARTICLE_CATEGORIES).map(([k, label]) => (
                                <option key={k} value={k}>{label}</option>
                            ))}
                        </select>
                    </div>
                    <div className="mb-3">
                        <label className="form-label" htmlFor="edit-body">Body</label>
                        <textarea id="edit-body" name="body" className="form-control" rows={8} value={formData.body} onChange={change} />
                    </div>
                    <div className="mb-3">
                        <label className="form-label" htmlFor="edit-file">Replace image (optional)</label>
                        <input id="edit-file" type="file" accept="image/*" className="form-control" onChange={(e) => setSelectedFile(e.target.files[0] || null)} />
                    </div>
                    <div className="d-flex justify-content-end gap-2">
                        <button type="button" className="btn btn-outline-secondary" onClick={() => setEditing(null)}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={saving}>
                            {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                            Save changes
                        </button>
                    </div>
                </form>
                </Modal.Body>
            </Modal>

            <ConfirmModal
                show={!!toDelete}
                title="Delete this article?"
                confirmLabel="Delete article"
                busy={deleting}
                onConfirm={handleDelete}
                onCancel={() => setToDelete(null)}
            >
                {toDelete && (
                    <>
                        <strong>{toDelete.title}</strong> and its image will be removed permanently. This can't be undone.
                    </>
                )}
            </ConfirmModal>
        </div>
    );
}
