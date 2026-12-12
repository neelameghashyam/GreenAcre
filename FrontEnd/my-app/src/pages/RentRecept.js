import { useState } from 'react';
import { toast } from 'react-toastify';
import { Button, Field, PageHeader } from '../components/ui';
import { createReceiptPdf } from '../components/RentReceiptDocument';
import { LIMITS, PAYMENT_MODES, buildReceipt, receiptErrors, receiptFileName } from '../utils/receipt';
import '../styles/pages/tools.css';

const EMPTY = { ownerName: '', ownerPan: '', ownerAddress: '', tenantName: '', rentedAddress: '', rentAmount: '', paymentMode: '', startDate: '', endDate: '' };

const MODE_OPTIONS = [{ value: '', label: 'Select' }, ...PAYMENT_MODES];

const GROUPS = [
  {
    title: 'Landlord',
    fields: [
      { name: 'ownerName', label: 'Owner name', autoComplete: 'name', maxLength: LIMITS.name },
      { name: 'ownerPan', label: 'Owner PAN (optional)', maxLength: 10, autoCapitalize: 'characters' },
      { name: 'ownerAddress', label: 'Owner address', as: 'textarea', rows: 2, autoComplete: 'street-address', maxLength: LIMITS.address },
    ],
  },
  { title: 'Tenant', fields: [{ name: 'tenantName', label: 'Tenant name', maxLength: LIMITS.name }] },
  { title: 'Property', fields: [{ name: 'rentedAddress', label: 'Rented property address', as: 'textarea', rows: 2, maxLength: LIMITS.address }] },
  {
    title: 'Payment',
    fields: [
      { name: 'rentAmount', label: 'Rent amount (₹)', inputMode: 'decimal', maxLength: 20 },
      { name: 'paymentMode', label: 'Payment mode', as: 'select', options: MODE_OPTIONS },
      { name: 'startDate', label: 'Period start date', type: 'date', max: '9999-12-31' },
      { name: 'endDate', label: 'Period end date', type: 'date', max: '9999-12-31' },
    ],
  },
];

const FIELD_NAMES = GROUPS.flatMap((g) => g.fields.map((f) => f.name));

function saveFile(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Keep the file around until the browser has surely finished saving it.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Same parts, in the same order, as the PDF in components/RentReceiptDocument.js.
function ReceiptPreview({ receipt }) {
  const show = (value) => value || '—';
  return (
    <div className="tl-preview__paper">
      <h2 className="tl-preview__title">Rent Receipt</h2>
      <div className="tl-preview__sum">
        <div className="tl-preview__cols">
          <div>
            <span className="tl-preview__label">Amount received</span>
            <span className="tl-preview__amount">{show(receipt.amount)}</span>
          </div>
          <div>
            <span className="tl-preview__label">For the period</span>
            <span className="tl-preview__strong">{show(receipt.period)}</span>
          </div>
        </div>
        <p className="tl-preview__words">{show(receipt.amountWords)}</p>
      </div>
      <p className="tl-preview__intro">
        Received with thanks from <strong>{show(receipt.tenantName)}</strong>, paid {show(receipt.paidBy)}, as rent for the property below.
      </p>
      <div className="tl-preview__section">
        <span className="tl-preview__label">Rented property</span>
        <span>{show(receipt.rentedAddress)}</span>
      </div>
      <div className="tl-preview__section tl-preview__cols">
        <div>
          <span className="tl-preview__label">Landlord</span>
          <span className="tl-preview__strong">{show(receipt.ownerName)}</span>
          <span>{receipt.ownerAddress}</span>
          {receipt.ownerPan && <span>PAN: {receipt.ownerPan}</span>}
        </div>
        <div>
          <span className="tl-preview__label">Tenant</span>
          <span className="tl-preview__strong">{show(receipt.tenantName)}</span>
        </div>
      </div>
      <div className="tl-preview__signrow">
        {receipt.needsStamp && <div className="tl-preview__stamp">Revenue stamp</div>}
        <div className="tl-preview__sign">
          <span className="tl-preview__strong">{receipt.ownerName}</span>
          <span className="tl-preview__label">Landlord's signature</span>
          <span className="tl-preview__label tl-preview__date">Date</span>
        </div>
      </div>
      <p className="tl-preview__footer">Made with the GreenAcre rent receipt tool</p>
    </div>
  );
}

export default function RentReceipt() {
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState({});
  const [saving, setSaving] = useState(false);

  const errors = receiptErrors(form);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: name === 'ownerPan' ? value.toUpperCase() : value }));
  };

  // Leaving an empty field is not a mistake yet; the download button checks for those.
  const handleBlur = (e) => {
    const { name, value } = e.target;
    if (value) setTouched((t) => ({ ...t, [name]: true }));
  };

  const handleClear = () => {
    setForm(EMPTY);
    setTouched({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const firstError = FIELD_NAMES.find((name) => errors[name]);
    if (firstError) {
      setTouched(Object.fromEntries(FIELD_NAMES.map((name) => [name, true])));
      document.getElementById(`rr-${firstError}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      saveFile(await createReceiptPdf(buildReceipt(form)), receiptFileName(form));
    } catch (err) {
      toast.error("Couldn't make the PDF. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-tools page-receipt ga-container ga-page">
      <PageHeader
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Rent Receipt' }]}
        title="Rent Receipt Generator"
        subtitle="Fill in the details, check the preview and download a ready-to-sign PDF. Nothing is stored on our servers."
      />

      <div className="tl-receipt">
        <form className="tl-receipt__form" onSubmit={handleSubmit} noValidate>
          {GROUPS.map((g) => (
            <fieldset key={g.title} className="tl-group">
              <legend>{g.title}</legend>
              <div className="tl-group__grid">
                {g.fields.map(({ name, ...field }) => (
                  <Field
                    key={name}
                    id={`rr-${name}`}
                    name={name}
                    className={field.as === 'textarea' ? 'tl-span' : ''}
                    value={form[name]}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={touched[name] ? errors[name] : undefined}
                    autoComplete="off"
                    aria-required={name !== 'ownerPan'}
                    {...field}
                  />
                ))}
              </div>
            </fieldset>
          ))}

          <div className="tl-receipt__actions">
            <Button type="submit" size="lg" loading={saving}>
              {saving ? 'Preparing PDF…' : 'Download receipt'}
            </Button>
            <Button variant="outline-secondary" onClick={handleClear} disabled={saving}>
              Clear
            </Button>
          </div>
        </form>

        <aside className="tl-preview" aria-label="Receipt preview">
          <ReceiptPreview receipt={buildReceipt(form)} />
        </aside>
      </div>
    </div>
  );
}
