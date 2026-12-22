import Select from "./Select";

/** Uses the same string IDs, grouped options and dialog-aware popup as Select. */
export default function MultiSelect({ value = [], ...props }) {
    return <Select {...props} multiple value={value} />;
}
