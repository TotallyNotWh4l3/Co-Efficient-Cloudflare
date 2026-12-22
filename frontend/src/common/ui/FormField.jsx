import { useId } from "react";
import { FieldContext } from "./useField";
import "./form-field.css";

/** Label, required mark, hint and error around one control (TextInput, TextArea). The control picks up its id from here. */
export default function FormField({ id, label, hint, error, action, reserveAction = false, required = false, className = "", children }) {
    const generated = useId();
    const base = id ?? generated;
    const hintId = hint && !error ? `${base}-hint` : null;
    const errorId = error ? `${base}-error` : null;
    const value = {
        id: base,
        labelId: `${base}-label`,
        required,
        invalid: Boolean(error),
        describedBy: errorId ?? hintId ?? undefined,
    };

    return (
        <FieldContext.Provider value={value}>
            <div className={`ui-field ${className}`}>
                <div className="ui-field__heading" data-reserved={reserveAction || undefined}>
                    <label className="ui-field__label" id={value.labelId} htmlFor={base}>
                        {label}
                        {required && (
                            <span className="ui-field__required" aria-hidden="true">
                                *
                            </span>
                        )}
                    </label>
                    {(action || reserveAction) && <div className="ui-field__action">{action}</div>}
                </div>
                {children}
                {hintId && (
                    <p id={hintId} className="ui-field__hint">
                        {hint}
                    </p>
                )}
                {errorId && (
                    <p id={errorId} className="ui-field__error" role="alert">
                        {error}
                    </p>
                )}
            </div>
        </FieldContext.Provider>
    );
}
