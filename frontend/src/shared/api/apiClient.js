// ===================================================
// ファイル名: apiClient.js
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: APIクライアント
// ===================================================

import axios from "axios";

// Where the active network id is kept; sent as X-Network-Id on every request.
export const NETWORK_KEY = "co-efficient-network";

const apiClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "http://localhost:3001/api",

    headers: {
        "Content-Type": "application/json",
    },

    timeout: 10000,
});

apiClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("co-efficient-token");

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        const networkId = localStorage.getItem(NETWORK_KEY);

        if (networkId && !config.headers.has("X-Network-Id")) {
            config.headers["X-Network-Id"] = networkId;
        }

        return config;
    },

    (error) => Promise.reject(error),
);

// A wrong password or an invalid guest link also answers 401; that is not an expired session.
const LOGIN_URLS = ["/auth/login", "/guest/login"];

apiClient.interceptors.response.use(
    (response) => response,

    (error) => {
        const token = localStorage.getItem("co-efficient-token");
        const rejectedAuthorization = error.config?.headers?.Authorization;

        // A public request or a response from an earlier session cannot expire the current session.
        if (
            error.response?.status === 401 &&
            !LOGIN_URLS.includes(error.config?.url) &&
            token &&
            rejectedAuthorization === `Bearer ${token}`
        ) {
            console.warn("[API] Unauthorized.");

            localStorage.removeItem("co-efficient-token");

            // Prevent redirect loop if already on login page
            if (window.location.pathname !== "/login") {
                window.location.href = "/login";
            }
        }

        return Promise.reject(error);
    },
);

export default apiClient;
