import { useState } from 'react';
import { Page, Text, View, Document, StyleSheet, PDFDownloadLink, Svg, Rect, Circle, Path } from '@react-pdf/renderer';
import Logo from '../components/Logo';
import { PageHeader } from '../components/ui';
import '../styles/pages/tools.css';

const FOREST = '#173f2a';

// Styles for the PDF document (brand colours; same fields as before).
const styles = StyleSheet.create({
  page: { padding: 0, fontSize: 11, fontFamily: 'Helvetica', backgroundColor: '#fff', color: '#1c2a21' },
  band: { backgroundColor: FOREST, paddingVertical: 18, paddingHorizontal: 40, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center' },
  brandText: { color: '#fff', fontSize: 16, fontFamily: 'Helvetica-Bold', marginLeft: 8 },
  brandAcre: { color: '#e7be69' },
  bandTitle: { color: '#fff', fontSize: 20, fontFamily: 'Helvetica-Bold' },
  body: { paddingHorizontal: 40, paddingTop: 28 },
  intro: { fontSize: 11, lineHeight: 1.6, marginBottom: 18 },
  bold: { fontFamily: 'Helvetica-Bold' },
  table: { borderWidth: 1, borderColor: '#d5ddd5', borderRadius: 4 },
  row: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#e6ece6' },
  rowLast: { flexDirection: 'row' },
  label: { width: '38%', padding: 9, backgroundColor: '#f3f6f2', fontFamily: 'Helvetica-Bold', fontSize: 10, color: '#4a5a4f' },
  value: { width: '62%', padding: 9, fontSize: 11 },
  signature: { marginTop: 56, borderTopWidth: 1, borderTopColor: '#1c2a21', width: '40%', textAlign: 'center', paddingTop: 6, alignSelf: 'flex-end' },
  footer: { position: 'absolute', bottom: 24, left: 40, right: 40, textAlign: 'center', fontSize: 9, color: '#7a867e' },
});

const FIELDS = [
  ['tenantName', 'Tenant Name'],
  ['ownerName', 'Owner Name'],
  ['rentAmount', 'Rent Amount (Rs)'],
  ['ownerPan', 'Owner PAN'],
  ['rentedAddress', 'Rented Property Address'],
  ['ownerAddress', 'Owner Address'],
  ['startDate', 'Receipt Start Date'],
  ['endDate', 'Receipt End Date'],
];

// Logo mark drawn with react-pdf primitives (the PDF renderer can't embed SVG files).
const PdfMark = () => (
  <Svg viewBox="0 0 64 64" style={{ width: 26, height: 26 }}>
    <Rect x="0" y="0" width="64" height="64" rx="16" fill="#214e34" />
    <Circle cx="44" cy="20" r="8" fill="#e7be69" />
    <Path d="M6 46c12-9 40-9 52 0v4a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8z" fill="#367a4c" />
    <Path d="M20 42c0-13 9-21 22-21-1 13-9 21-22 21z" fill="#a9cc8a" />
  </Svg>
);

// PDF Document component
const RentReceiptDocument = ({ receiptData }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <View style={styles.band}>
        <View style={styles.brand}>
          <PdfMark />
          <Text style={styles.brandText}>
            Green<Text style={styles.brandAcre}>Acre</Text>
          </Text>
        </View>
        <Text style={styles.bandTitle}>Rent Receipt</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.intro}>
          Received a sum of <Text style={styles.bold}>Rs {receiptData.rentAmount}</Text> from <Text style={styles.bold}>{receiptData.tenantName}</Text> towards
          the rent of the property described below, for the period {receiptData.startDate} to {receiptData.endDate}.
        </Text>
        <View style={styles.table}>
          {FIELDS.map(([key, label], i) => (
            <View key={key} style={i === FIELDS.length - 1 ? styles.rowLast : styles.row}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.value}>{receiptData[key]}</Text>
            </View>
          ))}
        </View>
        <View style={styles.signature}>
          <Text>Signature</Text>
          <Text>{receiptData.ownerName}</Text>
        </View>
      </View>
      <Text style={styles.footer}>Generated with the GreenAcre rent receipt tool.</Text>
    </Page>
  </Document>
);

