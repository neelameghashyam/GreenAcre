import { useState } from 'react';

const describedByFor = (fieldId, error, help) =>
    [error && `${fieldId}-error`, help && !error && `${fieldId}-help`].filter(Boolean).join(' ') || undefined;

function Messages({ fieldId, error, help }) {
    return (
        <>
            {help && !error && (
                <div id={`${fieldId}-help`} className="form-text">
                    {help}
                </div>
            )}
            {error && (
                <div id={`${fieldId}-error`} className="invalid-feedback d-block">
                    {error}
                </div>
            )}
        </>
    );
}

// Label + control + help/error text, wired for screen readers.
// Every other prop (name, id, value, onChange, required…) goes to the control,
// so existing `name`/`id` selectors keep working.
export default function Field({ label, id, error, help, as = 'input', options, className = '', children, inputClassName = '', ...rest }) {
    const fieldId = id || rest.name;
    const common = {
        id: fieldId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedByFor(fieldId, error, help),
        ...rest,
    };
    const invalid = error ? 'is-invalid' : '';
    let control;
    if (as === 'select') {
        control = (
            <select className={`form-select ${invalid} ${inputClassName}`} {...common}>
                {options
                    ? options.map((o) => (
                          <option key={o.value} value={o.value}>
                              {o.label}
                          </option>
                      ))
                    : children}
            </select>
        );
    } else if (as === 'textarea') {
        control = <textarea className={`form-control ${invalid} ${inputClassName}`} {...common} />;
    } else {
        control = <input className={`form-control ${invalid} ${inputClassName}`} {...common} />;
    }
    return (
        <div className={`ga-field ${className}`}>
            {label && (
                <label htmlFor={fieldId} className="form-label">
                    {label}
                </label>
            )}
            {control}
            <Messages fieldId={fieldId} error={error} help={help} />
        </div>
    );
}

// Password input with a show/hide toggle.
export function PasswordField({ label, id, error, help, className = '', ...rest }) {
    const [visible, setVisible] = useState(false);
    const fieldId = id || rest.name;
    return (
        <div className={`ga-field ${className}`}>
            {label && (
                <label htmlFor={fieldId} className="form-label">
                    {label}
                </label>
            )}
            <div className="ga-password">
                <input
                    id={fieldId}
                    type={visible ? 'text' : 'password'}
                    className={`form-control ${error ? 'is-invalid' : ''}`}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedByFor(fieldId, error, help)}
                    {...rest}
                />
                <button
                    type="button"
                    className="ga-password__toggle"
                    onClick={() => setVisible((v) => !v)}
                    aria-label={visible ? 'Hide password' : 'Show password'}
                    aria-pressed={visible}
                >
                    <i className={`fa-regular ${visible ? 'fa-eye-slash' : 'fa-eye'}`} aria-hidden="true" />
                </button>
            </div>
            <Messages fieldId={fieldId} error={error} help={help} />
        </div>
    );
}
