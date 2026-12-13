// ===================================================
// ファイル名: Settings.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: 設定コンポーネント
// ===================================================

import { useState } from "react";

import "./settings.css";

import { useLanguage } from "./useLanguage";
import { SETTINGS_PAGES } from "../../shared/constants/interface/options";
import { useAuth } from "../auth/useAuth";
import { atLeast } from "../../shared/utils/roles";

import SettingsSidebar from "./SettingsSidebar";
import SettingsContent from "./SettingsContent";
import { X } from "lucide-react";

export default function Settings({ onClose, closing }) {
    const { user } = useAuth();
    const firstPage =
        SETTINGS_PAGES.find((page) => !page.minRole || atLeast(user?.role, page.minRole)) ?? SETTINGS_PAGES[0];
    const [currentPage, setCurrentPage] = useState(firstPage.id);
    const lang = useLanguage();

    return (
        <div className={`settings ${closing ? "settings--closing" : ""}`}>
            <button
                className="settings__close-button"
                type="button"
                aria-label={lang.settings.close}
                onClick={onClose}
            >
                <X />
            </button>

            <SettingsSidebar
                currentPage={currentPage}
                onPageChange={setCurrentPage}
                role={user?.role}
            />

            {/* key: replay the entry animation and reset scroll on page change */}
            <SettingsContent key={currentPage} currentPage={currentPage} />
        </div>
    );
}