const EMPTY = { tenantName: '', ownerName: '', rentAmount: '', ownerPan: '', rentedAddress: '', ownerAddress: '', startDate: '', endDate: '' };

const GROUPS = [
  { title: 'Landlord', fields: [['ownerName', 'Owner name', 'text', 'name'], ['ownerPan', 'Owner PAN', 'text'], ['ownerAddress', 'Owner address', 'text', 'street-address']] },
  { title: 'Tenant', fields: [['tenantName', 'Tenant name', 'text', 'name']] },
  { title: 'Property', fields: [['rentedAddress', 'Rented property address', 'text']] },
  { title: 'Payment', fields: [['rentAmount', 'Rent amount (Rs)', 'text'], ['startDate', 'Receipt start date', 'date'], ['endDate', 'Receipt end date', 'date']] },
];

const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export default function RentReceipt() {
  const [formData, setFormData] = useState(EMPTY);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((f) => ({ ...f, [name]: value }));
  };

  const handleClearForm = () => setFormData(EMPTY);

  const missing = FIELDS.filter(([k]) => !String(formData[k]).trim());
  const dateError = formData.startDate && formData.endDate && formData.endDate < formData.startDate ? 'End date must be on or after the start date' : '';
  const ready = missing.length === 0 && !dateError;

  return (
    <div className="page-tools page-receipt ga-container ga-page">
      <PageHeader
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Rent Receipt' }]}
        eyebrow="Free tool"
        title="Rent Receipt Generator"
        subtitle="Fill in the details, check the preview and download a ready-to-sign PDF. Nothing is stored on our servers."
      />

      <div className="tl-receipt">
        <form className="ga-card tl-receipt__form" onSubmit={(e) => e.preventDefault()}>
          {GROUPS.map((g) => (
            <fieldset key={g.title} className="tl-group">
              <legend>{g.title}</legend>
              <div className="tl-group__grid">
                {g.fields.map(([name, label, type, ac]) => (
                  <div key={name} className={name.endsWith('Address') ? 'tl-span' : ''}>
                    <label className="form-label" htmlFor={`rr-${name}`}>{label}</label>
                    <input
                      id={`rr-${name}`}
                      type={type}
                      name={name}
                      className={`form-control ${name === 'endDate' && dateError ? 'is-invalid' : ''}`}
                      value={formData[name]}
                      onChange={handleChange}
                      autoComplete={ac || 'off'}
                      inputMode={name === 'rentAmount' ? 'decimal' : undefined}
                      required
                    />
                    {name === 'endDate' && dateError && <div className="invalid-feedback">{dateError}</div>}
                  </div>
                ))}
              </div>
            </fieldset>
          ))}

          <div className="tl-receipt__actions">
            {ready ? (
              <PDFDownloadLink
                document={<RentReceiptDocument receiptData={formData} />}
                fileName="Rent_Receipt.pdf"
                className="btn btn-primary btn-lg"
                onClick={handleClearForm}
              >
                {({ loading }) => (loading ? 'Preparing PDF…' : 'Generate Receipt')}
              </PDFDownloadLink>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" disabled>
                Generate Receipt
              </button>
            )}
            <button type="button" className="btn btn-outline-secondary" onClick={handleClearForm}>
              Clear
            </button>
            {!ready && (
              <p className="tl-receipt__hint">
                {dateError || `Fill in all ${FIELDS.length} fields to download (${missing.length} left).`}
              </p>
            )}
          </div>
        </form>

        <aside className="tl-preview" aria-label="Receipt preview">
          <div className="tl-preview__paper">
            <div className="tl-preview__band">
              <Logo tone="light" size="sm" />
              <span>Rent Receipt</span>
            </div>
            <div className="tl-preview__body">
              <p>
                Received a sum of <strong>Rs {formData.rentAmount || '—'}</strong> from <strong>{formData.tenantName || '—'}</strong> towards the rent of the
                property described below, for the period {fmtDate(formData.startDate)} to {fmtDate(formData.endDate)}.
              </p>
              <dl className="tl-preview__table">
                {FIELDS.map(([key, label]) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{(key.endsWith('Date') ? (formData[key] ? formData[key] : '') : formData[key]) || '—'}</dd>
                  </div>
                ))}
              </dl>
              <div className="tl-preview__sign">
                <span>Signature</span>
                <span>{formData.ownerName}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
