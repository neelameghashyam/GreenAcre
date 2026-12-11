import { useMemo, useState } from 'react';
import Select from 'react-select';
import { PageHeader } from '../components/ui';
import '../styles/pages/tools.css';

// Unit list and factors are unchanged from the original converter.
const unitOptions = [
    { value: 'SqYard', label: 'Square Yard' },
    { value: 'Acre', label: 'Acre' },
    { value: 'SqMeter', label: 'Square Meter' },
    { value: 'Hectare', label: 'Hectare' },
    { value: 'SqFoot', label: 'Square Foot' },
    { value: 'SqKm', label: 'Square Kilometer' },
    { value: 'SqMile', label: 'Square Mile' },
    { value: 'Lessa', label: 'Lessa' },
    { value: 'Gaj', label: 'Gaj' },
    { value: 'Marla', label: 'Marla' },
    { value: 'SqKaram', label: 'Square Karam' },
    { value: 'SqCm', label: 'Square Centimeter' },
    { value: 'Ankanam', label: 'Ankanam' },
    { value: 'Killa', label: 'Killa' },
    { value: 'Kanal', label: 'Kanal' },
    { value: 'Ground', label: 'Ground' },
    { value: 'Chatak', label: 'Chatak' },
    { value: 'Pura', label: 'Pura' },
    { value: 'Dismil', label: 'Dismil' },
    { value: 'Gajam', label: 'Gajam' },
    { value: 'Bigha', label: 'Bigha' },
    { value: 'BiswaKacha', label: 'Biswa Kacha' },
    { value: 'Dhur', label: 'Dhur' },
    { value: 'Perch', label: 'Perch' },
    { value: 'Murabba', label: 'Murabba' },
    { value: 'Biswa', label: 'Biswa' },
    { value: 'SqInch', label: 'Square Inch' },
    { value: 'Nali', label: 'Nali' },
    { value: 'Cent', label: 'Cent' },
    { value: 'Decimal', label: 'Decimal' },
    { value: 'Guntha', label: 'Guntha' },
    { value: 'Katha', label: 'Katha' },
];

const conversionToSqMeter = {
    SqYard: 0.836127,
    Acre: 4046.85642,
    SqMeter: 1,
    Hectare: 10000,
    SqFoot: 0.092903,
    SqKm: 1e6,
    SqMile: 2.58999e6,
    Lessa: 1 / 20,
    Gaj: 0.836127,
    Marla: 25.2929,
    SqKaram: 3.3445,
    SqCm: 0.0001,
    Ankanam: 67.26,
    Killa: 4046.85642,
    Kanal: 505.857,
    Ground: 203,
    Chatak: 45.0,
    Pura: 71.26,
    Dismil: 40.4686,
    Gajam: 0.836127,
    Bigha: 1337.803776,
    BiswaKacha: 55.7413,
    Dhur: 3.3445,
    Perch: 25.2929,
    Murabba: 101171.4106,
    Biswa: 125.421,
    SqInch: 0.00064516,
    Nali: 202.34,
    Cent: 40.4686,
    Decimal: 40.4686,
    Guntha: 101.171,
    Katha: 126.441,
};

const convert = (value, from, to) => (parseFloat(value) * conversionToSqMeter[from]) / conversionToSqMeter[to];
const fmt = (n) => (Math.abs(n) >= 0.0001 || n === 0 ? Number(n.toFixed(4)).toLocaleString('en-IN', { maximumFractionDigits: 4 }) : n.toExponential(4));

const selectStyles = {
    control: (base, s) => ({
        ...base,
        minHeight: 48,
        borderRadius: 10,
        borderColor: s.isFocused ? '#367a4c' : '#d5ddd5',
        boxShadow: s.isFocused ? '0 0 0 3px rgba(54,122,76,0.25)' : 'none',
        '&:hover': { borderColor: '#367a4c' },
    }),
    option: (base, s) => ({ ...base, backgroundColor: s.isSelected ? '#173f2a' : s.isFocused ? '#eef4ef' : '#fff', color: s.isSelected ? '#fff' : '#1c2a21' }),
    menu: (base) => ({ ...base, zIndex: 20 }),
    placeholder: (base) => ({ ...base, color: '#5f6b61' }),
};

