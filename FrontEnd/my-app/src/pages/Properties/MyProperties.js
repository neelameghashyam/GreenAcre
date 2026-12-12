import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from '../../config/axios';
import { useFormik } from 'formik';
import { toast } from 'react-toastify';
import StatesAndDistricts from '../../StatesAndDistricts.json';
import fileUrl from '../../utils/fileUrl';
import { OWNERSHIP, PROPERTY_TYPES, PURPOSES, UNITS } from '../../utils/labels';
import { formatNumber } from '../../utils/format';
import {
    CardGridSkeleton,
    ConfirmModal,
    EmptyState,
    ErrorState,
    Modal,
    PageHeader,
    Pagination,
    PropertyCard,
    SearchBar,
    StatCard,
    paginate,
} from '../../components/ui';
import '../../styles/pages/my-properties.css';

const PER_PAGE = 10;
const auth = () => ({ headers: { Authorization: localStorage.getItem('token') } });
const norm = (s) => (s || '').toString().toLowerCase();

const SORTS = {
    newest: { label: 'Newest first', fn: (a, b) => new Date(b.createdAt) - new Date(a.createdAt) },
    priceDesc: { label: 'Price: high to low', fn: (a, b) => (b.price || 0) - (a.price || 0) },
    priceAsc: { label: 'Price: low to high', fn: (a, b) => (a.price || 0) - (b.price || 0) },
    views: { label: 'Most viewed', fn: (a, b) => (b.views || 0) - (a.views || 0) },
};

const initialValues = {
    type: '',
    propertyType: '',
    description: '',
    city: '',
    pincode: '',
    address: '',
    area: '',
    unitMeasurement: '',
    ownerShip: '',
    price: '',
    state: '',
};

