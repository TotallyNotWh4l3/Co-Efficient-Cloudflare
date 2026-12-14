// ===================================================
// ファイル名: DisplaySettings.jsx
// 概要: ディスプレイ設定ページ (設定 > ディスプレイ)。Moderator 以上。
//       画面に表示されたコードを入力して承認し (ペアリング)、承認済みの画面の
//       名前・レイアウトの変更と取り消しを行う。画面は読み取り専用で、内部の項目も見える。
// ===================================================

import { useCallback, useEffect, useState } from "react";
import { LayoutDashboard, Pencil, RotateCcw, Trash2, Tv } from "lucide-react";

import "./display-settings.css";

import { approvePairing, getScreens, revokeScreen, updateScreen } from "./displayService";
import { getNetworks } from "../network/networkService";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";

import Settings from "../settings/components/SettingsComponents";
import Button from "../../common/ui/Button";
import TextInput from "../../common/ui/TextInput";
import Notice from "../../common/ui/Notice";
import Tooltip from "../../common/ui/Tooltip";

const cleanCode = (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");

// ABCD1234 -> ABCD-1234 while typing.
const formatCode = (value) => {
    const code = cleanCode(value).slice(0, 8);
    return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
};

export default function DisplaySettings() {
    const { user } = useAuth();
    const copy = useLanguage()?.settings?.display ?? {};
    const form = copy.pair ?? {};
    const list = copy.screens ?? {};

    const [screens, setScreens] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [listError, setListError] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [subNetworkOptions, setSubNetworkOptions] = useState([]);

    const [code, setCode] = useState("");
    const [name, setName] = useState("");
    const [chosenSubs, setChosenSubs] = useState([]);
    const [useMyLayout, setUseMyLayout] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState(null);
    const [pairedName, setPairedName] = useState(null);

    const reload = useCallback(() => setReloadKey((k) => k + 1), []);

    useEffect(() => {
        let cancelled = false;

        getScreens()
            .then((data) => {
                if (cancelled) return;
                setScreens(data.filter((s) => !s.revokedAt));
                setListError(null);
            })
            .catch(() => !cancelled && setListError(list.loadError))
            .finally(() => !cancelled && setIsLoading(false));

        return () => {
            cancelled = true;
        };
    }, [reloadKey, list.loadError]);

    // Only direct sub-networks of the active network can be added to a screen.
    useEffect(() => {
        let cancelled = false;

        getNetworks()
            .then((all) => {
                if (!cancelled) setSubNetworkOptions(all.filter((n) => n.parentId === user?.networkId));
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [user?.networkId]);

    const toggleSub = (id) =>
        setChosenSubs((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const handlePair = async (event) => {
        event.preventDefault();
        setFormError(null);
        setPairedName(null);

        if (cleanCode(code).length !== 8) {
            setFormError(form.codeRequired);
            return;
        }
        if (!name.trim()) {
            setFormError(form.nameRequired);
            return;
        }

        setSubmitting(true);
        try {
            const payload = { code: cleanCode(code), name: name.trim() };
            if (chosenSubs.length > 0) payload.subNetworks = chosenSubs;
            if (useMyLayout) payload.layout = "mine";

            const result = await approvePairing(payload);

            setPairedName(result.name);
            setCode("");
            setName("");
            setChosenSubs([]);
            reload();
        } catch (err) {
            setFormError(err.response?.data?.message || form.genericError);
        } finally {
            setSubmitting(false);
        }
    };

    const change = async (id, payload) => {
        try {
            await updateScreen(id, payload);
            reload();
        } catch (err) {
            alert(err.response?.data?.message || list.genericError);
        }
    };

    const handleRename = (screen) => {
        const next = window.prompt(list.renamePrompt, screen.name);

        if (next === null || !next.trim() || next.trim() === screen.name) return;
        change(screen.id, { name: next.trim() });
    };

    const handleRevoke = async (screen) => {
        if (!window.confirm((list.confirm ?? "").replace("{name}", screen.name))) return;

        try {
            await revokeScreen(screen.id);
            reload();
        } catch {
            alert(list.genericError);
        }
    };

    const describe = (s) =>
        [
            s.approvedBy ? (list.approvedBy ?? "").replace("{user}", s.approvedBy) : null,
            s.lastSeenAt
                ? (list.lastSeen ?? "").replace("{date}", new Date(s.lastSeenAt).toLocaleString())
                : list.neverSeen,
            s.hasLayout ? list.layoutOwn : list.layoutDefault,
        ]
            .filter(Boolean)
            .join(" · ");

    return (
        <div className="display-settings">
            <Settings.Title Icon={Tv}>{copy.title}</Settings.Title>
            <Settings.Description>{copy.description}</Settings.Description>

            <Settings.Divider mod="thick" />

            <Settings.Section>
                <Settings.SectionTitle>{form.title}</Settings.SectionTitle>
                <Settings.Description>{form.howTo}</Settings.Description>

                <form onSubmit={handlePair} className="display-settings__form">
                    <Settings.Row>
                        <Settings.RowContent>
                            <Settings.RowLabel>{form.code}</Settings.RowLabel>
                        </Settings.RowContent>
                        <TextInput
                            value={code}
                            maxLength={9}
                            autoComplete="off"
                            onChange={(e) => setCode(formatCode(e.target.value))}
                            placeholder={form.codePlaceholder}
                        />
                    </Settings.Row>

                    <Settings.Row>
                        <Settings.RowContent>
                            <Settings.RowLabel>{form.name}</Settings.RowLabel>
                        </Settings.RowContent>
                        <TextInput
                            value={name}
                            maxLength={100}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={form.namePlaceholder}
                        />
                    </Settings.Row>

                    {subNetworkOptions.length > 0 && (
                        <fieldset className="display-settings__subs">
                            <legend className="display-settings__legend">{form.subNetworks}</legend>
                            {subNetworkOptions.map((n) => (
                                <label key={n.id} className="display-settings__check">
                                    <input
                                        type="checkbox"
                                        checked={chosenSubs.includes(n.id)}
                                        onChange={() => toggleSub(n.id)}
                                    />
                                    {n.name}
                                </label>
                            ))}
                        </fieldset>
                    )}

                    <label className="display-settings__check">
                        <input
                            type="checkbox"
                            checked={useMyLayout}
                            onChange={(e) => setUseMyLayout(e.target.checked)}
                        />
                        {form.useLayout}
                    </label>

                    {formError && <Notice tone="error">{formError}</Notice>}
                    {pairedName && (
                        <p className="display-settings__note">
                            {(form.success ?? "").replace("{name}", pairedName)}
                        </p>
                    )}

                    <Button type="submit" disabled={submitting}>
                        {submitting ? form.submitting : form.submit}
                    </Button>
                </form>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{list.title}</Settings.SectionTitle>

                {isLoading ? (
                    <Settings.Description>{list.loading}</Settings.Description>
                ) : listError ? (
                    <Settings.Description>{listError}</Settings.Description>
                ) : screens.length === 0 ? (
                    <Settings.Description>{list.empty}</Settings.Description>
                ) : (
                    screens.map((s) => (
                        <Settings.Row key={s.id}>
                            <Settings.RowContent>
                                <Settings.RowLabel>{s.name}</Settings.RowLabel>
                                <Settings.RowDescription>{describe(s)}</Settings.RowDescription>
                            </Settings.RowContent>

                            <div className="display-settings__actions">
                                <Tooltip label={list.rename}>
                                    <button
                                        className="display-settings__icon-btn"
                                        onClick={() => handleRename(s)}
                                        aria-label={list.rename}
                                    >
                                        <Pencil size={16} />
                                    </button>
                                </Tooltip>
                                <Tooltip label={list.useMyLayout}>
                                    <button
                                        className="display-settings__icon-btn"
                                        onClick={() => change(s.id, { layout: "mine" })}
                                        aria-label={list.useMyLayout}
                                    >
                                        <LayoutDashboard size={16} />
                                    </button>
                                </Tooltip>
                                {s.hasLayout && (
                                    <Tooltip label={list.useDefaultLayout}>
                                        <button
                                            className="display-settings__icon-btn"
                                            onClick={() => change(s.id, { layout: null })}
                                            aria-label={list.useDefaultLayout}
                                        >
                                            <RotateCcw size={16} />
                                        </button>
                                    </Tooltip>
                                )}
                                <Tooltip label={list.revoke}>
                                    <button
                                        className="display-settings__icon-btn display-settings__icon-btn--danger"
                                        onClick={() => handleRevoke(s)}
                                        aria-label={list.revoke}
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </Tooltip>
                            </div>
                        </Settings.Row>
                    ))
                )}
            </Settings.Section>
        </div>
    );
}
