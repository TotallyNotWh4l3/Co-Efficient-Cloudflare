// ===================================================
// ファイル名: AdminPage.jsx
// 概要: 管理ダッシュボード (サイドバー「管理」)。Moderator 以上。固定レイアウトで、編集はできない。
//       ・状態: データベース、ユーザー数、ネットワーク数、ゲストセッション、画面、天気キャッシュ
//       ・アクティビティ: 変更とセキュリティ関連のログ (約90日。パスワード等は記録されない)
//       利用量 (リクエスト数など) はCloudflareのダッシュボードで確認する。
// ===================================================

import { useCallback, useEffect, useState } from "react";
import {
    Activity,
    CloudSun,
    Database,
    ExternalLink,
    Network,
    QrCode,
    RefreshCw,
    ShieldCheck,
    Tv,
    Users,
} from "lucide-react";

import "./admin-page.css";

import { getAudit, getOverview } from "./adminService";
import AdminLists from "./AdminLists";
import { getNetworks } from "../network/networkService";
import { useAuth } from "../auth/useAuth";
import { useSettings } from "../settings/useSettings";
import { useLanguage } from "../settings/useLanguage";
import Notice from "../../common/ui/Notice";

const OVERVIEW_REFRESH_MS = 60_000;
const PAGE_SIZE = 50;
const WEATHER_STALE_MS = 60 * 60_000;
const CLOUDFLARE_URL = "https://dash.cloudflare.com/";

const parseTime = (iso) => (iso ? new Date(iso) : null);

function formatAgo(date, locale) {
    const seconds = Math.round((date.getTime() - Date.now()) / 1000);
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });

    if (Math.abs(seconds) < 45) return rtf.format(0, "second");
    if (Math.abs(seconds) < 3600) return rtf.format(Math.round(seconds / 60), "minute");
    if (Math.abs(seconds) < 172800) return rtf.format(Math.round(seconds / 3600), "hour");
    return rtf.format(Math.round(seconds / 86400), "day");
}

const fill = (template, values) =>
    (template ?? "").replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");

