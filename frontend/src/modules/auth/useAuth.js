// ===================================================
// ファイル名: useAuth.js
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: 認証フック
// ===================================================

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuthContext } from "./AuthContext";
import * as AuthService from "./authService";
import { NETWORK_KEY } from "../../shared/api/apiClient";
import { DISPLAY_DEVICE_KEY } from "../display/displayService";

const TOKEN_KEY = "co-efficient-token";

// The QR link of a guest session is https://<host>/#guest=<code>. The code is taken out of the
// address bar at once so it does not stay in the history; the module-level cache makes a second
// call (React StrictMode runs effects twice in development) see the same code.
let pendingGuestCode;

function takeGuestCode() {
    if (pendingGuestCode === undefined) {
        const match = /^#guest=([A-Za-z0-9_-]+)$/.exec(window.location.hash);

        pendingGuestCode = match ? match[1] : null;

        if (match) {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
        }
    }

    return pendingGuestCode;
}

const GUEST_REFRESH_MS = 6 * 60 * 60 * 1000; // tokens last 24 h

// The server answers with the network it actually used, so keep that one.
function rememberNetwork(user) {
    if (user?.networkId != null) {
        localStorage.setItem(NETWORK_KEY, String(user.networkId));
    }
}

export function useAuthState() {
    const [auth, setAuth] = useState({
        user: null,
        token: null,
        loading: true,
    });

    // Set when a guest link was opened but did not work: "invalid", or the server's message.
    const [linkError, setLinkError] = useState(null);

    useEffect(() => {
        async function restoreSession() {
            const guestCode = takeGuestCode();

            if (guestCode) {
                try {
                    const data = await AuthService.guestLogin(guestCode);

                    localStorage.setItem(TOKEN_KEY, data.token);
                    rememberNetwork(data.user);

                    setAuth({
                        user: data.user,
                        token: data.token,
                        loading: false,
                    });

                    console.log("[Auth] Guest session started.");
                    return;
                } catch (error) {
                    setLinkError(
                        error.response?.status === 429 ? error.response.data?.message : "invalid",
                    );
                    // Fall through: a session that was already stored is still restored below.
                }
            }

            const storedToken = localStorage.getItem(TOKEN_KEY);

            if (!storedToken) {
                setAuth((prev) => ({
                    ...prev,
                    loading: false,
                }));
                return;
            }

            try {
                let currentUser;

                try {
                    currentUser = await AuthService.getCurrentUser(storedToken);
                } catch (error) {
                    // The remembered network is gone or no longer allowed: try the default one once.
                    if (error.response?.status === 403 && localStorage.getItem(NETWORK_KEY)) {
                        localStorage.removeItem(NETWORK_KEY);
                        currentUser = await AuthService.getCurrentUser(storedToken);
                    } else {
                        throw error;
                    }
                }

                rememberNetwork(currentUser);

                setAuth({
                    user: currentUser,
                    token: storedToken,
                    loading: false,
                });

                console.log("[Auth] Session restored.");
            } catch {
                localStorage.removeItem(TOKEN_KEY);
                localStorage.removeItem(NETWORK_KEY);

                setAuth({
                    user: null,
                    token: null,
                    loading: false,
                });

                console.log("[Auth] Session expired.");
            }
        }

        restoreSession();
    }, []);

    // A screen that stays on 24/7 renews its guest token before the day is over.
    const isGuest = auth.user?.kind === "guest";

    useEffect(() => {
        if (!isGuest) return undefined;

        let active = true;
        const timer = setInterval(async () => {
            try {
                const previous = localStorage.getItem(TOKEN_KEY);
                const { token } = await AuthService.refreshGuest();
                if (!active || !previous || previous !== localStorage.getItem(TOKEN_KEY)) return;
                localStorage.setItem(TOKEN_KEY, token);
                setAuth((prev) => ({ ...prev, token }));
            } catch {
                // Revoked or expired: the next request answers 401 and sends the screen to the login page.
            }
        }, GUEST_REFRESH_MS);

        return () => { active = false; clearInterval(timer); };
    }, [isGuest]);

    const login = useCallback(async (username, password) => {
        const data = await AuthService.login(username, password);

        localStorage.setItem(TOKEN_KEY, data.token);
        rememberNetwork(data.user);

        setAuth({
            user: data.user,
            token: data.token,
            loading: false,
        });

        console.log("[Auth] Login successful.");
    }, []);

    // A screen that was approved on the pairing page: its "ds_..." token works like a login token.
    const startDisplay = useCallback(async (token) => {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.removeItem(NETWORK_KEY);

        try {
            const user = await AuthService.getCurrentUser();

            rememberNetwork(user);
            localStorage.setItem(DISPLAY_DEVICE_KEY, "1");

            setAuth({ user, token, loading: false });

            console.log("[Auth] Display session started.");
        } catch (error) {
            localStorage.removeItem(TOKEN_KEY);

            throw error;
        }
    }, []);

    const logout = useCallback(() => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(NETWORK_KEY);

        setAuth({
            user: null,
            token: null,
            loading: false,
        });

        console.log("[Auth] Logged out.");
    }, []);

    // Switches the active network. The server decides the role there, so the user
    // is read again; App remounts everything below when user.networkId changes.
    const switching = useRef(null);
    useEffect(() => () => switching.current?.abort(), [auth.token]);
    const switchNetwork = useCallback(async (networkId) => {
        switching.current?.abort();
        const request = new AbortController();
        switching.current = request;
        const token = localStorage.getItem(TOKEN_KEY);
        try {
            const user = await AuthService.getNetworkUser(networkId, request.signal);
            if (request.signal.aborted || !token || localStorage.getItem(TOKEN_KEY) !== token) return;
            rememberNetwork(user);
            setAuth(prev => prev.token === token ? { ...prev, user } : prev);
        } finally {
            if (switching.current === request) switching.current = null;
        }
    }, []);

    // After a password change the server returns a new token (the old ones stop working).
    const replaceToken = useCallback((token) => {
        localStorage.setItem(TOKEN_KEY, token);
        setAuth((prev) => ({ ...prev, token }));
    }, []);

    // Reads the account again (display name, icon) without touching the session.
    const refreshUser = useCallback(async () => {
        const user = await AuthService.getCurrentUser();

        setAuth((prev) => ({ ...prev, user }));
    }, []);

    return {
        ...auth,
        linkError,

        login,
        replaceToken,
        refreshUser,
        startDisplay,
        logout,
        switchNetwork,
    };
}

export function useAuth() {
    return useAuthContext();
}
