import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { SETTINGS_GROUPS } from "../../shared/constants/interface/options";
import "./settings-sidebar.css";
import { useLanguage } from "./useLanguage";

let remembered = ["general"];
const GROUPS = ["basic", "advanced", "bottom"];

export default function SettingsSidebar({ currentPage, onPageChange, pages }) {
    const lang = useLanguage();
    const [expanded, setExpanded] = useState(() => [...new Set([...remembered,
        ...SETTINGS_GROUPS.filter((g) => g.children.includes(currentPage)).map((g) => g.id)])]);
    const toggle = (id) => {
        const next = expanded.includes(id) ? expanded.filter((item) => item !== id) : [...expanded, id];
        remembered = next;
        setExpanded(next);
    };
    const leaf = (id) => (
        <button key={id} type="button"
            className={`settings-sidebar__button settings-sidebar__leaf${currentPage === id ? " settings-sidebar__button--active" : ""}`}
            aria-current={currentPage === id ? "page" : undefined}
            onClick={() => onPageChange(id)}>{lang.settings.sidebar[id]}</button>
    );
    return (
        <aside className="settings-sidebar">
            <nav className="settings-sidebar__navigation" aria-label={lang.settings.title}>
                {GROUPS.map((group) => {
                    const branches = SETTINGS_GROUPS.filter((branch) => branch.group === group &&
                        branch.children.some((id) => pages.some((page) => page.id === id)));
                    if (!branches.length) return null;
                    return (
                        <div key={group} className={`settings-sidebar__group settings-sidebar__group--${group}`}>
                            {group !== "bottom" && <h2 className="settings-sidebar__heading">{lang.settings.groups[group]}</h2>}
                            {branches.map(({ id, icon: Icon, children }) => {
                                const open = expanded.includes(id);
                                const visible = children.filter((child) => pages.some((page) => page.id === child));
                                const Chevron = open ? ChevronDown : ChevronRight;
                                if (group === "bottom") return leaf(visible[0]);
                                return (
                                    <div key={id} className="settings-sidebar__branch">
                                        <button type="button" className="settings-sidebar__button settings-sidebar__parent"
                                            aria-expanded={open} aria-controls={`settings-branch-${id}`} onClick={() => toggle(id)}>
                                            <Icon size={18} className="settings-sidebar__icon" aria-hidden="true" />
                                            <span>{lang.settings.categories[id]}</span>
                                            <Chevron size={14} className="settings-sidebar__chevron" aria-hidden="true" />
                                        </button>
                                        <div id={`settings-branch-${id}`} className="settings-sidebar__children" hidden={!open}>
                                            {visible.map(leaf)}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    );
                })}
            </nav>
        </aside>
    );
}