export default function AdminPage() {
    const { user } = useAuth();
    const { settings } = useSettings();
    const lang = useLanguage();
    const t = lang.admin;
    const roleNames = lang.settings?.users?.roles ?? {};
    const locale = settings?.preferences?.language ?? "en";

    const [overview, setOverview] = useState(null);
    const [overviewError, setOverviewError] = useState(false);
    const [updatedAt, setUpdatedAt] = useState(null);
    const [refreshing, setRefreshing] = useState(false);

    const [entries, setEntries] = useState([]);
    const [hasMore, setHasMore] = useState(false);
    const [auditLoading, setAuditLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [auditError, setAuditError] = useState(false);

    const [networkNames, setNetworkNames] = useState({});
    const [openList, setOpenList] = useState(null); // "users" | "guests" | "displays" | null

    const loadOverview = useCallback(async () => {
        try {
            setOverview(await getOverview());
            setOverviewError(false);
            setUpdatedAt(new Date());
        } catch {
            setOverviewError(true);
        }
    }, []);

    const loadAudit = useCallback(async () => {
        try {
            const rows = await getAudit({ limit: PAGE_SIZE });

            setEntries(rows);
            setHasMore(rows.length === PAGE_SIZE);
            setAuditError(false);
        } catch {
            setAuditError(true);
        } finally {
            setAuditLoading(false);
        }
    }, []);

    useEffect(() => {
        loadOverview();
        loadAudit();
    }, [loadOverview, loadAudit]);

    // Only the numbers refresh by themselves (one light request a minute while the tab is visible).
    useEffect(() => {
        const timer = setInterval(() => {
            if (document.visibilityState !== "hidden") loadOverview();
        }, OVERVIEW_REFRESH_MS);

        return () => clearInterval(timer);
    }, [loadOverview]);

    useEffect(() => {
        let cancelled = false;

        getNetworks()
            .then((all) => {
                if (!cancelled) setNetworkNames(Object.fromEntries(all.map((n) => [n.id, n.name])));
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, []);

    const refresh = async () => {
        setRefreshing(true);
        await Promise.all([loadOverview(), loadAudit()]);
        setRefreshing(false);
    };

    const loadMore = async () => {
        const last = entries[entries.length - 1];

        if (!last) return;

        setLoadingMore(true);
        try {
            const rows = await getAudit({ limit: PAGE_SIZE, before: last.id });

            setEntries((prev) => [...prev, ...rows]);
            setHasMore(rows.length === PAGE_SIZE);
        } catch {
            setAuditError(true);
        } finally {
            setLoadingMore(false);
        }
    };

    // ---- health cards ----

    const cards = [];

    if (overview) {
        const lastFetch = parseTime(overview.weather.lastFetch);
        const weatherStale = lastFetch && Date.now() - lastFetch.getTime() > WEATHER_STALE_MS;
        const lastSeen = parseTime(overview.displaySessions.lastSeen);
        const h = t.health;

        cards.push(
            {
                id: "database",
                Icon: Database,
                label: h.database,
                value: overview.database === "ok" ? h.ok : h.problem,
                tone: overview.database === "ok" ? "ok" : "bad",
            },
            { id: "users", Icon: Users, label: h.users, value: overview.users, list: "users" },
            { id: "networks", Icon: Network, label: h.networks, value: overview.networks },
            { id: "guests", Icon: QrCode, label: h.guestSessions, value: overview.guestSessions, list: "guests" },
            {
                id: "displays",
                Icon: Tv,
                label: h.displays,
                value: overview.displaySessions.active,
                list: "displays",
                hint: lastSeen
                    ? fill(h.lastSeen, { time: formatAgo(lastSeen, locale) })
                    : h.noneSeen,
            },
            {
                id: "weather",
                Icon: CloudSun,
                label: h.weather,
                value: overview.weather.cachedLocations,
                hint: !lastFetch
                    ? h.weatherNone
                    : weatherStale
                      ? h.weatherStale
                      : fill(h.weatherUpdated, { time: formatAgo(lastFetch, locale) }),
                tone: !lastFetch || weatherStale ? "warn" : "ok",
            },
        );
    }

    // ---- activity ----

    const describe = (entry) => {
        const detail = entry.detail ?? {};
        const template = t.actions[entry.action];

        if (!template) return entry.action;

        const role = detail.role ? (roleNames[detail.role] ?? detail.role) : "";
        const target = detail.name ?? detail.username ?? detail.to ?? "";
        let text = fill(template, { target, role, from: detail.from ?? "" }).replace(/\s+/g, " ").trim();

        // Role changes that do not mention {role} in their sentence still show it.
        if (role && !template.includes("{role}")) text += ` (${role})`;

        return text;
    };

    const showNetwork = Object.keys(networkNames).length > 1;

    return (
        <div className="admin-page">
            <header className="admin-page__header">
                <div>
                    <h2 className="admin-page__title">
                        <ShieldCheck size={22} aria-hidden="true" /> {t.title}
                    </h2>
                    <p className="admin-page__scope">
                        {user?.role === "admin" ? t.scope.all : t.scope.own}
                    </p>
                </div>

                <div className="admin-page__header-actions">
                    {updatedAt && (
                        <span className="admin-page__updated">
                            {fill(t.updated, { time: updatedAt.toLocaleTimeString(locale) })}
                        </span>
                    )}
                    <button
                        type="button"
                        className="admin-page__button"
                        onClick={refresh}
                        disabled={refreshing}
                    >
                        <RefreshCw
                            size={14}
                            className={refreshing ? "admin-page__spin" : undefined}
                            aria-hidden="true"
                        />
                        {t.refresh}
                    </button>
                </div>
            </header>

            <section className="admin-page__section">
                <h3 className="admin-page__section-title">{t.health.title}</h3>

                {overviewError && <Notice tone="error">{t.loadError}</Notice>}

                <div className="admin-page__cards">
                    {cards.map(({ id, Icon, label, value, hint, tone, list }) => {
                        const body = (
                            <>
                                <div className="admin-page__card-label">
                                    <Icon size={15} aria-hidden="true" />
                                    {label}
                                </div>
                                <div className="admin-page__card-value">{value}</div>
                                {hint && <div className="admin-page__card-hint">{hint}</div>}
                            </>
                        );
                        const className = `admin-page__card${tone ? ` admin-page__card--${tone}` : ""}`;

                        // Cards with a list behind them are buttons.
                        return list ? (
                            <button
                                key={id}
                                type="button"
                                className={`${className} admin-page__card--button${openList === list ? " admin-page__card--open" : ""}`}
                                aria-expanded={openList === list}
                                onClick={() => setOpenList(openList === list ? null : list)}
                            >
                                {body}
                            </button>
                        ) : (
                            <div key={id} className={className}>
                                {body}
                            </div>
                        );
                    })}
                </div>

                {openList ? (
                    <AdminLists
                        kind={openList}
                        t={t}
                        roleNames={roleNames}
                        networkNames={networkNames}
                        showNetwork={showNetwork}
                        locale={locale}
                        formatAgo={formatAgo}
                        fill={fill}
                        parseTime={parseTime}
                        refreshKey={updatedAt?.getTime()}
                        onClose={() => setOpenList(null)}
                    />
                ) : (
                    overview && <p className="admin-page__note">{t.lists.hint}</p>
                )}

                <p className="admin-page__note">
                    {t.usage}{" "}
                    <a href={CLOUDFLARE_URL} target="_blank" rel="noopener noreferrer">
                        {t.usageLink} <ExternalLink size={12} aria-hidden="true" />
                    </a>
                </p>
            </section>

            <section className="admin-page__section">
                <h3 className="admin-page__section-title">
                    <Activity size={16} aria-hidden="true" /> {t.activity.title}
                </h3>
                <p className="admin-page__note">{t.activity.description}</p>

                {auditLoading ? (
                    <p className="admin-page__note">{t.activity.loading}</p>
                ) : auditError && entries.length === 0 ? (
                    <Notice tone="error">{t.activity.loadError}</Notice>
                ) : entries.length === 0 ? (
                    <p className="admin-page__note">{t.activity.empty}</p>
                ) : (
                    <ul className="admin-page__log">
                        {entries.map((entry) => {
                            const when = parseTime(entry.createdAt);
                            const meta = [
                                entry.actor ?? t.activity.system,
                                showNetwork && entry.networkId != null
                                    ? (networkNames[entry.networkId] ?? `#${entry.networkId}`)
                                    : null,
                            ]
                                .filter(Boolean)
                                .join(" · ");

                            return (
                                <li key={entry.id} className="admin-page__log-row">
                                    <div className="admin-page__log-main">
                                        <span className="admin-page__log-text">{describe(entry)}</span>
                                        <span className="admin-page__log-meta">{meta}</span>
                                    </div>
                                    <time
                                        className="admin-page__log-time"
                                        dateTime={entry.createdAt}
                                        title={when?.toLocaleString(locale)}
                                    >
                                        {when ? formatAgo(when, locale) : ""}
                                    </time>
                                </li>
                            );
                        })}
                    </ul>
                )}

                {auditError && entries.length > 0 && (
                    <Notice tone="error">{t.activity.loadError}</Notice>
                )}

                {hasMore && (
                    <button
                        type="button"
                        className="admin-page__button"
                        onClick={loadMore}
                        disabled={loadingMore}
                    >
                        {loadingMore ? t.activity.loading : t.activity.loadMore}
                    </button>
                )}
            </section>
        </div>
    );
}
