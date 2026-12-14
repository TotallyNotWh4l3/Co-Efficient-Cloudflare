// ===================================================
// ファイル名: AdminLists.jsx
// 概要: 管理ダッシュボードの一覧 (読み取り専用)。ユーザー、有効なゲストセッション、ペアリング済みの画面。
//       カードを選ぶと開き、概要の更新に合わせて静かに読み込み直す。変更は設定ページで行う。
// ===================================================

import { useEffect, useState } from "react";

import { getGuestSessionList, getScreenList, getUserList } from "./adminService";
import Notice from "../../common/ui/Notice";

const LOADERS = {
    users: getUserList,
    guests: getGuestSessionList,
    displays: getScreenList,
};

/**
 * Props: kind ("users" | "guests" | "displays"), t (admin strings), roleNames, networkNames,
 * showNetwork (more than one network), locale, formatAgo, fill, parseTime, refreshKey (changes when
 * the overview reloads), onClose.
 */
export default function AdminLists({
    kind,
    t,
    roleNames,
    networkNames,
    showNetwork,
    locale,
    formatAgo,
    fill,
    parseTime,
    refreshKey,
    onClose,
}) {
    const copy = t.lists;
    const [rows, setRows] = useState(null);
    const [error, setError] = useState(false);

    // A different list starts from "loading"; the same list keeps its rows while it reloads.
    useEffect(() => {
        setRows(null);
        setError(false);
    }, [kind]);

    useEffect(() => {
        let cancelled = false;

        LOADERS[kind]()
            .then((data) => {
                if (cancelled) return;
                setRows(data);
                setError(false);
            })
            .catch(() => !cancelled && setError(true));

        return () => {
            cancelled = true;
        };
    }, [kind, refreshKey]);

    const networkLabel = (id) => networkNames[id] ?? `#${id}`;
    const ago = (iso) => {
        const date = parseTime(iso);
        return date ? formatAgo(date, locale) : "";
    };

    const describe = (row) => {
        if (kind === "users") {
            const parts = row.isAdmin
                ? [copy.users.administrator]
                : row.memberships.length === 0
                  ? [copy.users.noNetwork]
                  : row.memberships.map((m) =>
                        showNetwork ? `${m.network ?? networkLabel(m.networkId)}: ${roleNames[m.role] ?? m.role}` : (roleNames[m.role] ?? m.role),
                    );
            return {
                title: row.username === row.displayName ? row.username : `${row.displayName} (${row.username})`,
                meta: [...parts, fill(copy.users.joined, { date: new Date(row.createdAt).toLocaleDateString(locale) })],
            };
        }

        if (kind === "guests") {
            return {
                title: row.name,
                meta: [
                    row.expiresAt ? fill(copy.guestSessions.expires, { time: ago(row.expiresAt) }) : copy.guestSessions.always,
                    showNetwork ? networkLabel(row.networkId) : null,
                    row.createdBy ? fill(copy.guestSessions.createdBy, { name: row.createdBy }) : null,
                    row.subNetworks > 0 ? fill(copy.guestSessions.subNetworks, { count: row.subNetworks }) : null,
                    row.hasLayout ? copy.guestSessions.layout : null,
                ],
            };
        }

        return {
            title: row.name,
            meta: [
                row.lastSeenAt ? fill(copy.displays.lastSeen, { time: ago(row.lastSeenAt) }) : copy.displays.neverSeen,
                showNetwork ? networkLabel(row.networkId) : null,
                row.approvedBy ? fill(copy.displays.approvedBy, { name: row.approvedBy }) : null,
            ],
        };
    };

    const heading = { users: copy.users.title, guests: copy.guestSessions.title, displays: copy.displays.title }[kind];
    const empty = { users: copy.users.empty, guests: copy.guestSessions.empty, displays: copy.displays.empty }[kind];

    return (
        <div className="admin-page__list">
            <div className="admin-page__list-header">
                <h4 className="admin-page__list-title">{heading}</h4>
                <button type="button" className="admin-page__button" onClick={onClose}>
                    {copy.close}
                </button>
            </div>

            {error && rows === null ? (
                <Notice tone="error">{copy.loadError}</Notice>
            ) : rows === null ? (
                <p className="admin-page__note">{copy.loading}</p>
            ) : rows.length === 0 ? (
                <p className="admin-page__note">{empty}</p>
            ) : (
                <ul className="admin-page__log">
                    {rows.map((row) => {
                        const { title, meta } = describe(row);

                        return (
                            <li key={row.id} className="admin-page__log-row">
                                <div className="admin-page__log-main">
                                    <span className="admin-page__log-text">{title}</span>
                                    <span className="admin-page__log-meta">{meta.filter(Boolean).join(" · ")}</span>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}

            <p className="admin-page__note">{copy.manage}</p>
        </div>
    );
}
