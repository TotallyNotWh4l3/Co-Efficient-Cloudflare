// ===================================================
// ファイル名: SettingsContent.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: 
// ===================================================



import "./settings-content.css";

import ModulePreferences from "./pages/ModulePreferences";
import InterfaceSettings from "./pages/InterfaceSettings";
import DashboardSettings from "./pages/DashboardSettings";
import AboutSettings from "./pages/AboutSettings";
import AccountSettings from "../account/AccountSettings";
import ProfileSettings from "../profile/ProfileSettings";
import GuestAccessSettings from "../guest/GuestAccessSettings";
import DisplaySettings from "../display/DisplaySettings";
import TransitSettings from "../transit/TransitSettings";
import NetworkSettings from "../network/NetworkSettings";
import UserManagementSettings from "../users/UserManagementSettings";
import { useLanguage } from "./useLanguage";

import { SETTINGS_PAGES } from "../../shared/constants/interface/options";

const PAGE_COMPONENTS = {
    language: InterfaceSettings,
    locations: InterfaceSettings,
    dashboard: DashboardSettings,
    modules: ModulePreferences,
    account: AccountSettings,
    transit: TransitSettings,
    guest: GuestAccessSettings,
    display: DisplaySettings,
    networks: NetworkSettings,
    users: UserManagementSettings,
    profile: ProfileSettings,
    about: AboutSettings,
};

export default function SettingsContent({ moduleTarget, leave, currentPage, onEditLayout, selectedLayoutId }) {
    const lang = useLanguage();
    const parent = SETTINGS_PAGES.find((page) => page.id === currentPage)?.parent;
    const CurrentPage = PAGE_COMPONENTS[currentPage];

    return (
        <main className="settings__content">
            {CurrentPage ? (
                <>
                    {parent && parent !== "about" && <div className="settings-content__breadcrumb">{lang.settings.categories[parent]} / {lang.settings.sidebar[currentPage]}</div>}
                    {currentPage === "dashboard" ? (
                        <DashboardSettings onEditLayout={onEditLayout} selectedLayoutId={selectedLayoutId} />
                    ) : (
                        <CurrentPage section={currentPage} {...(currentPage === "modules" ? {leave,moduleTarget} : {})} />
                    )}
                </>
            ) : (
                <div className="settings-content__empty">
                    <p>{lang.settings.status.contentFailed}</p>
                </div>
            )}
        </main>
    );
}

