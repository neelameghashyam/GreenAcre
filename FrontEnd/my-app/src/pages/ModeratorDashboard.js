import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import DashboardLayout from '../components/DashboardLayout';
import { Card, ConfirmModal, DataTable, ErrorState, Loader, PageHeader, SearchBar, StatCard, StatusBadge } from '../components/ui';
import { DoughnutChart } from '../components/dashboard/Charts';
import { countBy, useStaffData } from '../components/dashboard/data';
import { AttentionCard, staffGroups } from '../components/dashboard/Panels';
import { auctionStatus, formatDate, formatINR, formatNumber, propertyLocation, propertyTitle } from '../utils/format';
import { ARTICLE_CATEGORIES, AUCTION_CATEGORIES, PROPERTY_TYPES, auctionCategoryLabel, purposeLabel } from '../utils/labels';
import '../styles/pages/properties.css';

const norm = (v) => String(v ?? '').toLowerCase();

export default function ModeratorDashboard() {
  const { users, posts, auctions, articles, reload, approve, remove } = useStaffData({ articles: true });
  const [queue, setQueue] = useState('posts');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [toReject, setToReject] = useState(null); // { kind, item }

  const loading = users === undefined && posts === undefined && auctions === undefined;
  const allFailed = users === null && posts === null && auctions === null;

  const pendingPosts = useMemo(() => (posts || []).filter((p) => !p.approved), [posts]);
  const pendingAuctions = useMemo(() => (auctions || []).filter((a) => !a.approved), [auctions]);
  const awaiting = useMemo(() => (auctions || []).filter((a) => auctionStatus(a) === 'ended'), [auctions]);
  const roles = countBy(users, ['admin', 'moderator', 'user'], (u) => u.role);
  const typeValues = useMemo(() => countBy(posts, PROPERTY_TYPES, (p) => p.propertyType), [posts]);
  const categoryKeys = Object.keys(AUCTION_CATEGORIES);
  const categoryValues = useMemo(() => countBy(auctions, Object.keys(AUCTION_CATEGORIES), (a) => a.category), [auctions]);
  const latestArticles = useMemo(
    () => [...(articles || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5),
    [articles]
  );

  const rows = useMemo(() => {
    const q = norm(query).trim();
    if (queue === 'posts') {
      return pendingPosts.filter((p) => !q || [p.propertyType, p.city, p.state, p.district, p._id].some((v) => norm(v).includes(q)));
    }
    return pendingAuctions.filter((a) => !q || [a.title, a.category, auctionCategoryLabel(a.category), a._id].some((v) => norm(v).includes(q)));
  }, [queue, query, pendingPosts, pendingAuctions]);

  const kind = queue === 'posts' ? 'post' : 'auction';

  const doApprove = async (k, id) => {
    setBusyId(id);
    try {
      await approve(k, id);
      toast.success(k === 'post' ? 'Property approved' : 'Auction approved');
    } catch {
      toast.error(k === 'post' ? 'Failed to approve property' : 'Failed to approve auction');
    } finally {
      setBusyId(null);
    }
  };

  const doReject = async () => {
    if (!toReject) return;
    const { kind: k, item } = toReject;
    setBusyId(item._id);
    try {
      await remove(k, item._id);
      toast.success(k === 'post' ? 'Property deleted' : 'Auction deleted');
      setToReject(null);
    } catch {
      toast.error(k === 'post' ? 'Failed to delete property' : 'Failed to delete auction');
    } finally {
      setBusyId(null);
    }
  };

  const actions = (k, item) => (
    <div className="mod-actions">
      <Link to={`/${k === 'post' ? 'property' : 'auction'}/${item._id}`} className="btn btn-sm btn-outline-primary">
        View
      </Link>
      <button type="button" className="btn btn-sm btn-success" onClick={() => doApprove(k, item._id)} disabled={busyId === item._id}>
        Approve
      </button>
      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToReject({ kind: k, item })} disabled={busyId === item._id}>
        Reject (delete)
      </button>
    </div>
  );

  const postColumns = [
    {
      key: 'title',
      header: 'Property',
      sortValue: (p) => propertyTitle(p),
      render: (p) => (
        <div>
          <span className="mod-cell-title">{propertyTitle(p)}</span>
          <span className="mod-cell-sub">
            {purposeLabel(p.type)} · {propertyLocation(p) || '—'}
          </span>
        </div>
      ),
    },
    { key: 'price', header: 'Price', sortValue: (p) => Number(p.price) || 0, render: (p) => formatINR(p.price) },
    { key: 'created', header: 'Listed', sortValue: (p) => new Date(p.createdAt).getTime() || 0, render: (p) => formatDate(p.createdAt) },
    { key: 'status', header: 'Status', render: () => <StatusBadge status="pending" /> },
    { key: 'actions', header: <span className="ga-visually-hidden">Actions</span>, render: (p) => actions('post', p) },
  ];

  const auctionColumns = [
    {
      key: 'title',
      header: 'Auction',
      sortValue: (a) => a.title,
      render: (a) => (
        <div>
          <span className="mod-cell-title">{a.title}</span>
          <span className="mod-cell-sub">{auctionCategoryLabel(a.category)}</span>
        </div>
      ),
    },
    { key: 'start', header: 'Starts', sortValue: (a) => new Date(a.startDate).getTime() || 0, render: (a) => formatDate(a.startDate) },
    { key: 'end', header: 'Ends', sortValue: (a) => new Date(a.endDate).getTime() || 0, render: (a) => formatDate(a.endDate) },
    { key: 'status', header: 'Status', render: () => <StatusBadge status="pending" /> },
    { key: 'actions', header: <span className="ga-visually-hidden">Actions</span>, render: (a) => actions('auction', a) },
  ];

  const tabs = [
    { key: 'posts', label: 'Properties', count: pendingPosts.length },
    { key: 'auctions', label: 'Auctions', count: pendingAuctions.length },
  ];

  return (
    <DashboardLayout role="moderator" groups={staffGroups('moderator')}>
      <div className="page-moderation">
        <PageHeader
          eyebrow="Moderator dashboard"
          title="Overview"
          subtitle="Clear the approval queue and keep listings and articles up to date."
          actions={
            <Link to="/article" className="btn btn-primary">
              <i className="fa-solid fa-pen-to-square me-2" aria-hidden="true" />
              New article
            </Link>
          }
        />

        {loading ? (
          <Loader label="Loading dashboard" />
        ) : allFailed ? (
          <ErrorState title="Couldn't load the dashboard" onRetry={reload} />
        ) : (
          <>
            <div className="ga-stats">
              {posts && <StatCard label="Pending properties" value={formatNumber(pendingPosts.length)} icon="fa-solid fa-house-circle-exclamation" tone="gold" to="/all-properties" hint={`${formatNumber(posts.length)} listings in total`} />}
              {auctions && <StatCard label="Pending auctions" value={formatNumber(pendingAuctions.length)} icon="fa-solid fa-gavel" tone="gold" to="/all-auctions" hint={`${formatNumber(auctions.length)} auctions in total`} />}
              {auctions && <StatCard label="Results to calculate" value={formatNumber(awaiting.length)} icon="fa-solid fa-trophy" tone={awaiting.length ? 'danger' : 'neutral'} to="/results-calculation-auctions" hint="Ended auctions without a winner" />}
              {users && <StatCard label="Users" value={formatNumber(users.length)} icon="fa-solid fa-users" tone="info" to="/list-users" hint={`${roles[0]} admin · ${roles[1]} moderator · ${roles[2]} user`} />}
            </div>

            <section className="dash-section" aria-labelledby="dash-queue">
              <h2 id="dash-queue">Approval queue</h2>
              <div className="mod-controls">
                <div className="ga-tabs" role="tablist" aria-label="Queue">
                  {tabs.map((t) => (
                    <button key={t.key} type="button" role="tab" className="ga-tabs__tab" aria-selected={queue === t.key} onClick={() => setQueue(t.key)}>
                      {t.label}
                      <span className="ga-tabs__count">{t.count}</span>
                    </button>
                  ))}
                </div>
                <div className="ga-toolbar">
                  <SearchBar
                    id="queue-search"
                    value={query}
                    onSearch={setQuery}
                    placeholder={queue === 'posts' ? 'Search type, location or ID' : 'Search title, category or ID'}
                    label="Search the approval queue"
                  />
                </div>
              </div>
              {(queue === 'posts' ? posts : auctions) === null ? (
                <ErrorState title="Couldn't load this queue" onRetry={reload} />
              ) : (
                <DataTable
                  key={queue}
                  caption={queue === 'posts' ? 'Properties awaiting approval' : 'Auctions awaiting approval'}
                  columns={kind === 'post' ? postColumns : auctionColumns}
                  rows={rows}
                  empty={<p className="dash-list__empty">{query ? 'Nothing matches your search.' : 'The queue is clear. Nothing is waiting for approval.'}</p>}
                />
              )}
            </section>

            <section className="dash-section" aria-labelledby="dash-more">
              <h2 id="dash-more" className="ga-visually-hidden">Content and insights</h2>
              <div className="dash-cols dash-cols--3">
                <AttentionCard
                  title="Latest articles"
                  items={latestArticles}
                  emptyText={articles === null ? "Couldn't load articles." : 'No articles yet.'}
                  moreTo="/articles"
                  moreLabel="Manage articles"
                  render={(a) => ({
                    title: <Link to={`/article/${a._id}`}>{a.title}</Link>,
                    sub: `${ARTICLE_CATEGORIES[a.category] || a.category || 'Article'} · ${formatDate(a.createdAt)}`,
                  })}
                />
                <Card title="Properties by type" titleAs="h3">
                  {posts ? <DoughnutChart title="Properties by type" labels={PROPERTY_TYPES} values={typeValues} /> : <p className="dash-unavailable">Unavailable.</p>}
                </Card>
                <Card title="Auctions by category" titleAs="h3">
                  {auctions ? (
                    <DoughnutChart title="Auctions by category" labels={categoryKeys.map((k) => AUCTION_CATEGORIES[k])} values={categoryValues} />
                  ) : (
                    <p className="dash-unavailable">Unavailable.</p>
                  )}
                </Card>
              </div>
            </section>
          </>
        )}

        <ConfirmModal
          show={!!toReject}
          title={toReject?.kind === 'post' ? 'Reject and delete this property?' : 'Reject and delete this auction?'}
          confirmLabel={toReject?.kind === 'post' ? 'Delete property' : 'Delete auction'}
          busy={!!toReject && busyId === toReject.item._id}
          onConfirm={doReject}
          onCancel={() => setToReject(null)}
        >
          {toReject && (
            <>
              There's no separate reject step: <strong>{toReject.kind === 'post' ? propertyTitle(toReject.item) : toReject.item.title}</strong> will be
              deleted permanently. This can't be undone.
            </>
          )}
        </ConfirmModal>
      </div>
    </DashboardLayout>
  );
}