export default function MyProperties() {
    const [posts, setPosts] = useState(null); // null = loading
    const [error, setError] = useState(false);
    const [editMode, setEditMode] = useState(null);
    const [editing, setEditing] = useState(null); // the post being edited (for its current photo)
    const [selectedFile, setSelectedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState('');
    const [toDelete, setToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [tab, setTab] = useState('all');
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState('newest');
    const [page, setPage] = useState(1);

    const formik = useFormik({
        initialValues,
        validate: (values) => {
            const errors = {};
            if (!values.type) errors.type = 'Type is required';
            if (!values.propertyType) errors.propertyType = 'Property type is required';
            if (!values.description) errors.description = 'Description is required';
            else if (String(values.description).trim().length < 10 || String(values.description).length > 2000)
                errors.description = 'Description must be between 10 and 2000 characters';
            if (!values.city) errors.city = 'City is required';
            if (!values.pincode) errors.pincode = 'Pincode is required';
            else if (!/^\d{6}$/.test(String(values.pincode))) errors.pincode = 'Pincode must be 6 digits';
            if (values.address && (String(values.address).trim().length < 10 || String(values.address).length > 300))
                errors.address = 'Address must be between 10 and 300 characters';
            if (!values.state) errors.state = 'State is required';
            if (!values.ownerShip) errors.ownerShip = 'Ownership is required';
            if (!values.area && values.area !== 0) errors.area = 'Area is required';
            if (!values.unitMeasurement) errors.unitMeasurement = 'Unit measurement is required';
            if (!values.price && values.price !== 0) errors.price = 'Price is required';
            return errors;
        },
        onSubmit: (values) => handleUpdate(editMode, values),
    });

    const load = useCallback(async () => {
        setError(false);
        setPosts(null);
        try {
            const response = await axios.get('/api/property/my-properties', auth());
            setPosts(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            console.error('Error fetching posts:', err);
            setError(true);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // Preview of a newly chosen photo; released when it changes or the dialog closes.
    useEffect(() => {
        if (!selectedFile) {
            setPreviewUrl('');
            return undefined;
        }
        const url = URL.createObjectURL(selectedFile);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [selectedFile]);

    const handleFileChange = (e) => setSelectedFile(e.target.files[0] || null);

    const handleEdit = (post) => {
        setEditMode(post._id);
        setEditing(post);
        formik.resetForm();
        formik.setValues({
            type: post.type ?? '',
            propertyType: post.propertyType ?? '',
            description: post.description ?? '',
            city: post.city ?? '',
            pincode: post.pincode ?? '',
            address: post.address ?? '',
            area: post.area ?? '',
            unitMeasurement: post.unitMeasurement ?? '',
            ownerShip: post.ownerShip ?? '',
            price: post.price ?? '',
            state: post.state ?? '',
        });
        setSelectedFile(null);
    };

    const closeEdit = () => {
        if (formik.isSubmitting) return;
        setEditMode(null);
        setEditing(null);
        setSelectedFile(null);
    };

    const handleUpdate = async (postId, values) => {
        const formData = new FormData();
        Object.keys(values).forEach((key) => {
            formData.append(key, values[key]);
        });
        if (selectedFile) {
            formData.append('file', selectedFile);
        }
        try {
            const response = await axios.put(`/api/property/edit/${postId}`, formData, {
                headers: {
                    Authorization: localStorage.getItem('token'),
                    'Content-Type': 'multipart/form-data',
                },
            });
            toast('Successfully Edited', { autoClose: 1000 });
            setPosts((list) => list.map((post) => (post._id === postId ? response.data : post)));
            setEditMode(null);
            setEditing(null);
            setSelectedFile(null);
            formik.resetForm();
        } catch (err) {
            console.error('Error updating post:', err);
            toast.error('Error updating post');
        }
    };

    const handleDelete = async () => {
        const postId = toDelete._id;
        setDeleting(true);
        try {
            await axios.delete(`/api/property/post-delete/${postId}`, auth());
            setPosts((list) => list.filter((post) => post._id !== postId));
            toast('Post Deleted Successfully', { autoClose: 1000 });
            setToDelete(null);
        } catch (err) {
            console.error('Error deleting post:', err);
            toast.error("Couldn't delete the property");
        } finally {
            setDeleting(false);
        }
    };

    const handleStateChange = (event) => {
        formik.setFieldValue('state', event.target.value);
        formik.setFieldValue('city', '');
    };

    const handleDistrictChange = (event) => formik.setFieldValue('city', event.target.value);

    const selectedStateObject = StatesAndDistricts.find((stateObj) => stateObj.state === formik.values.state);

    const list = posts || [];
    const liveCount = list.filter((p) => p.approved).length;
    const pendingCount = list.length - liveCount;
    const totalViews = list.reduce((sum, p) => sum + (Number(p.views) || 0), 0);

    const rows = useMemo(() => {
        const q = norm(query).trim();
        return (posts || [])
            .filter((p) => (tab === 'live' ? p.approved : tab === 'pending' ? !p.approved : true))
            .filter((p) => !q || [p.propertyType, p.city, p.state, p.address, p.description, p.pincode].some((v) => norm(v).includes(q)))
            .sort(SORTS[sort].fn);
    }, [posts, tab, query, sort]);

    const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    const current = Math.min(page, totalPages);

    const f = formik;
    const err = (name) => (f.touched[name] || f.submitCount > 0) && f.errors[name];
    const fieldClass = (base, name) => `${base} ${err(name) ? 'is-invalid' : ''}`;
    const errorText = (name) => (err(name) ? <div className="invalid-feedback">{f.errors[name]}</div> : null);

    const tabs = [
        { key: 'all', label: 'All', count: list.length },
        { key: 'live', label: 'Live', count: liveCount },
        { key: 'pending', label: 'Pending review', count: pendingCount },
    ];

    return (
        <div className="page-my-properties ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Home', to: '/' }, { label: 'My properties' }]}
                eyebrow="Your listings"
                title="My properties"
                subtitle="Manage the land you've listed. New and edited listings are reviewed by a moderator."
                actions={
                    <Link to="/property" className="btn btn-primary">
                        <i className="fa-solid fa-plus me-2" aria-hidden="true" />
                        Post new property
                    </Link>
                }
            />

            {error ? (
                <ErrorState title="Couldn't load your properties" onRetry={load} />
            ) : posts === null ? (
                <CardGridSkeleton count={3} className="myp-list" />
            ) : list.length === 0 ? (
                <EmptyState
                    icon="fa-solid fa-seedling"
                    title="You haven't listed any property yet"
                    action={
                        <Link to="/property" className="btn btn-primary">
                            Post your first property
                        </Link>
                    }
                >
                    List farm land, a dairy or poultry farm, or an agri-industrial plot. It takes a few minutes.
                </EmptyState>
            ) : (
                <>
                    <div className="ga-stats myp-stats">
                        <StatCard label="Total listed" value={formatNumber(list.length)} icon="fa-solid fa-layer-group" tone="info" />
                        <StatCard label="Live" value={formatNumber(liveCount)} icon="fa-solid fa-circle-check" tone="forest" />
                        <StatCard label="Pending review" value={formatNumber(pendingCount)} icon="fa-solid fa-hourglass-half" tone="gold" />
                        <StatCard label="Owner-detail views" value={formatNumber(totalViews)} icon="fa-regular fa-eye" tone="neutral" />
                    </div>

                    <div className="myp-controls">
                        <div className="ga-tabs" role="tablist" aria-label="Listing status">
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
                                    <span className="ga-tabs__count">{t.count}</span>
                                </button>
                            ))}
                        </div>
                        <div className="ga-toolbar">
                            <SearchBar
                                id="myp-search"
                                value={query}
                                onSearch={(v) => {
                                    setQuery(v);
                                    setPage(1);
                                }}
                                placeholder="Search your listings"
                                label="Search your listings"
                            />
                            <label htmlFor="myp-sort" className="ga-visually-hidden">
                                Sort by
                            </label>
                            <select id="myp-sort" className="form-select" value={sort} onChange={(e) => setSort(e.target.value)}>
                                {Object.entries(SORTS).map(([k, s]) => (
                                    <option key={k} value={k}>
                                        {s.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {rows.length === 0 ? (
                        <EmptyState icon="fa-solid fa-magnifying-glass" title="No listings match">
                            Try another tab or search.
                        </EmptyState>
                    ) : (
                        <div className="myp-list">
                            {paginate(rows, current, PER_PAGE).map((post) => (
                                <PropertyCard
                                    key={post._id}
                                    post={post}
                                    layout="list"
                                    showApproval
                                    excerpt
                                    showDate
                                    actions={
                                        <div className="myp-actions">
                                            <Link to={`/property/${post._id}`} className="btn btn-sm btn-outline-primary">
                                                View
                                            </Link>
                                            <button type="button" className="btn btn-sm btn-primary" onClick={() => handleEdit(post)}>
                                                <i className="fa-solid fa-pen me-1" aria-hidden="true" />
                                                Edit
                                            </button>
                                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToDelete(post)}>
                                                Delete
                                            </button>
                                        </div>
                                    }
                                />
                            ))}
                        </div>
                    )}
                    <Pagination page={current} totalPages={totalPages} onChange={setPage} label="Listing pages" className="mt-4" />
                </>
            )}

            <Modal show={!!editMode} onHide={closeEdit} size="lg" scrollable centered aria-labelledby="myp-edit-title">
                <Modal.Header closeButton={!f.isSubmitting}>
                    <Modal.Title as="h2" id="myp-edit-title" className="h5 mb-0">
                        Edit property
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <form id="myp-edit-form" onSubmit={f.handleSubmit} encType="multipart/form-data" noValidate>
                        <div className="row g-3">
                            <div className="col-sm-6">
                                <label htmlFor="edit-type" className="form-label">
                                    Purpose
                                </label>
                                <select id="edit-type" name="type" className={fieldClass('form-select', 'type')} value={f.values.type} onChange={f.handleChange} onBlur={f.handleBlur}>
                                    <option value="">Select purpose</option>
                                    {Object.entries(PURPOSES).map(([v, l]) => (
                                        <option key={v} value={v}>
                                            {l}
                                        </option>
                                    ))}
                                </select>
                                {errorText('type')}
                            </div>
                            <div className="col-sm-6">
                                <label htmlFor="edit-propertyType" className="form-label">
                                    Property type
                                </label>
                                <select
                                    id="edit-propertyType"
                                    name="propertyType"
                                    className={fieldClass('form-select', 'propertyType')}
                                    value={f.values.propertyType}
                                    onChange={f.handleChange}
                                    onBlur={f.handleBlur}
                                >
                                    <option value="">Select property type</option>
                                    {PROPERTY_TYPES.map((t) => (
                                        <option key={t} value={t}>
                                            {t}
                                        </option>
                                    ))}
                                </select>
                                {errorText('propertyType')}
                            </div>
                            <div className="col-12">
                                <label htmlFor="edit-description" className="form-label">
                                    Description
                                </label>
                                <textarea
                                    id="edit-description"
                                    name="description"
                                    rows={4}
                                    maxLength={2000}
                                    className={fieldClass('form-control', 'description')}
                                    value={f.values.description}
                                    onChange={f.handleChange}
                                    onBlur={f.handleBlur}
                                />
                                {errorText('description')}
                            </div>
                            <div className="col-sm-6">
                                <label htmlFor="edit-state" className="form-label">
                                    State
                                </label>
                                <select id="edit-state" name="state" className={fieldClass('form-select', 'state')} value={f.values.state} onChange={handleStateChange} onBlur={f.handleBlur}>
                                    <option value="">Select state</option>
                                    {StatesAndDistricts.map((stateObj) => (
                                        <option key={stateObj.state} value={stateObj.state}>
                                            {stateObj.state}
                                        </option>
                                    ))}
                                </select>
                                {errorText('state')}
                            </div>
                            <div className="col-sm-6">
                                <label htmlFor="edit-city" className="form-label">
                                    District
                                </label>
                                <select
                                    id="edit-city"
                                    name="city"
                                    className={fieldClass('form-select', 'city')}
                                    value={f.values.city}
                                    onChange={handleDistrictChange}
                                    onBlur={f.handleBlur}
                                    disabled={!f.values.state}
                                >
                                    <option value="">Select district</option>
                                    {selectedStateObject?.districts.map((district) => (
                                        <option key={district} value={district}>
                                            {district}
                                        </option>
                                    ))}
                                </select>
                                {errorText('city')}
                            </div>
                            <div className="col-sm-4">
                                <label htmlFor="edit-pincode" className="form-label">
                                    Pincode
                                </label>
                                <input
                                    id="edit-pincode"
                                    type="number"
                                    name="pincode"
                                    inputMode="numeric"
                                    className={fieldClass('form-control', 'pincode')}
                                    value={f.values.pincode}
                                    onChange={f.handleChange}
                                    onBlur={f.handleBlur}
                                />
                                {errorText('pincode')}
                            </div>
                            <div className="col-sm-8">
                                <label htmlFor="edit-address" className="form-label">
                                    Address
                                </label>
                                <input
                                    id="edit-address"
                                    type="text"
                                    name="address"
                                    maxLength={300}
                                    className={fieldClass('form-control', 'address')}
                                    value={f.values.address}
                                    onChange={f.handleChange}
                                    onBlur={f.handleBlur}
                                />
                                {errorText('address')}
                            </div>
                            <div className="col-sm-4">
                                <label htmlFor="edit-area" className="form-label">
                                    Area
                                </label>
                                <input
                                    id="edit-area"
                                    type="number"
                                    name="area"
                                    min="0"
                                    step="any"
                                    className={fieldClass('form-control', 'area')}
                                    value={f.values.area}
                                    onChange={f.handleChange}
                                    onBlur={f.handleBlur}
                                />
                                {errorText('area')}
                            </div>
                            <div className="col-sm-4">
                                <label htmlFor="edit-unit" className="form-label">
                                    Unit
                                </label>
                                <select
                                    id="edit-unit"
                                    name="unitMeasurement"
                                    className={fieldClass('form-select', 'unitMeasurement')}
                                    value={f.values.unitMeasurement}
                                    onChange={f.handleChange}
                                    onBlur={f.handleBlur}
                                >
                                    <option value="">Select unit</option>
                                    {Object.entries(UNITS).map(([v, l]) => (
                                        <option key={v} value={v}>
                                            {l}
                                        </option>
                                    ))}
                                    {f.values.unitMeasurement && !UNITS[f.values.unitMeasurement] && (
                                        <option value={f.values.unitMeasurement}>{f.values.unitMeasurement}</option>
                                    )}
                                </select>
                                {errorText('unitMeasurement')}
                            </div>
                            <div className="col-sm-4">
                                <label htmlFor="edit-ownership" className="form-label">
                                    Ownership
                                </label>
                                <select
                                    id="edit-ownership"
                                    name="ownerShip"
                                    className={fieldClass('form-select', 'ownerShip')}
                                    value={f.values.ownerShip}
                                    onChange={f.handleChange}
                                    onBlur={f.handleBlur}
                                >
                                    <option value="">Select ownership</option>
                                    {Object.entries(OWNERSHIP).map(([v, l]) => (
                                        <option key={v} value={v}>
                                            {l}
                                        </option>
                                    ))}
                                    {f.values.ownerShip && !OWNERSHIP[f.values.ownerShip] && <option value={f.values.ownerShip}>{f.values.ownerShip}</option>}
                                </select>
                                {errorText('ownerShip')}
                            </div>
                            <div className="col-sm-6">
                                <label htmlFor="edit-price" className="form-label">
                                    Price (₹)
                                </label>
                                <input
                                    id="edit-price"
                                    type="number"
                                    name="price"
                                    min="0"
                                    className={fieldClass('form-control', 'price')}
                                    value={f.values.price}
                                    onChange={f.handleChange}
                                    onBlur={f.handleBlur}
                                />
                                {errorText('price')}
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
                                            <i className="fa-solid fa-seedling" />
                                        </span>
                                    )}
                                    <div className="myp-photo__input">
                                        <input id="edit-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="form-control" onChange={handleFileChange} />
                                        <small className="text-muted">{previewUrl ? 'This photo will replace the current one.' : 'Leave empty to keep the current photo. Up to 5 MB.'}</small>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </form>
                </Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-secondary" onClick={closeEdit} disabled={f.isSubmitting}>
                        Cancel
                    </button>
                    <button type="submit" form="myp-edit-form" className="btn btn-primary" disabled={f.isSubmitting}>
                        {f.isSubmitting && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                        Update
                    </button>
                </Modal.Footer>
            </Modal>

            <ConfirmModal
                show={!!toDelete}
                title="Delete this property?"
                confirmLabel="Delete property"
                busy={deleting}
                onConfirm={handleDelete}
                onCancel={() => setToDelete(null)}
            >
                {toDelete && (
                    <>
                        <strong>
                            {toDelete.propertyType}
                            {toDelete.city ? ` in ${toDelete.city}` : ''}
                        </strong>{' '}
                        will be removed permanently, along with its photo. This can't be undone.
                    </>
                )}
            </ConfirmModal>
        </div>
    );
}
