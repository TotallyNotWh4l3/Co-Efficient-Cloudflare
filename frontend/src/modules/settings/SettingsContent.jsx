// ===================================================
// ファイル名: SettingsContent.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: 
// ===================================================



import "./settings-content.css";

import InterfaceSettings from "./pages/InterfaceSettings";
import ModuleSettings from "./pages/ModuleSettings";
import DashboardSettings from "./pages/DashboardSettings";
import AboutSettings from "./pages/AboutSettings";
import AccountSettings from "../account/AccountSettings";
import GuestAccessSettings from "../guest/GuestAccessSettings";
import DisplaySettings from "../display/DisplaySettings";
import TransitSettings from "../transit/TransitSettings";
<<<<<<< HEAD
import ProfileSettings from "../profile/ProfileSettings";
=======
>>>>>>> 8617622f52573930d5d24700986b6f5debb17612
import NetworkSettings from "../network/NetworkSettings";
import UserManagementSettings from "../users/UserManagementSettings";
import { useLanguage } from "./useLanguage";

import { SETTINGS_PAGES } from "../../shared/constants/interface/options";

const PAGE_COMPONENTS = {
    language: InterfaceSettings,
    locations: InterfaceSettings,
    modules: ModuleSettings,
    dashboard: DashboardSettings,
    account: AccountSettings,
    transit: TransitSettings,
    guest: GuestAccessSettings,
    display: DisplaySettings,
    networks: NetworkSettings,
    users: UserManagementSettings,
    profile: ProfileSettings,
    about: AboutSettings,
};

export default function SettingsContent({ currentPage }) {
    const lang = useLanguage();
    const parent = SETTINGS_PAGES.find((page) => page.id === currentPage)?.parent;
    const CurrentPage = PAGE_COMPONENTS[currentPage];

    return (
        <main className="settings__content">
            {CurrentPage ? (
                <>
                    {parent && parent !== "about" && <div className="settings-content__breadcrumb">{lang.settings.categories[parent]} / {lang.settings.sidebar[currentPage]}</div>}
                    <CurrentPage section={currentPage} />
                </>
            ) : (
                <div className="settings-content__empty">
                    <p>{lang.settings.status.contentFailed}</p>
                </div>
            )}
        </main>
    );
}
