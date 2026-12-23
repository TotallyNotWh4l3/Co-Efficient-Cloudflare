import { useSettings } from "../../modules/settings/useSettings";

export default function QueryStatus({ stale, offline, updatedAt, denied, retry }) {
    const { settings } = useSettings();
    const ja = settings?.preferences?.language === "ja";
    if (!stale && !offline && !denied) return null;
    const time = updatedAt && !denied ? new Date(updatedAt).toLocaleString(ja ? "ja-JP" : "en",
        { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
    const message = denied ? (ja ? "アクセスできません" : "Access denied")
        : offline ? (ja ? "オフライン" : "Offline") : (ja ? "更新できませんでした" : "Refresh failed");
    return <small role="status" style={{ flex: "none", color: "var(--color-text-secondary)", zIndex: 1 }}>
        {message}{time && ` · ${ja ? "最終更新" : "Last updated"} ${time}`}
        {retry && <button type="button" onClick={retry}>{ja ? "再試行" : "Retry"}</button>}
    </small>;
}
