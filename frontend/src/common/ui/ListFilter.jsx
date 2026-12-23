import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import IconButton from "./IconButton";
import TextInput from "./TextInput";
import Select from "./Select";
import { useLanguage } from "../../modules/settings/useLanguage";
import "./list-filter.css";

export function useListFilter(items, { name = item => item.username || item.name || "", filter = item => item.role, options = [] } = {}) {
    const [query, setQuery] = useState("");
    const [kind, setKind] = useState("all");
    const [sort, setSort] = useState("asc");
    const term = query.trim().toLocaleLowerCase();
    const matches = item => (!term || `${name(item)} ${item.displayName || ""}`.toLocaleLowerCase().includes(term)) && (kind === "all" || filter(item) === kind);
    const compare = (a, b) => name(a).localeCompare(name(b), undefined, { numeric: true, sensitivity: "base" }) * (sort === "asc" ? 1 : -1);
    const rows = items.filter(matches).sort(compare);
    return { rows, matches, compare, query, setQuery, kind, setKind, sort, setSort, options, total: items.length };
}

export default function ListFilter({ state }) {
    const copy = useLanguage().listFilter;
    const ascending = state.sort === "asc";
    return <div className="list-filter" data-has-filter={state.options.length > 0 || undefined}>
        <TextInput aria-label={copy.search} placeholder={copy.search} value={state.query} onChange={e => state.setQuery(e.target.value)} />
        {state.options.length > 0 && <Select label={copy.filter} options={[{ id: "all", label: copy.all }, ...state.options]} value={state.kind} onValueChange={state.setKind} />}
        <IconButton className="list-filter__sort" variant="outline" icon={ascending ? ArrowDown : ArrowUp}
            label={`${copy.sort}: ${ascending ? copy.asc : copy.desc}`}
            onClick={() => state.setSort(ascending ? "desc" : "asc")} />
        <span className="list-filter__count" aria-live="polite">{state.rows.length} / {state.total}</span>
    </div>;
}
