import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import DashboardLayout from '../components/DashboardLayout';
import { Card, ErrorState, Loader, PageHeader, StatCard } from '../components/ui';
import { BarChart, DoughnutChart } from '../components/dashboard/Charts';
import { countBy, monthlyCounts, useStaffData } from '../components/dashboard/data';
import { ActivityCard, AttentionCard, recentActivity, staffGroups } from '../components/dashboard/Panels';
import { auctionStatus, formatDate, formatINR, formatNumber, propertyTitle } from '../utils/format';
import { AUCTION_CATEGORIES, PROPERTY_TYPES } from '../utils/labels';

export default function AdminDashboard() {
  const { users, posts, auctions, payments, reload, approve } = useStaffData({ payments: true });
  const [busyId, setBusyId] = useState(null);

  const loading = users === undefined && posts === undefined && auctions === undefined;
  const allFailed = users === null && posts === null && auctions === null;

  const stats = useMemo(() => {
    const roles = countBy(users, ['admin', 'moderator', 'user'], (u) => u.role);
    const auctionCounts = { pending: 0, live: 0, upcoming: 0, ended: 0, finalized: 0 };
    (auctions || []).forEach((a) => {
      auctionCounts[auctionStatus(a)] += 1;
    });
    const paid = (payments || []).filter((p) => p.paymentStatus === 'success');
    return {
      roles,
      pendingPosts: (posts || []).filter((p) => !p.approved).length,
      views: (posts || []).reduce((sum, p) => sum + (Number(p.views) || 0), 0),
      auctionCounts,
      paidCount: paid.length,
      revenue: paid.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    };
  }, [users, posts, auctions, payments]);

  const typeValues = useMemo(() => countBy(posts, PROPERTY_TYPES, (p) => p.propertyType), [posts]);
  const categoryKeys = Object.keys(AUCTION_CATEGORIES);
  const categoryValues = useMemo(() => countBy(auctions, Object.keys(AUCTION_CATEGORIES), (a) => a.category), [auctions]);
  const monthly = useMemo(() => monthlyCounts([posts, auctions]), [posts, auctions]);

  const pendingPosts = (posts || []).filter((p) => !p.approved).slice(0, 5);
  const pendingAuctions = (auctions || []).filter((a) => !a.approved).slice(0, 5);
  const awaiting = (auctions || []).filter((a) => auctionStatus(a) === 'ended').slice(0, 5);
  const activity = useMemo(() => recentActivity({ users, posts, auctions }), [users, posts, auctions]);

  const doApprove = async (kind, id) => {
    setBusyId(id);
    try {
      await approve(kind, id);
      toast.success(kind === 'post' ? 'Property approved' : 'Auction approved');
    } catch {
      toast.error(kind === 'post' ? 'Failed to approve property' : 'Failed to approve auction');
    } finally {
      setBusyId(null);
    }
  };

  const approveActions = (kind, item) => (
    <>
      <Link to={`/${kind === 'post' ? 'property' : 'auction'}/${item._id}`} className="btn btn-sm btn-outline-primary">
        View
      </Link>
      <button type="button" className="btn btn-sm btn-success" onClick={() => doApprove(kind, item._id)} disabled={busyId === item._id}>
        Approve
      </button>
    </>
  );

  const ac = stats.auctionCounts;

  return (
    <DashboardLayout role="admin" groups={staffGroups('admin')}>
      <PageHeader eyebrow="Admin dashboard" title="Overview" subtitle="Live numbers from users, listings, auctions and payments." />

      {loading ? (
        <Loader label="Loading dashboard" />
      ) : allFailed ? (
        <ErrorState title="Couldn't load the dashboard" onRetry={reload} />
      ) : (
        <>
          <div className="ga-stats">
            {users && (
              <StatCard
                label="Users"
                value={formatNumber(users.length)}
                icon="fa-solid fa-users"
                tone="info"
                to="/list-users"
                hint={`${stats.roles[0]} admin · ${stats.roles[1]} moderator · ${stats.roles[2]} user`}
              />
            )}
            {posts && (
              <StatCard
                label="Properties"
                value={formatNumber(posts.length)}
                icon="fa-solid fa-house"
                tone="forest"
                to="/all-properties"
                hint={`${stats.pendingPosts} pending approval`}
              />
            )}
            {auctions && (
              <StatCard
                label="Auctions"
                value={formatNumber(auctions.length)}
                icon="fa-solid fa-gavel"
                tone="gold"
                to="/all-auctions"
                hint={`${ac.live} live · ${ac.upcoming} upcoming · ${ac.pending} pending`}
              />
            )}
            {auctions && (
              <StatCard
                label="Awaiting result"
                value={formatNumber(ac.ended)}
                icon="fa-solid fa-hourglass-end"
                tone={ac.ended ? 'danger' : 'neutral'}
                to="/results-calculation-auctions"
                hint={`${ac.finalized} finalized`}
              />
            )}
            {posts && <StatCard label="Property views" value={formatNumber(stats.views)} icon="fa-solid fa-eye" tone="neutral" hint="All listings combined" />}
            {payments && (
              <StatCard
                label="Subscriptions"
                value={formatNumber(stats.paidCount)}
                icon="fa-solid fa-credit-card"
                tone="forest"
                hint={`${formatINR(stats.revenue)} collected`}
              />
            )}
          </div>

          <section className="dash-section" aria-labelledby="dash-charts">
            <h2 id="dash-charts">Insights</h2>
            <div className="dash-cols dash-cols--3">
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
              <Card title="New listings (last 6 months)" titleAs="h3">
                <BarChart
                  title="New listings per month"
                  labels={monthly.labels}
                  datasets={[
                    { label: 'Properties', values: monthly.series[0] },
                    { label: 'Auctions', values: monthly.series[1] },
                  ]}
                />
              </Card>
            </div>
          </section>

          <section className="dash-section" aria-labelledby="dash-attention">
            <h2 id="dash-attention">Needs attention</h2>
            <div className="dash-cols dash-cols--3">
              <AttentionCard
                title="Pending properties"
                items={pendingPosts}
                emptyText="No properties waiting for approval."
                moreTo="/all-properties"
                render={(p) => ({ title: propertyTitle(p), sub: `Listed ${formatDate(p.createdAt)}`, actions: approveActions('post', p) })}
              />
              <AttentionCard
                title="Pending auctions"
                items={pendingAuctions}
                emptyText="No auctions waiting for approval."
                moreTo="/all-auctions"
                render={(a) => ({ title: a.title, sub: `Starts ${formatDate(a.startDate)}`, actions: approveActions('auction', a) })}
              />
              <AttentionCard
                title="Results to calculate"
                items={awaiting}
                emptyText="Every ended auction has a result."
                moreTo="/results-calculation-auctions"
                render={(a) => ({
                  title: a.title,
                  sub: `Ended ${formatDate(a.endDate)}`,
                  actions: (
                    <Link to={`/auction-calculation/${a._id}`} className="btn btn-sm btn-primary">
                      Calculate
                    </Link>
                  ),
                })}
              />
            </div>
          </section>

          <section className="dash-section" aria-label="Activity">
            <ActivityCard events={activity} />
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
