import { useId } from "react";
import { FieldContext } from "./useField";
import "./form-field.css";

/** Label, required mark, hint and error around one control (TextInput, TextArea). The control picks up its id from here. */
export default function FormField({ label, hint, error, required = false, className = "", children }) {
    const base = useId();
    const hintId = hint && !error ? `${base}-hint` : null;
    const errorId = error ? `${base}-error` : null;
    const value = {
        id: base,
        required,
        invalid: Boolean(error),
        describedBy: errorId ?? hintId ?? undefined,
    };

    return (
        <FieldContext.Provider value={value}>
            <div className={`ui-field ${className}`}>
                <label className="ui-field__label" htmlFor={base}>
                    {label}
                    {required && (
                        <span className="ui-field__required" aria-hidden="true">
                            *
                        </span>
                    )}
                </label>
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
