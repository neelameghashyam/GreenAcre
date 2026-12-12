import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import axios from '../../config/axios';
import { fetchArticles } from '../../redux-slices/articlesSlice';
import { Badge, EmptyState, ErrorState, Loader } from '../../components/ui';
import fileUrl from '../../utils/fileUrl';
import { formatDate, readingTime } from '../../utils/format';
import { ARTICLE_CATEGORIES } from '../../utils/labels';
import '../../styles/pages/articles.css';

export default function ArticleDetails() {
    const { id } = useParams();
    const dispatch = useDispatch();
    const { data: all, status } = useSelector((state) => state.articles);
    const [article, setArticle] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null); // 'notfound' | 'failed'
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let alive = true;
        setLoading(true);
        setError(null);
        axios
            .get(`/api/article/get/${id}`)
            .then((response) => {
                if (!alive) return;
                if (response.data) setArticle(response.data);
                else setError('notfound');
            })
            .catch((err) => {
                if (!alive) return;
                const code = err.response?.status;
                setError(code === 404 || code === 400 ? 'notfound' : 'failed');
            })
            .finally(() => alive && setLoading(false));
        return () => {
            alive = false;
        };
    }, [id, attempt]);

    // "More articles" uses the shared list; fetch it once if nothing has loaded it yet.
    useEffect(() => {
        if (status === 'idle') dispatch(fetchArticles());
    }, [dispatch, status]);

    const more = useMemo(() => {
        if (!article) return [];
        const others = (all || []).filter((a) => a._id !== article._id);
        const same = others.filter((a) => a.category === article.category);
        const pool = same.length >= 3 ? same : [...same, ...others.filter((a) => a.category !== article.category)];
        return pool.slice(0, 3);
    }, [all, article]);

    if (loading) {
        return (
            <div className="ga-container ga-page">
                <Loader label="Loading article" />
            </div>
        );
    }
    if (error || !article) {
        return (
            <div className="ga-container ga-page">
                {error === 'failed' ? (
                    <ErrorState title="Couldn't load this article" onRetry={() => setAttempt((n) => n + 1)} />
                ) : (
                    <EmptyState icon="fa-regular fa-newspaper" title="Article not found" titleAs="h1" action={<Link to="/articles" className="btn btn-primary">Browse articles</Link>}>
                        It may have been removed.
                    </EmptyState>
                )}
            </div>
        );
    }

    const categoryLabel = ARTICLE_CATEGORIES[article.category] || article.category || 'Article';

    return (
        <div className="page-article ga-page">
            <article className="art-read-layout">
                <div className="art-read-head">
                    <nav aria-label="Breadcrumb">
                        <ol className="ga-breadcrumb">
                            <li><Link to="/articles">Insights</Link></li>
                            <li><span aria-current="page">{categoryLabel}</span></li>
                        </ol>
                    </nav>
                    <Badge tone="gold">{categoryLabel}</Badge>
                    <h1 className="art-read-title">{article.title}</h1>
                    <p className="art-date">
                        {formatDate(article.createdAt)} · {readingTime(article.body)} min read
                    </p>
                </div>
                {article.file && (
                    <figure className="art-read-hero">
                        <img src={fileUrl(article.file)} alt="" />
                    </figure>
                )}
                <div className="art-read-body ga-pre-line">{article.body}</div>
            </article>

            {more.length > 0 && (
                <section className="art-more ga-container" aria-labelledby="more-articles">
                    <h2 id="more-articles">More articles</h2>
                    <ul className="art-grid">
                        {more.map((a) => (
                            <li key={a._id}>
                                <article className="art-card ga-card ga-card--hover">
                                    <Link to={`/article/${a._id}`} className="art-card__media" tabIndex={-1} aria-hidden="true">
                                        {a.file ? (
                                            <img src={fileUrl(a.file)} alt="" className="art-img" loading="lazy" />
                                        ) : (
                                            <span className="art-img art-img--empty"><i className="fa-solid fa-newspaper" /></span>
                                        )}
                                    </Link>
                                    <div className="art-card__body">
                                        <div className="art-meta">
                                            <Badge tone="neutral">{ARTICLE_CATEGORIES[a.category] || a.category || 'Article'}</Badge>
                                            <span>{formatDate(a.createdAt)}</span>
                                        </div>
                                        <h3 className="art-card__title">
                                            <Link to={`/article/${a._id}`}>{a.title}</Link>
                                        </h3>
                                    </div>
                                </article>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
