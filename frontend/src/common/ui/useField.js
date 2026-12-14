import { createContext, useContext } from "react";

export const FieldContext = createContext(null);

/** Props a control takes from the FormField around it (id, required, invalid, description). Null outside a FormField. */
export function useField() {
    return useContext(FieldContext);
}

export function fieldProps(field, props) {
    if (!field) return props;
    return {
        id: field.id,
        required: field.required || undefined,
        "aria-invalid": field.invalid || undefined,
        "aria-describedby": field.describedBy,
        ...props,
    };
}
