// ===================================================
// ファイル名: DefaultsSettings.jsx
// 概要: 設定 > 既定値 (管理者のみ)。まだ自分で選んでいない人 (新規ユーザー、ゲスト、表示端末) が
//       最初に使うテーマとデスクトップのレイアウトを、ネットワークごとに設定する。
// ===================================================

import { useCallback, useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";

import "./defaults-settings.css";

import { getDefaults, saveDefaults } from "./defaultsService";
import { useLanguage } from "../settings/useLanguage";
import { useThemes } from "../themes/useThemes";
import { themeOptions } from "../themes/themeGroups";

import Settings from "../settings/components/SettingsComponents";
import Button from "../../common/ui/Button";
import Select from "../../common/ui/Select";

export default function DefaultsSettings() {
    const T = useLanguage();
    const copy = T?.settings?.defaults ?? {};
    const { themes } = useThemes();

    const [defaults, setDefaults] = useState(null);
    const [themeId, setThemeId] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);

    const load = useCallback(async () => {
        try {
            const data = await getDefaults();
            setDefaults(data);
            setThemeId(data.themeId ?? "");
        } catch (err) {
            setMessage({ error: err.response?.data?.message || copy.genericError });
        }
    }, [copy.genericError]);

    useEffect(() => {
        load();
    }, [load]);

    const save = async (changes) => {
        setBusy(true);
        setMessage(null);
        try {
            const data = await saveDefaults(changes);
            setDefaults(data);
            setThemeId(data.themeId ?? "");
            setMessage({ ok: copy.saved });
        } catch (err) {
            setMessage({ error: err.response?.data?.message || copy.genericError });
        } finally {
            setBusy(false);
        }
    };

    // Only network-wide themes can be a default; a private theme belongs to one person.
    const shared = (themes ?? []).filter((theme) => theme.scope === "network");
    const options = [
        { id: "", label: copy.theme?.builtIn },
        ...themeOptions(shared, T?.settings?.interface?.appearance?.groups),
    ];

    const layout = defaults?.layout;
    const layoutText = layout
        ? (copy.layout?.current ?? "")
              .replace("{name}", layout.name ?? "")
              .replace("{columns}", layout.columns)
              .replace("{rows}", layout.rows)
              .replace("{modules}", layout.modules)
        : copy.layout?.none;

    return (
        <div className="defaults-settings">
            <Settings.Title Icon={SlidersHorizontal}>{copy.title}</Settings.Title>
            <Settings.Description>{copy.description}</Settings.Description>

            {defaults?.inherited && (
                <p className="defaults-settings__notice">{copy.inherited}</p>
            )}
            <Settings.Divider mod="thick" />

            <Settings.Section>
                <Settings.SectionTitle>{copy.theme?.title}</Settings.SectionTitle>
                <Settings.Description>{copy.theme?.description}</Settings.Description>

                <Select
                    value={themeId}
                    options={options}
                    disabled={!defaults || busy}
                    onValueChange={(event) => setThemeId(event)}
                />
                <Settings.Row>
                    <Button
                        variant="secondary"
                        disabled={!defaults || busy || themeId === (defaults.themeId ?? "")}
                        onClick={() => save({ themeId: themeId || null })}
                    >
                        {copy.theme?.save}
                    </Button>
                </Settings.Row>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{copy.layout?.title}</Settings.SectionTitle>
                <Settings.Description>{copy.layout?.description}</Settings.Description>
                <p className="defaults-settings__current">{layoutText}</p>

                <Settings.Row>
                    <Button
                        variant="secondary"
                        disabled={!defaults || busy}
                        onClick={() => save({ layout: "mine" })}
                    >
                        {copy.layout?.useMine}
                    </Button>
                    <Button
                        variant="secondary"
                        disabled={!defaults || busy || !layout}
                        onClick={() => save({ layout: null })}
                    >
                        {copy.layout?.reset}
                    </Button>
                </Settings.Row>
            </Settings.Section>

            {message?.ok && <p className="defaults-settings__ok">{message.ok}</p>}
            {message?.error && <p className="defaults-settings__error">{message.error}</p>}
        </div>
    );
}
