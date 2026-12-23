import { useRef, useState } from "react";
import { X } from "lucide-react";
import Dialog from "../../common/ui/Dialog";
import Button from "../../common/ui/Button";
import { useLanguage } from "./useLanguage";
import { SETTINGS_PAGES } from "../../shared/constants/interface/options";
import { useAuth } from "../auth/useAuth";
import { atLeast } from "../../shared/utils/roles";
import SettingsSidebar from "./SettingsSidebar";
import SettingsContent from "./SettingsContent";
import "./settings.css";

// In-memory navigation only; permissions are checked again on every open.
let lastPage;

export default function Settings({ moduleTarget, onClose, onEditLayout, selectedLayoutId }) {
    const { user } = useAuth();
    const lang = useLanguage();
    const visiblePages = SETTINGS_PAGES.filter((page) => !page.minRole || atLeast(user?.role, page.minRole));
    const [selectedPage, setSelectedPage] = useState(() => moduleTarget ? "modules" : lastPage ?? visiblePages[0]?.id);
    const currentPage = visiblePages.some((page) => page.id === selectedPage)
        ? selectedPage : visiblePages[0]?.id;

    const leave = useRef(null);
    const canLeave = () => leave.current?.() ?? true;
    const dismiss = () => { if (canLeave()) onClose(); };
    return (
        <Dialog onClose={dismiss} zIndex={1000} className="settings-modal" title={lang.settings.title}>
            <Button variant="secondary" type="button" className="settings__close-button"
                aria-label={lang.settings.close} onClick={dismiss}>
                <X aria-hidden="true" size={20} />
            </Button>
            <div className="settings">
                <SettingsSidebar currentPage={currentPage} onPageChange={(id) => { if (id === currentPage || !canLeave()) return; lastPage = id; setSelectedPage(id); }} pages={visiblePages} />
                <SettingsContent moduleTarget={moduleTarget} leave={leave} key={currentPage} currentPage={currentPage} onEditLayout={onEditLayout} selectedLayoutId={selectedLayoutId} />
            </div>
        </Dialog>
    );
}

