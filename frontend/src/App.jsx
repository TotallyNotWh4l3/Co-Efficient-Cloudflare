// ===================================================
// ファイル名: App.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: アプリケーションコンポーネント
// ===================================================

import { useEffect, useState } from "react";
import ModuleQueries from "./shared/query/ModuleQueries";
import { accessIdentity } from "./shared/query/policy.mjs";
import Dashboard from "./modules/dashboard/Dashboard";
import DialogManager from "./common/Dialog/DialogManager";
import Login from "./modules/auth/Login";
import Toaster from "./common/ui/Toaster";

// Hooks
import { useSettingsState } from "./modules/settings/useSettings";
import { useDashboardState } from "./modules/dashboard/useDashboard";
import { useDialogState } from "./shared/dialog/useDialog";
import { useTheme } from "./modules/themes/useTheme";
import { useAuthState, useAuth } from "./modules/auth/useAuth";
import { useLanguage } from "./modules/settings/useLanguage";

// Context
import { SettingsProvider } from "./modules/settings/SettingsContext";
import { DashboardProvider } from "./modules/dashboard/DashboardContext";
import { DialogProvider } from "./shared/dialog/DialogContext";
import { AuthProvider } from "./modules/auth/AuthContext";
import { RealtimeProvider } from "./shared/sse/RealtimeContext";

// CSS
import "./shared/styles/global.css";
import "./shared/styles/variable.css";

function ThemeApplier() {
    useTheme();
    return null;
}

function AppContent() {
    const { user, loading } = useAuth();
    const lang = useLanguage();

    if (loading) {
        return <div>{lang.common.loading}</div>;
    }

    return (
        <>
            <ThemeApplier />

            {user ? <Dashboard /> : <Login />}

            <DialogManager />
            <Toaster />
        </>
    );
}

// Runs *inside* RealtimeProvider, so useDashboardState's internal
// useRealtime() call resolves correctly.
function DashboardStateProvider({ user, children }) {
    const dashboardState = useDashboardState(user);

    return <DashboardProvider value={dashboardState}>{children}</DashboardProvider>;
}

// Everything that holds per-network data (settings, dashboard layout, polling state, dialogs)
// lives in here. App keys it by access generation, so switching network remounts it and
// every hook loads again for the new network.
function Session({ authState }) {
    const settingsState = useSettingsState(authState.user);
    const dialogState = useDialogState();


    return (
        <SettingsProvider value={settingsState}>
            <DialogProvider value={dialogState}>
                <RealtimeProvider>
                    <ModuleQueries user={authState.user}>
                        <DashboardStateProvider user={authState.user}>
                            <AppContent />
                        </DashboardStateProvider>
                    </ModuleQueries>
                </RealtimeProvider>
            </DialogProvider>
        </SettingsProvider>
    );
}

export default function App() {
    const authState = useAuthState();
    const identity = accessIdentity(authState.user);
    // Keep the credential out of React keys and query metadata.
    const [session, setSession] = useState({ identity, token: authState.token, generation: 0 });
    if (session.identity !== identity || session.token !== authState.token) {
        setSession({ identity, token: authState.token, generation: session.generation + 1 });
    }
    useEffect(() => {
        function checkSession(event) {
            if (event.storageArea === localStorage &&
                [null, "co-efficient-token", "co-efficient-network"].includes(event.key)) {
                window.location.reload();
            }
        }
        window.addEventListener("storage", checkSession);
        return () => window.removeEventListener("storage", checkSession);
    }, []);

    return (
        <AuthProvider value={authState}>
            <Session key={session.generation} authState={authState} />
        </AuthProvider>
    );
}
