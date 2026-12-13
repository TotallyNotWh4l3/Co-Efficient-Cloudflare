// ===================================================
// ファイル名: DisplayPairing.jsx
// 概要: 画面側のペアリング表示。コードを表示し、Administrator / Moderator が
//       設定 > ディスプレイ で入力して承認するまで待つ。承認されたらそのトークンで
//       ログインした状態になる (useAuth.startDisplay)。コードの有効期限 (10分) が切れたら
//       自動で新しいコードを取得する。
// ===================================================

import { useEffect, useState } from "react";
import { Tv } from "lucide-react";

import "../auth/login.css";
import "./display-pairing.css";

import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";
import { getPairingStatus, requestPairing } from "./displayService";

const POLL_MS = 4000;
const RETRY_MS = 60_000;

export default function DisplayPairing({ onBack }) {
    const { startDisplay } = useAuth();
    const t = useLanguage().auth.display;

    const [pairing, setPairing] = useState(null); // { code, token }
    const [message, setMessage] = useState(null); // "failed" | "tooMany" | "revoked"
    const [attempt, setAttempt] = useState(0); // a new number asks for a new code

    // 1. Get a code (again, when the last one expired or a request failed).
    useEffect(() => {
        let cancelled = false;
        let timer;

        setPairing(null);

        requestPairing()
            .then((data) => {
                if (cancelled) return;
                setPairing({ code: data.pairingCode, token: data.token });
                setMessage((m) => (m === "failed" || m === "tooMany" ? null : m));
            })
            .catch((error) => {
                if (cancelled) return;
                setMessage(error.response?.status === 429 ? "tooMany" : "failed");
                timer = setTimeout(() => setAttempt((a) => a + 1), RETRY_MS);
            });

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [attempt]);

    // 2. Wait for the approval.
    useEffect(() => {
        if (!pairing) return undefined;

        let cancelled = false;
        let timer;

        const tick = async () => {
            try {
                const result = await getPairingStatus(pairing.token);
                if (cancelled) return;

                if (result.status === "approved") {
                    await startDisplay(pairing.token);
                    return; // signed in: this screen is replaced by the dashboard
                }
                if (result.status === "revoked") {
                    setMessage("revoked");
                    setAttempt((a) => a + 1);
                    return;
                }
                if (result.status === "expired") {
                    setAttempt((a) => a + 1);
                    return;
                }
            } catch {
                // A network hiccup: keep trying.
            }
            if (!cancelled) timer = setTimeout(tick, POLL_MS);
        };

        timer = setTimeout(tick, POLL_MS);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [pairing, startDisplay]);

    return (
        <main className="login">
            <div className="login__card display-pairing">
                <h1 className="login__title">
                    <Tv size={22} aria-hidden="true" /> {t.title}
                </h1>

                <p className="display-pairing__text">{t.instructions}</p>

                <div className="display-pairing__code" role="status" aria-live="polite">
                    {pairing ? pairing.code : t.loading}
                </div>

                {pairing && <p className="display-pairing__note">{t.waiting}</p>}
                {pairing && <p className="display-pairing__note">{t.expires}</p>}

                {message && <div className="login__error">{t.messages[message]}</div>}

                <button type="button" className="login__link" onClick={onBack}>
                    {t.back}
                </button>
            </div>
        </main>
    );
}
