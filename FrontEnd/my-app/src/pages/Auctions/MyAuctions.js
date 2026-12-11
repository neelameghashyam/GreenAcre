import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import fileUrl from '../../utils/fileUrl';
import { AUCTION_CATEGORIES } from '../../utils/labels';
import { auctionStatus, formatNumber } from '../../utils/format';
import { AuctionCard, CardGridSkeleton, ConfirmModal, EmptyState, ErrorState, Modal, PageHeader, Pagination, StatCard, paginate } from '../../components/ui';
import '../../styles/pages/my-properties.css';
import '../../styles/pages/auctions.css';

const PER_PAGE = 10;
const auth = () => ({ headers: { Authorization: localStorage.getItem('token') } });
const emptyEdit = { title: '', description: '', category: '', startDate: '', endDate: '', startBid: '' };
const toDateInput = (value) => (value ? String(value).split('T')[0] : '');

export default function MyAuctions() {
    const [auctions, setAuctions] = useState(null); // null = loading
    const [error, setError] = useState(false);
    const [editMode, setEditMode] = useState(null);
    const [editing, setEditing] = useState(null);
    const [editData, setEditData] = useState(emptyEdit);
    const [editErrors, setEditErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [file, setFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState('');
    const [toDelete, setToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [tab, setTab] = useState('all');
    const [page, setPage] = useState(1);

    const fetchMyAuctions = useCallback(async ({ quiet = false } = {}) => {
        if (!quiet) {
            setError(false);
            setAuctions(null);
        }
        try {
            const response = await axios.get('/api/auction/my-auctions', auth());
            setAuctions(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            console.error('Error fetching auctions:', err);
            if (!quiet) setError(true);
        }
    }, []);

    useEffect(() => {
        fetchMyAuctions();
    }, [fetchMyAuctions]);

    useEffect(() => {
        if (!file) {
            setPreviewUrl('');
            return undefined;
        }
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    const handleEdit = (auction) => {
        setEditMode(auction._id);
        setEditing(auction);
        setEditErrors({});
        setFile(null);
        setEditData({
            title: auction.title ?? '',
            description: auction.description ?? '',
            category: auction.category ?? '',
            startDate: toDateInput(auction.startDate),
            endDate: toDateInput(auction.endDate),
            startBid: auction.startBid ?? '',
        });
    };

    const closeEdit = () => {
        if (saving) return;
        setEditMode(null);
        setEditing(null);
        setFile(null);
    };

    const handleEditChange = (e) => {
        const { name, value } = e.target;
        setEditData((prev) => ({ ...prev, [name]: value }));
        setEditErrors((er) => ({ ...er, [name]: undefined }));
    };

    const validateEdit = () => {
        const er = {};
        if (!editData.title) er.title = 'Title is required';
        if (!editData.description) er.description = 'Description is required';
        if (!editData.category) er.category = 'Category is required';
        if (!editData.startDate) er.startDate = 'Start Date is required';
        if (!editData.endDate) er.endDate = 'End Date is required';
        else if (editData.startDate && new Date(editData.endDate) <= new Date(editData.startDate)) er.endDate = 'End Date must be after Start Date';
        if (editData.startBid === '' || editData.startBid === null) er.startBid = 'Start Bid is required';
        setEditErrors(er);
        return Object.keys(er).length === 0;
    };

    const handleUpdate = async (auctionId) => {
        if (!validateEdit()) return;
        setSaving(true);
        try {
            const formData = new FormData();
            formData.append('title', editData.title);
            formData.append('description', editData.description);
            formData.append('category', editData.category);
            formData.append('startDate', editData.startDate);
            formData.append('endDate', editData.endDate);
            formData.append('startBid', editData.startBid);
            if (file) {
                formData.append('file', file);
            }
            await axios.put(`/api/auction/edit/${auctionId}`, formData, {
                headers: { Authorization: localStorage.getItem('token') },
            });
            // The API answers with a message, so merge the edited values locally, then refresh quietly.
            setAuctions((list) => list.map((auction) => (auction._id === auctionId ? { ...auction, ...editData } : auction)));
            toast.success('Auction updated', { autoClose: 1000 });
            setEditMode(null);
            setEditing(null);
            setFile(null);
            fetchMyAuctions({ quiet: true });
        } catch (err) {
            console.error('Error updating auction:', err);
            const data = err.response?.data;
            toast.error(data?.errors?.[0]?.msg || data?.error || 'Could not update auction', { autoClose: 2500 });
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        const auctionId = toDelete._id;
        setDeleting(true);
        try {
            await axios.delete(`/api/auction/delete/${auctionId}`, auth());
            setAuctions((list) => list.filter((auction) => auction._id !== auctionId));
            toast.success('Auction deleted', { autoClose: 1000 });
            setToDelete(null);
        } catch (err) {
            console.error('Error deleting auction:', err);
            toast.error("Couldn't delete the auction");
        } finally {
            setDeleting(false);
        }
    };

    const list = useMemo(() => auctions || [], [auctions]);
    const counts = useMemo(() => {
        const c = { all: list.length, live: 0, upcoming: 0, ended: 0, pending: 0 };
        list.forEach((a) => {
            const s = auctionStatus(a);
            if (s === 'finalized' || s === 'ended') c.ended += 1;
            else c[s] += 1;
        });
        return c;
    }, [list]);

    const rows = useMemo(
        () =>
            list
                .filter((a) => {
                    if (tab === 'all') return true;
                    const s = auctionStatus(a);
                    return tab === 'ended' ? s === 'ended' || s === 'finalized' : s === tab;
                })
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
        [list, tab]
    );

    const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    const current = Math.min(page, totalPages);

    const tabs = [
        { key: 'all', label: 'All' },
        { key: 'live', label: 'Live' },
        { key: 'upcoming', label: 'Upcoming' },
        { key: 'ended', label: 'Ended' },
        { key: 'pending', label: 'Pending approval' },
    ];

    const cls = (base, name) => `${base} ${editErrors[name] ? 'is-invalid' : ''}`;
    const err = (name) => (editErrors[name] ? <div className="invalid-feedback">{editErrors[name]}</div> : null);

    return (
        <div className="page-my-auctions ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Home', to: '/' }, { label: 'My auctions' }]}
                eyebrow="Your auctions"
                title="My Auctions"
                subtitle="Track your auctions and their results. An auction can't be changed once it has bids."
                actions={
                    <Link to="/auction" className="btn btn-primary">
                        <i className="fa-solid fa-plus me-2" aria-hidden="true" />
                        Create auction
                    </Link>
                }
            />

            {error ? (
                <ErrorState title="Couldn't load your auctions" onRetry={() => fetchMyAuctions()} />
            ) : auctions === null ? (
                <CardGridSkeleton count={3} className="mya-list" />
            ) : list.length === 0 ? (
                <EmptyState
                    icon="fa-solid fa-gavel"
                    title="No Auctions Posted"
                    action={
                        <Link to="/auction" className="btn btn-primary">
                            Create your first auction
                        </Link>
                    }
                >
                    Sell land, machinery or livestock to the highest bidder.
                </EmptyState>
            ) : (
                <>
                    <div className="ga-stats mya-stats">
                        <StatCard label="Total" value={formatNumber(counts.all)} icon="fa-solid fa-layer-group" tone="info" />
                        <StatCard label="Live" value={formatNumber(counts.live)} icon="fa-solid fa-bolt" tone="forest" />
                        <StatCard label="Upcoming" value={formatNumber(counts.upcoming)} icon="fa-regular fa-calendar" tone="neutral" />
                        <StatCard label="Ended" value={formatNumber(counts.ended)} icon="fa-solid fa-flag-checkered" tone="neutral" />
                        <StatCard label="Pending approval" value={formatNumber(counts.pending)} icon="fa-solid fa-hourglass-half" tone="gold" />
                    </div>

                    <div className="ga-tabs mb-4" role="tablist" aria-label="Auction status">
                        {tabs.map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                role="tab"
                                className="ga-tabs__tab"
                                aria-selected={tab === t.key}
                                onClick={() => {
                                    setTab(t.key);
                                    setPage(1);
                                }}
                            >
                                {t.label}
                                <span className="ga-tabs__count">{counts[t.key]}</span>
                            </button>
                        ))}
                    </div>

                    {rows.length === 0 ? (
                        <EmptyState icon="fa-regular fa-folder-open" title="Nothing here">
                            No auctions in this tab.
                        </EmptyState>
                    ) : (
                        <div className="mya-list">
                            {paginate(rows, current, PER_PAGE).map((auction) => (
                                <AuctionCard
                                    key={auction._id}
                                    auction={auction}
                                    layout="list"
                                    actions={
                                        <div className="mya-actions">
                                            <Link to={`/auction/${auction._id}`} className="btn btn-sm btn-outline-primary">
                                                View
                                            </Link>
                                            <button type="button" className="btn btn-sm btn-primary" onClick={() => handleEdit(auction)}>
                                                <i className="fa-solid fa-pen me-1" aria-hidden="true" />
                                                Edit
                                            </button>
                                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToDelete(auction)}>
                                                Delete
                                            </button>
                                        </div>
                                    }
                                />
                            ))}
                        </div>
                    )}
                    <Pagination page={current} totalPages={totalPages} onChange={setPage} label="Auction pages" className="mt-4" />
                </>
            )}

            <Modal show={!!editMode} onHide={closeEdit} size="lg" scrollable centered aria-labelledby="mya-edit-title">
                <Modal.Header closeButton={!saving}>
                    <Modal.Title as="h2" id="mya-edit-title" className="h5 mb-0">
                        Edit auction
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <form
                        id="mya-edit-form"
                        noValidate
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleUpdate(editMode);
                        }}
                    >
                        <div className="row g-3">
                            <div className="col-12">
                                <label htmlFor="edit-title" className="form-label">
                                    Title
                                </label>
                                <input id="edit-title" type="text" name="title" maxLength={255} value={editData.title} onChange={handleEditChange} className={cls('form-control', 'title')} />
                                {err('title')}
                            </div>
                            <div className="col-12">
                                <label htmlFor="edit-description" className="form-label">
                                    Description
                                </label>
                                <textarea
                                    id="edit-description"
                                    name="description"
                                    rows={4}
                                    maxLength={5000}
                                    value={editData.description}
                                    onChange={handleEditChange}
                                    className={cls('form-control', 'description')}
                                />
                                {err('description')}
                            </div>
                            <div className="col-sm-6">
                                <label htmlFor="edit-category" className="form-label">
                                    Category
                                </label>
                                <select id="edit-category" name="category" value={editData.category} onChange={handleEditChange} className={cls('form-select', 'category')}>
                                    <option value="">Select category</option>
                                    {Object.entries(AUCTION_CATEGORIES).map(([value, label]) => (
                                        <option key={value} value={value}>
                                            {label}
                                        </option>
                                    ))}
                                    {editData.category && !AUCTION_CATEGORIES[editData.category] && <option value={editData.category}>{editData.category}</option>}
                                </select>
                                {err('category')}
                            </div>
                            <div className="col-sm-6">
                                <label htmlFor="edit-startBid" className="form-label">
                                    Starting bid (₹)
                                </label>
                                <input
                                    id="edit-startBid"
                                    type="number"
                                    name="startBid"
                                    min="0"
                                    value={editData.startBid}
                                    onChange={handleEditChange}
                                    className={cls('form-control', 'startBid')}
                                />
                                {err('startBid')}
                            </div>
                            <div className="col-sm-6">
                                <label htmlFor="edit-startDate" className="form-label">
                                    Start date
                                </label>
                                <input id="edit-startDate" type="date" name="startDate" value={editData.startDate} onChange={handleEditChange} className={cls('form-control', 'startDate')} />
                                {err('startDate')}
                            </div>
                            <div className="col-sm-6">
                                <label htmlFor="edit-endDate" className="form-label">
                                    End date
                                </label>
                                <input
                                    id="edit-endDate"
                                    type="date"
                                    name="endDate"
                                    min={editData.startDate || undefined}
                                    value={editData.endDate}
                                    onChange={handleEditChange}
                                    className={cls('form-control', 'endDate')}
                                />
                                {err('endDate')}
                            </div>
                            <div className="col-12">
                                <label htmlFor="edit-file" className="form-label">
                                    Photo
                                </label>
                                <div className="myp-photo">
                                    {previewUrl || editing?.file ? (
                                        <img src={previewUrl || fileUrl(editing.file)} alt={previewUrl ? 'New photo' : 'Current photo'} className="myp-photo__img" />
                                    ) : (
                                        <span className="myp-photo__img myp-photo__img--empty" aria-hidden="true">
                                            <i className="fa-solid fa-gavel" />
                                        </span>
                                    )}
                                    <div className="myp-photo__input">
                                        <input
                                            id="edit-file"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp,image/gif"
                                            onChange={(e) => setFile(e.target.files[0] || null)}
                                            className="form-control"
                                        />
                                        <small className="text-muted">{previewUrl ? 'This photo will replace the current one.' : 'Leave empty to keep the current photo.'}</small>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </form>
                </Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-secondary" onClick={closeEdit} disabled={saving}>
                        Cancel
                    </button>
                    <button type="submit" form="mya-edit-form" className="btn btn-primary" disabled={saving}>
                        {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                        Save
                    </button>
                </Modal.Footer>
            </Modal>

            <ConfirmModal
                show={!!toDelete}
                title="Delete this auction?"
                confirmLabel="Delete auction"
                busy={deleting}
                onConfirm={handleDelete}
                onCancel={() => setToDelete(null)}
            >
                {toDelete && (
                    <>
                        <strong>{toDelete.title}</strong> and all of its bids will be removed permanently. This can't be undone.
                    </>
                )}
            </ConfirmModal>
        </div>
    );
}
