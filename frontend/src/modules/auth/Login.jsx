
// ===================================================
// ファイル名: Login.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: ログインコンポーネント
// ===================================================

import { useState, useEffect } from "react";
import { useAuth } from "./useAuth";
import { useLanguage } from "../settings/useLanguage";
import { getDevUsers } from "./authService";
import DevQuickLogin from "./DevQuickLogin";
import DisplayPairing from "../display/DisplayPairing";
import { DISPLAY_DEVICE_KEY } from "../display/displayService";
import "./login.css";

export default function Login() {
    const { login, linkError } = useAuth();
    const t = useLanguage().auth.login;

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");

    // A screen opens straight on the pairing code: after it was paired once (and then revoked),
    // or when its start page is <origin>/#display.
    const [pairing, setPairing] = useState(
        () => window.location.hash === "#display" || localStorage.getItem(DISPLAY_DEVICE_KEY) === "1",
    );

    const linkMessage = linkError === "invalid" ? t.guestInvalid : linkError;

    // null = quick-login disabled on the backend (DEV_QUICK_LOGIN not true),
    // in which case nothing dev-related is rendered at all.
    const [devUsers, setDevUsers] = useState(null);

    useEffect(() => {
        getDevUsers().then(setDevUsers);
    }, []);

    async function handleSubmit(event) {
        event.preventDefault();

        setError("");

        try {
            await login(username, password);
        } catch (error) {
            setError(error.response?.data?.message || error.message);
        }
    }

    function leavePairing() {
        localStorage.removeItem(DISPLAY_DEVICE_KEY);

        if (window.location.hash === "#display") {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
        }

        setPairing(false);
    }

    if (pairing) return <DisplayPairing onBack={leavePairing} />;

    return (
        <main className="login">
            <div className="login__card">
                <form className="login__form" onSubmit={handleSubmit}>
                    <h1 className="login__title">Co:Efficient</h1>

                    <input
                        className="login__input"
                        type="text"
                        placeholder={t.username}
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                    />

                    <input
                        className="login__input"
                        type="password"
                        placeholder={t.password}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />

                    {(error || linkMessage) && <div className="login__error">{error || linkMessage}</div>}

                    <button className="login__button" type="submit">
                        {t.submit}
                    </button>

                    <button type="button" className="login__link" onClick={() => setPairing(true)}>
                        {t.useAsDisplay}
                    </button>
                </form>

                {devUsers && <DevQuickLogin users={devUsers} onError={setError} />}
            </div>
        </main>
    );
}
