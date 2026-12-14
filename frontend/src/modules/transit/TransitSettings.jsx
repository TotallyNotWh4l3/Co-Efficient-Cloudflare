// ===================================================
// ファイル名: TransitSettings.jsx
// 概要: 時刻表の登録・削除ページ (設定 > 交通)。manager 以上。
//       JSONファイル (version 2) を選び、PUT /api/transit/stops で登録する。
//       書式の誤りはサーバーが場所つきで返すので、そのまま表示する。
// ===================================================

import { useCallback, useEffect, useState } from "react";
import { TrainFront, Trash2 } from "lucide-react";

import "./transit-settings.css";

import { deleteStop, getStops, uploadStops } from "./transitService";
import { useLanguage } from "../settings/useLanguage";
import { useSync } from "../../shared/sse/RealtimeContext";

import Settings from "../settings/components/SettingsComponents";
import Button from "../../common/ui/Button";
import Notice from "../../common/ui/Notice";
import Tooltip from "../../common/ui/Tooltip";

// The Worker rejects bigger bodies (see src/index.js).
const MAX_FILE_BYTES = 100 * 1024;

export default function TransitSettings() {
    const copy = useLanguage()?.settings?.transit ?? {};
    const up = copy.upload ?? {};
    const list = copy.stops ?? {};

    const [stops, setStops] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [listError, setListError] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    const [picked, setPicked] = useState(null); // { name, data, ids }
    const [pickError, setPickError] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState(null);
    const [problems, setProblems] = useState([]);
    const [done, setDone] = useState("");

    const reload = useCallback(() => setReloadKey((k) => k + 1), []);
    useSync("transit", reload);

    useEffect(() => {
        let cancelled = false;

        getStops()
            .then((data) => {
                if (cancelled) return;
                setStops(data);
                setListError(null);
            })
            .catch(() => !cancelled && setListError(list.loadError))
            .finally(() => !cancelled && setIsLoading(false));

        return () => {
            cancelled = true;
        };
    }, [reloadKey, list.loadError]);

    const handleFile = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = ""; // choosing the same file again should work

        setPicked(null);
        setPickError(null);
        setUploadError(null);
        setProblems([]);
        setDone("");
        if (!file) return;

        if (file.size > MAX_FILE_BYTES) {
            setPickError(up.tooLarge);
            return;
        }

        let data;
        try {
            data = JSON.parse(await file.text());
        } catch {
            setPickError(up.notJson);
            return;
        }

        if (!Array.isArray(data?.stops) || data.stops.length === 0) {
            setPickError(up.notTimetable);
            return;
        }

        setPicked({ name: file.name, data, ids: data.stops.map((s) => String(s?.id ?? "?")) });
    };

    const handleUpload = async () => {
        if (!picked) return;

        setUploading(true);
        setUploadError(null);
        setProblems([]);
        setDone("");

        try {
            const { saved } = await uploadStops(picked.data);
            setDone((up.success ?? "").replace("{ids}", saved.join(", ")));
            setPicked(null);
            reload();
        } catch (err) {
            const body = err.response?.data;
            setUploadError(body?.message || up.genericError);
            setProblems(Array.isArray(body?.errors) ? body.errors : []);
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async (stop) => {
        if (!window.confirm((list.confirm ?? "").replace("{name}", stop.name))) return;

        try {
            await deleteStop(stop.id);
            reload();
        } catch (err) {
            alert(err.response?.status === 404 ? list.notInNetwork : list.genericError);
        }
    };

    return (
        <div className="transit-settings">
            <Settings.Title Icon={TrainFront}>{copy.title}</Settings.Title>
            <Settings.Description>{copy.description}</Settings.Description>

            <Settings.Divider mod="thick" />

            <Settings.Section>
                <Settings.SectionTitle>{up.title}</Settings.SectionTitle>

                <div className="transit-settings__upload-row">
                    <label className="transit-settings__file">
                        <input
                            className="transit-settings__file-input"
                            type="file"
                            accept="application/json,.json"
                            onChange={handleFile}
                        />
                        <span className="transit-settings__file-button">{up.choose}</span>
                        <span className="transit-settings__file-name">
                            {picked ? picked.name : up.noFile}
                        </span>
                    </label>
                    <Button type="button" disabled={!picked || uploading} onClick={handleUpload}>
                        {uploading ? up.submitting : up.submit}
                    </Button>
                </div>

                {picked && (
                    <Settings.Description>
                        {(up.summary ?? "")
                            .replace("{count}", picked.ids.length)
                            .replace("{ids}", picked.ids.join(", "))}
                    </Settings.Description>
                )}

                {pickError && <Notice tone="error">{pickError}</Notice>}
                {uploadError && <Notice tone="error">{uploadError}</Notice>}

                {problems.length > 0 && (
                    <div className="transit-settings__problems">
                        <p className="transit-settings__problems-title">{up.problemsTitle}</p>
                        <ul>
                            {problems.map((p, i) => (
                                <li key={i}>
                                    <code>{p.where || "-"}</code> {p.message}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {done && <Notice tone="success">{done}</Notice>}


            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{list.title}</Settings.SectionTitle>

                {isLoading ? (
                    <Settings.Description>{list.loading}</Settings.Description>
                ) : listError ? (
                    <Settings.Description>{listError}</Settings.Description>
                ) : stops.length === 0 ? (
                    <Settings.Description>{list.empty}</Settings.Description>
                ) : (
                    stops.map((stop) => (
                        <Settings.Row key={stop.id}>
                            <Settings.RowContent>
                                <Settings.RowLabel>{stop.name}</Settings.RowLabel>
                                <Settings.RowDescription>
                                    {stop.id} · {stop.type} ·{" "}
                                    {(list.directions ?? "").replace(
                                        "{count}",
                                        stop.directions?.length ?? 0,
                                    )}
                                </Settings.RowDescription>
                            </Settings.RowContent>

                            <Tooltip label={list.delete}>
                                <button
                                    className="transit-settings__delete-btn"
                                    onClick={() => handleDelete(stop)}
                                    aria-label={list.delete}
                                >
                                    <Trash2 size={16} />
                                </button>
                            </Tooltip>
                        </Settings.Row>
                    ))
                )}
            </Settings.Section>
        </div>
    );
}
