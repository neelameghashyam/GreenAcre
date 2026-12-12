import { useFormik } from 'formik';
import { useContext } from 'react';
import AuthContext from '../../context/AuthContext';
import { AUCTION_CATEGORIES } from '../../utils/labels';
import { formatINR } from '../../utils/format';
import { MAX_LISTING_PHOTOS } from '../../utils/images';
import { PageHeader, PhotoPicker, usePhotos } from '../../components/ui';
import '../../styles/pages/create-property.css';
import '../../styles/pages/auctions.css';

// "Runs for 4 days" between two yyyy-mm-dd dates.
const durationLabel = (start, end) => {
    if (!start || !end) return '';
    const days = Math.round((new Date(end) - new Date(start)) / 86400000);
    if (!(days > 0)) return '';
    return `Runs for ${days} ${days === 1 ? 'day' : 'days'}`;
};

export default function AuctionForm() {
    const { handleAuctionCreation } = useContext(AuthContext);
    const photos = usePhotos(MAX_LISTING_PHOTOS);

    const formik = useFormik({
        initialValues: {
            title: '',
            description: '',
            category: '',
            startDate: '',
            endDate: '',
            startBid: '',
        },

        validate: (values) => {
            const errors = {};
            if (!values.title) errors.title = 'Title is required';
            else if (values.title.length > 255) errors.title = 'Title must be 255 characters or fewer';
            if (!values.description) errors.description = 'Description is required';
            else if (values.description.length > 5000) errors.description = 'Description must be 5000 characters or fewer';
            if (!values.category) errors.category = 'Category is required';
            if (!values.startDate) errors.startDate = 'Start Date is required';
            if (!values.endDate) errors.endDate = 'End Date is required';
            const startDate = new Date(values.startDate);
            const endDate = new Date(values.endDate);
            if (values.startDate && values.endDate && endDate <= startDate) {
                errors.endDate = 'End Date must be after Start Date';
            }
            if (!values.startBid) errors.startBid = 'Start Bid is required';
            else if (!(Number(values.startBid) >= 0)) errors.startBid = 'Start Bid must be a positive number';
            return errors;
        },

        onSubmit: async (values) => {
            if (photos.busy) return;
            const formData = new FormData();
            formData.append('title', values.title);
            formData.append('description', values.description);
            formData.append('category', values.category);
            formData.append('startDate', values.startDate);
            formData.append('endDate', values.endDate);
            formData.append('startBid', values.startBid);
            photos.appendTo(formData);
            await handleAuctionCreation(formData); // navigates to /auctions on success
        },
    });

    const v = formik.values;
    const showErr = (name) => (formik.touched[name] || formik.submitCount > 0) && formik.errors[name];
    const cls = (base, name) => `${base} ${showErr(name) ? 'is-invalid' : ''}`;
    const err = (name) => (showErr(name) ? <div className="invalid-feedback">{formik.errors[name]}</div> : null);
    const field = (name) => ({ name, value: v[name], onChange: formik.handleChange, onBlur: formik.handleBlur });

    return (
        <div className="page-create-auction ga-container ga-page">
            <PageHeader breadcrumb={[{ label: 'Auctions', to: '/auctions' }, { label: 'Create auction' }]} title="Create Auction" />

            <div className="ca-form">
                <p className="ca-note">
                    Your auction goes live after a moderator approves it. Bidding runs between the start and end dates you choose.
                </p>

                <form onSubmit={formik.handleSubmit} encType="multipart/form-data" noValidate>
                    <fieldset className="ca-section">
                        <legend className="ca-section__title">Item</legend>
                        <div className="ca-section__fields">
                            <div className="mb-3">
                                <label htmlFor="ca-title" className="form-label">
                                    Title
                                </label>
                                <input id="ca-title" type="text" maxLength={255} className={cls('form-control', 'title')} placeholder="e.g. 10 acre mango orchard, Ratnagiri" {...field('title')} />
                                {err('title')}
                            </div>
                            <div className="mb-3">
                                <label htmlFor="ca-category" className="form-label">
                                    Category
                                </label>
                                <select id="ca-category" className={cls('form-select', 'category')} {...field('category')}>
                                    <option value="">Select category</option>
                                    {Object.entries(AUCTION_CATEGORIES).map(([value, label]) => (
                                        <option key={value} value={value}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                                {err('category')}
                            </div>
                            <div>
                                <label htmlFor="ca-description" className="form-label">
                                    Description
                                </label>
                                <textarea id="ca-description" rows={5} maxLength={5000} className={cls('form-control', 'description')} {...field('description')} />
                                <div className="cp-counter">{v.description.length} / 5000 characters</div>
                                {err('description')}
                            </div>
                        </div>
                    </fieldset>

                    <fieldset className="ca-section">
                        <legend className="ca-section__title">Schedule</legend>
                        <div className="ca-section__fields">
                            <div className="row g-3">
                                <div className="col-sm-6">
                                    <label htmlFor="ca-start" className="form-label">
                                        Start Date
                                    </label>
                                    <input id="ca-start" type="date" className={cls('form-control', 'startDate')} {...field('startDate')} />
                                    {err('startDate')}
                                </div>
                                <div className="col-sm-6">
                                    <label htmlFor="ca-end" className="form-label">
                                        End Date
                                    </label>
                                    <input id="ca-end" type="date" min={v.startDate || undefined} className={cls('form-control', 'endDate')} {...field('endDate')} />
                                    {err('endDate')}
                                </div>
                            </div>
                            {durationLabel(v.startDate, v.endDate) && (
                                <p className="cp-counter mt-2">
                                    {durationLabel(v.startDate, v.endDate)}
                                </p>
                            )}
                        </div>
                    </fieldset>

                    <fieldset className="ca-section">
                        <legend className="ca-section__title">Pricing</legend>
                        <div className="ca-section__fields">
                            <label htmlFor="ca-startbid" className="form-label">
                                Start Bid (₹)
                            </label>
                            <input id="ca-startbid" type="number" min="0" inputMode="numeric" className={cls('form-control form-control-lg ca-bid', 'startBid')} {...field('startBid')} />
                            <div className="cp-counter">{v.startBid ? formatINR(v.startBid) : 'Bids must be higher than this amount.'}</div>
                            {err('startBid')}
                        </div>
                    </fieldset>

                    <fieldset className="ca-section">
                        <legend className="ca-section__title">Photos</legend>
                        <div className="ca-section__fields">
                            <PhotoPicker photos={photos} id="ca-file" label="Photos of the item" disabled={formik.isSubmitting} />
                        </div>
                    </fieldset>

                    <div className="cp-footer ca-footer">
                        <span className="cp-counter">All fields except the photos are required.</span>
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