export default function AreaConverter() {
    const [fromUnit, setFromUnit] = useState(null);
    const [toUnit, setToUnit] = useState(null);
    const [value, setValue] = useState('');
    const [result, setResult] = useState(null); // { text, value, label } | { error }
    const [copied, setCopied] = useState('');

    const valueError = value !== '' && (Number.isNaN(parseFloat(value)) || parseFloat(value) < 0) ? 'Enter a number of zero or more' : '';

    const handleConvert = (e) => {
        if (e) e.preventDefault();
        if (!fromUnit || !toUnit || value === '') {
            setResult({ error: 'Please fill in all fields' });
            return;
        }
        if (valueError) {
            setResult({ error: valueError });
            return;
        }
        const r = convert(value, fromUnit.value, toUnit.value);
        setResult({ text: `${value} ${fromUnit.label} = ${r.toFixed(4)} ${toUnit.label}`, value: r, label: toUnit.label });
    };

    const swap = () => {
        setFromUnit(toUnit);
        setToUnit(fromUnit);
        setResult(null);
    };

    const all = useMemo(() => {
        if (!fromUnit || value === '' || valueError) return [];
        return unitOptions.filter((u) => u.value !== fromUnit.value).map((u) => ({ ...u, result: convert(value, fromUnit.value, u.value) }));
    }, [fromUnit, value, valueError]);

    const copy = async (u) => {
        try {
            await navigator.clipboard.writeText(String(Number(u.result.toFixed(4))));
            setCopied(u.value);
            setTimeout(() => setCopied(''), 1500);
        } catch {
            setCopied('');
        }
    };

    return (
        <div className="page-tools ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Area Converter' }]}
                eyebrow="Free tool"
                title="Area Converter"
                subtitle="Convert between 32 land measurement units used across India, from acres and hectares to guntha, bigha and cents."
            />

            <form className="ga-card tl-converter" onSubmit={handleConvert} noValidate>
                <div className="tl-conv-grid">
                    <div className="tl-pane">
                        <label className="form-label" htmlFor="conv-value">Value</label>
                        <input
                            id="conv-value"
                            type="number"
                            min="0"
                            step="any"
                            inputMode="decimal"
                            className={`form-control form-control-lg ${valueError ? 'is-invalid' : ''}`}
                            value={value}
                            onChange={(e) => {
                                setValue(e.target.value);
                                setResult(null);
                            }}
                            placeholder="Enter value"
                            aria-invalid={valueError ? true : undefined}
                            aria-describedby={valueError ? 'conv-value-error' : undefined}
                        />
                        {valueError && <div className="invalid-feedback" id="conv-value-error">{valueError}</div>}
                        <label className="form-label mt-3" htmlFor="conv-from">From</label>
                        <Select inputId="conv-from" options={unitOptions} value={fromUnit} onChange={(u) => { setFromUnit(u); setResult(null); }} placeholder="Select unit" styles={selectStyles} />
                    </div>

                    <button type="button" className="tl-swap" onClick={swap} aria-label="Swap units" title="Swap units" disabled={!fromUnit && !toUnit}>
                        <i className="fa-solid fa-right-left" aria-hidden="true" />
                    </button>

                    <div className="tl-pane">
                        <label className="form-label" htmlFor="conv-to">To</label>
                        <Select inputId="conv-to" options={unitOptions} value={toUnit} onChange={(u) => { setToUnit(u); setResult(null); }} placeholder="Select unit" styles={selectStyles} />
                        <div className="tl-result" aria-live="polite">
                            {result && result.error && <p className="tl-result__error">{result.error}</p>}
                            {result && !result.error && (
                                <>
                                    <span className="tl-result__value">{fmt(result.value)}</span>
                                    <span className="tl-result__unit">{result.label}</span>
                                    <span className="tl-result__text">{result.text}</span>
                                </>
                            )}
                            {!result && <span className="tl-result__hint">Your result appears here.</span>}
                        </div>
                    </div>
                </div>
                <div className="tl-actions">
                    <button type="submit" className="btn btn-primary btn-lg">
                        Convert
                    </button>
                </div>
            </form>

            {all.length > 0 && (
                <section className="tl-all" aria-labelledby="all-units">
                    <h2 id="all-units">
                        {value} {fromUnit.label} in every unit
                    </h2>
                    <div className="ga-card tl-all__card">
                        <table className="tl-table">
                            <caption className="ga-visually-hidden">Conversions of {value} {fromUnit.label}</caption>
                            <thead>
                                <tr>
                                    <th scope="col">Unit</th>
                                    <th scope="col" className="text-end">Value</th>
                                    <th scope="col"><span className="ga-visually-hidden">Copy</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {all.map((u) => (
                                    <tr key={u.value}>
                                        <th scope="row">{u.label}</th>
                                        <td className="text-end tl-num">{fmt(u.result)}</td>
                                        <td className="text-end">
                                            <button type="button" className="tl-copy" onClick={() => copy(u)} aria-label={`Copy ${u.label} value`}>
                                                <i className={`fa-${copied === u.value ? 'solid fa-check' : 'regular fa-copy'}`} aria-hidden="true" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </div>
    );
}
