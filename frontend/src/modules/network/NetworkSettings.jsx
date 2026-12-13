// ===================================================
// ファイル名: NetworkSettings.jsx
// 概要: ネットワーク管理ページ (設定 > ネットワーク)。Moderator 以上。
//       作成・名前変更・削除・メンバー管理。権限の最終判定はサーバー側。
// ===================================================

import { useCallback, useEffect, useState } from "react";
import { Network, Trash2 } from "lucide-react";

import "./network-settings.css";

import * as service from "./networkService";
import userService from "../users/userService";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";
import { atLeast, rankOf } from "../../shared/utils/roles";

import Settings from "../settings/components/SettingsComponents";

const MEMBER_ROLES = ["guest", "user", "manager", "moderator"];

export default function NetworkSettings() {
    const { user } = useAuth();
    const lang = useLanguage();
    const copy = lang.settings?.networks ?? {};
    const roleLabels = lang.settings?.users?.roles ?? {};
    const isAdmin = user?.role?.toLowerCase() === "admin";

    const [networks, setNetworks] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [members, setMembers] = useState([]);
    const [selectedId, setSelectedId] = useState(user?.networkId);
    const [newName, setNewName] = useState("");
    const [parentId, setParentId] = useState("");
    const [rename, setRename] = useState("");
    const [addId, setAddId] = useState("");
    const [addRole, setAddRole] = useState("user");
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const manageable = networks.filter((n) => atLeast(n.role, "moderator"));
    const selected = manageable.find((n) => n.id === selectedId);
    const topLevel = manageable.filter((n) => !n.parentId);

    const fail = useCallback((err) => setError(err.response?.data?.message || copy.genericError), [copy.genericError]);

    const loadNetworks = useCallback(() => service.getNetworks().then(setNetworks).catch(fail), [fail]);

    const loadMembers = useCallback(
        () => service.getMembers(selectedId).then(setMembers).catch(fail),
        [selectedId, fail],
    );

    useEffect(() => {
        loadNetworks();
        // Administrators get every account; Moderators the members of the active network.
        userService.getAll().then(setAccounts).catch(fail);
    }, [loadNetworks, fail]);

    useEffect(() => {
        loadMembers();
    }, [loadMembers]);

    // Runs one write, then reloads both lists. Returns true on success.
    const run = async (action) => {
        setError(null);
        setBusy(true);
        try {
            await action();
            await Promise.all([loadNetworks(), loadMembers()]);
            return true;
        } catch (err) {
            fail(err);
            return false;
        } finally {
            setBusy(false);
        }
    };

    const select = (id) => {
        setSelectedId(id);
        setMembers([]);
        setRename("");
        setAddId("");
        setError(null);
    };

    // Moderators can only create sub-networks, so a parent is always chosen for them.
    const effectiveParent = parentId || (isAdmin ? "" : String(topLevel[0]?.id ?? ""));

    const handleCreate = async (event) => {
        event.preventDefault();
        if (!newName.trim()) return;
        const parent = effectiveParent ? Number(effectiveParent) : null;
        if (await run(() => service.createNetwork(newName.trim(), parent))) setNewName("");
    };

    const handleRename = async (event) => {
        event.preventDefault();
        if (!rename.trim()) return;
        if (await run(() => service.renameNetwork(selected.id, rename.trim()))) setRename("");
    };

    const handleDelete = async () => {
        if (!window.confirm((copy.deleteConfirm ?? "").replace("{name}", selected.name))) return;
        setError(null);
        try {
            await service.deleteNetwork(selected.id, selected.name);
            select(user.networkId);
            loadNetworks();
        } catch (err) {
            fail(err);
        }
    };

    const canDelete =
        selected &&
        selected.id !== 1 &&
        selected.id !== user?.networkId &&
        (isAdmin || topLevel.some((n) => n.id === selected.parentId));

    // Roles above your own can't be granted.
    const roleOptions = MEMBER_ROLES.filter((r) => rankOf(r) <= rankOf(selected?.role)).map((id) => ({
        id,
        label: roleLabels[id] ?? id,
    }));

    const candidates = accounts.filter(
        (a) => a.role?.toLowerCase() !== "admin" && !members.some((m) => m.id === a.id),
    );

    return (
        <div className="network-settings">
            <Settings.Title Icon={Network}>{copy.title}</Settings.Title>
            <Settings.Description>{copy.description}</Settings.Description>
            <Settings.Divider mod="thick" />

            {error && (
                <p className="network-settings__error" role="alert">
                    {error}
                </p>
            )}

            <Settings.Section>
                <Settings.SectionTitle>{copy.createTitle}</Settings.SectionTitle>
                <form className="network-settings__form" onSubmit={handleCreate}>
                    <Settings.TextInput
                        value={newName}
                        maxLength={100}
                        placeholder={copy.name}
                        aria-label={copy.name}
                        onChange={(e) => setNewName(e.target.value)}
                    />
                    <Settings.Select
                        aria-label={copy.parent}
                        value={effectiveParent}
                        onChange={(e) => setParentId(e.target.value)}
                        options={[
                            ...(isAdmin ? [{ id: "", label: copy.topLevel }] : []),
                            ...topLevel.map((n) => ({ id: String(n.id), label: `${copy.subOf} ${n.name}` })),
                        ]}
                    />
                    <Settings.Button type="submit" disabled={busy || !newName.trim()}>
                        {copy.create}
                    </Settings.Button>
                </form>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{copy.manageTitle}</Settings.SectionTitle>
                <Settings.Select
                    aria-label={copy.manageTitle}
                    value={String(selectedId)}
                    onChange={(e) => select(Number(e.target.value))}
                    options={manageable.map((n) => ({
                        id: String(n.id),
                        label: n.parentId ? `└ ${n.name}` : n.name,
                    }))}
                />

                {selected && (
                    <>
                        <form className="network-settings__form" onSubmit={handleRename}>
                            <Settings.TextInput
                                value={rename}
                                maxLength={100}
                                placeholder={selected.name}
                                aria-label={copy.rename}
                                onChange={(e) => setRename(e.target.value)}
                            />
                            <Settings.Button type="submit" disabled={busy || !rename.trim()}>
                                {copy.rename}
                            </Settings.Button>
                            {canDelete && (
                                <Settings.Button type="button" variant="secondary" onClick={handleDelete}>
                                    {copy.delete}
                                </Settings.Button>
                            )}
                        </form>

                        <Settings.SectionTitle>{copy.members}</Settings.SectionTitle>
                        <div className="network-settings__form">
                            <Settings.Select
                                aria-label={copy.chooseUser}
                                value={addId}
                                onChange={(e) => setAddId(e.target.value)}
                                options={[
                                    { id: "", label: copy.chooseUser },
                                    ...candidates.map((a) => ({ id: String(a.id), label: a.username })),
                                ]}
                            />
                            <Settings.Select
                                aria-label={copy.role}
                                value={addRole}
                                onChange={(e) => setAddRole(e.target.value)}
                                options={roleOptions}
                            />
                            <Settings.Button
                                type="button"
                                disabled={busy || !addId}
                                onClick={async () => {
                                    if (await run(() => service.saveMember(selected.id, addId, addRole))) setAddId("");
                                }}
                            >
                                {copy.add}
                            </Settings.Button>
                        </div>

                        {members.length === 0 && <Settings.Description>{copy.noMembers}</Settings.Description>}
                        {members.map((m) => (
                            <Settings.Row key={m.id}>
                                <Settings.RowContent>
                                    <Settings.RowLabel>{m.displayName}</Settings.RowLabel>
                                    <Settings.RowDescription>{m.username}</Settings.RowDescription>
                                </Settings.RowContent>
                                <div className="network-settings__member">
                                    <Settings.Select
                                        aria-label={`${copy.role}: ${m.username}`}
                                        value={m.role}
                                        disabled={busy}
                                        onChange={(e) =>
                                            run(() => service.saveMember(selected.id, m.id, e.target.value))
                                        }
                                        options={roleOptions}
                                    />
                                    <button
                                        type="button"
                                        className="network-settings__remove"
                                        disabled={busy}
                                        title={copy.remove}
                                        aria-label={`${copy.remove}: ${m.username}`}
                                        onClick={() => {
                                            if (window.confirm((copy.removeConfirm ?? "").replace("{name}", m.username)))
                                                run(() => service.removeMember(selected.id, m.id));
                                        }}
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </Settings.Row>
                        ))}
                    </>
                )}
            </Settings.Section>
        </div>
    );
}
