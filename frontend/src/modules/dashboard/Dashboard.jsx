// ===================================================
// ファイル名: Dashboard.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: ダッシュボードコンポーネント
// ===================================================

import { useState } from "react";

import DashboardEditor from "./editor/DashboardEditor";
import DashboardWorkspace from "./DashboardWorkspace";
import Sidebar from "../sidebar/Sidebar";
import PlaceholderPage from "../sidebar/PlaceholderPage";
import WeatherPage from "../weather/page/WeatherPage";
import SandboxPage from "../sandbox/SandboxPage";
import AdminPage from "../admin/AdminPage";
import { useSidebar } from "../sidebar/useSidebar";

import Settings from "../settings/Settings";
import { useAuth } from "../auth/useAuth";

import "./dashboard.css";
import { useLocation } from "../locations/useLocation";

export default function Dashboard() {
    const { user } = useAuth();
    const [moduleTarget,setModuleTarget] = useState(null);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [editingLayout, setEditingLayout] = useState(false);
    const [selectedLayoutId, setSelectedLayoutId] = useState(null);
    const [activeSection, setActiveSection] = useState("dashboard");

    const sidebar = useSidebar(user);

    const closeSettings = () => { setModuleTarget(null); setIsSettingsOpen(false); setSelectedLayoutId(null); };

    const { requestCurrentLocation } = useLocation();

    async function handleUseCurrentLocation() {
        try {
            const coords = await requestCurrentLocation();

            console.log(coords.latitude);
            console.log(coords.longitude);

            // Later:
            // reverse geocode
            // save location
            // select as default
        } catch (error) {
            console.error(error);
        }
    }

    // Selecting a section closes the (floating) sidebar so it doesn't sit
    // over the content the user just navigated to — but not when it's
    // locked into the layout, since then it isn't covering anything.
    const handleSelectSection = (sectionId) => {
        if (sectionId !== "dashboard") setEditingLayout(false);
        setActiveSection(sectionId);
        if (!sidebar.isLocked) sidebar.closeSidebar();
    };

    if (editingLayout) return <DashboardEditor resource={editingLayout} onClose={(id) => { setSelectedLayoutId(id ?? selectedLayoutId); setEditingLayout(false); setIsSettingsOpen(true); }} />;

    return (
        <div className="dashboard" style={{ "--sidebar-locked": sidebar.isLocked ? 1 : 0 }}>
            <Sidebar
                sidebar={sidebar}
                activeSection={activeSection}
                onSelectSection={handleSelectSection}
                onOpenSettings={() => setIsSettingsOpen(true)}
            />

            <div className="dashboard__content">
                {activeSection === "dashboard" ? (
                    <DashboardWorkspace onFullSettings={target => { setModuleTarget(target); setIsSettingsOpen(true); }} />
                ) : activeSection === "weather" ? (
                    <WeatherPage />
                ) : activeSection === "sandbox" ? (
                    <SandboxPage />
                ) : activeSection === "admin" ? (
                    <AdminPage />
                ) : (
                    <PlaceholderPage titleKey={activeSection} />
                )}
            </div>

            {isSettingsOpen && <Settings moduleTarget={moduleTarget} onClose={closeSettings} selectedLayoutId={selectedLayoutId} onEditLayout={(resource) => {
                setModuleTarget(null);
                setSelectedLayoutId(resource.id ?? resource.baseId ?? null);
                setIsSettingsOpen(false);
                if (!sidebar.isLocked) sidebar.closeSidebar();
                setActiveSection("dashboard");
                setEditingLayout(resource);
            }} />}
        </div>
    );
}

