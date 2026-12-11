// Progress indicator for multi-step forms.
// steps: [{ label }]; current: active index; reached: highest index the user has unlocked.
// Steps up to `reached` are clickable (onStepClick), later ones are not.
export default function Stepper({ steps, current, reached = current, onStepClick, className = '' }) {
    const pct = steps.length > 1 ? (current / (steps.length - 1)) * 100 : 100;
    return (
        <nav className={`ga-stepper ${className}`} aria-label="Form progress">
            <p className="ga-stepper__compact">
                <span>
                    Step {current + 1} of {steps.length}
                </span>
                <strong>{steps[current]?.label}</strong>
            </p>
            <div className="ga-stepper__bar" aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
            </div>
            <ol className="ga-stepper__list">
                {steps.map((s, i) => {
                    const state = i === current ? 'current' : i < current || i <= reached ? 'done' : 'todo';
                    const clickable = onStepClick && i !== current && i <= reached;
                    const content = (
                        <>
                            <span className="ga-stepper__num" aria-hidden="true">
                                {i < current ? <i className="fa-solid fa-check" /> : i + 1}
                            </span>
                            <span className="ga-stepper__label">{s.label}</span>
                        </>
                    );
                    return (
                        <li key={s.label} className={`ga-stepper__item is-${state}`} aria-current={i === current ? 'step' : undefined}>
                            {clickable ? (
                                <button type="button" className="ga-stepper__btn" onClick={() => onStepClick(i)}>
                                    {content}
                                    <span className="ga-visually-hidden">(go back to this step)</span>
                                </button>
                            ) : (
                                <span className="ga-stepper__btn">{content}</span>
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
