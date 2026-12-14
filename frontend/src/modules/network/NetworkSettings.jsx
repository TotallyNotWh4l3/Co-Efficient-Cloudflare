import ListFilter, { useListFilter } from "../../common/ui/ListFilter";
// ===================================================
// ファイル名: NetworkSettings.jsx
// 概要: ネットワーク設定ページ (設定 > ネットワーク)。Moderator 以上。
//       管理者はトップレベルのネットワーク、モデレーターは担当ネットワークの
//       サブネットワークを作成できる。名前の変更と削除もここで行う。
// ===================================================

import { useCallback, useEffect, useMemo, useState } from "react";
import { Network, Pencil, Trash2, Plus } from "lucide-react";

import "./network-settings.css";

import { setupNetwork, getNetworkMembers, deleteNetwork, getNetworks, renameNetwork } from "./networkService";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";
import { atLeast } from "../../shared/utils/roles";

import Settings from "../settings/components/SettingsComponents";
import Button from "../../common/ui/Button";
import TextInput from "../../common/ui/TextInput";
import Select from "../../common/ui/Select";
import SegmentedControl from "../../common/ui/SegmentedControl";
import Checkbox from "../../common/ui/Checkbox";
import userService from "../users/userService";
import Notice from "../../common/ui/Notice";
import Tooltip from "../../common/ui/Tooltip";

const DEFAULT_NETWORK_ID = 1; // the server refuses to delete it

const fill = (template = "", values) =>
    Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, value), template);

export default function NetworkSettings() {
    const { user } = useAuth();
    const language = useLanguage();
    const copy = language?.settings?.networks ?? {};
    const form = copy.create ?? {};
    const list = copy.list ?? {};
    const isAdmin = user?.role === "admin";

    const [networks, setNetworks] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [listError, setListError] = useState(null);

    const [mode, setMode] = useState(isAdmin ? "network" : "sub");
    const [entries, setEntries] = useState([{ name: "", memberships: {} }]);
    const [candidates, setCandidates] = useState([]);
    const [attach, setAttach] = useState(false);
    const [collapsed, setCollapsed] = useState([]);
    const [candidateError, setCandidateError] = useState(false);
    const updateEntry = (i, patch) => setEntries(old => old.map((entry, j) => i === j ? { ...entry, ...patch } : entry));
    const [parentId, setParentId] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState(null);
    const [notice, setNotice] = useState(null);

    const [editingId, setEditingId] = useState(null);
    const [editName, setEditName] = useState("");
    const [rowError, setRowError] = useState(null);

    const load = useCallback(async () => {
        try {
            setNetworks(await getNetworks());
            setListError(null);
        } catch {
            setListError(list.loadError);
        } finally {
            setIsLoading(false);
        }
    }, [list.loadError]);

    useEffect(() => {
        load();
    }, [load]);

    // Networks the caller manages (Administrator: all; Moderator: where they hold the role).
    const managed = useMemo(
        () => networks.filter((n) => isAdmin || atLeast(n.role, "moderator")),
        [networks, isAdmin],
    );
    const byId = useMemo(() => new Map(networks.map((n) => [n.id, n])), [networks]);

    // Top-level networks first, each followed by its sub-networks.
    const networkFilter = useListFilter(managed, { filter: n => n.parentId === null ? "network" : "sub", options: [{ id: "network", label: form.networkMode }, { id: "sub", label: form.subMode }] });
    const candidateFilter = useListFilter(candidates, { options: Object.entries(language.settings.users.roles).map(([id, label]) => ({ id, label })) });
    const filtering = Boolean(networkFilter.query.trim()) || networkFilter.kind !== "all";
    const tops = managed.filter(n => n.parentId === null || !managed.some(p => p.id === n.parentId)).sort(networkFilter.compare);
    const ordered = tops.flatMap(top => {
        const children = managed.filter(n => n.parentId === top.id && networkFilter.matches(n)).sort(networkFilter.compare);
        return networkFilter.matches(top) || children.length ? [top, ...children] : [];
    });

    // A sub-network can only hang under a top-level network the caller moderates.
    const parentOptions = useMemo(() => {
        const options = managed
            .filter((n) => n.parentId === null)
            .map((n) => ({ id: String(n.id), label: n.name }));
        return options;
    }, [managed]);

    const chosenParent = parentOptions.some((o) => o.id === parentId) ? parentId : (parentOptions[0]?.id ?? "");

    useEffect(() => {
        let active = true;
        setCandidates([]);
        setCandidateError(false);
        setEntries(old => old.map(entry => ({ ...entry, memberships: {} })));
        if (attach) {
            const request = isAdmin ? userService.getAll() : chosenParent ? getNetworkMembers(chosenParent) : Promise.resolve([]);
            request.then(rows => { if (active) setCandidates(rows.filter(u => u.id !== user.id && u.role !== "admin" && !u.isAdmin)); })
                .catch(() => { if (active) setCandidateError(true); });
        }
        return () => { active = false; };
    }, [attach, chosenParent, isAdmin, mode, user.id]);

    const handleCreate = async (e) => {
        e.preventDefault();
        setFormError(null);
        setNotice(null);
        const trimmed = entries[0].name.trim();
        if (entries.some(entry => !entry.name.trim())) {
            setFormError(form.nameRequired);
            return;
        }
        setSubmitting(true);
        try {
            await setupNetwork({ parentId: mode === "network" ? null : Number(chosenParent), entries: entries.map(entry => ({ name: entry.name, memberships: attach ? Object.entries(entry.memberships).map(([id, role]) => ({ id: Number(id), role })) : [] })) });
            setEntries([{ name: "", memberships: {} }]);
            setNotice(fill(form.created, { name: trimmed }));
            await load();
        } catch (err) {
            setFormError(err.response?.data?.message || form.genericError);
        } finally {
            setSubmitting(false);
        }
    };

    const handleRename = async (network) => {
        setRowError(null);
        const trimmed = editName.trim();
        if (!trimmed || trimmed === network.name) {
            setEditingId(null);
            return;
        }
        try {
            await renameNetwork(network.id, trimmed);
            setEditingId(null);
            await load();
        } catch (err) {
            setRowError(err.response?.data?.message || list.renameError);
        }
    };

    const canDelete = (network) =>
        network.id !== DEFAULT_NETWORK_ID &&
        (isAdmin || (network.parentId !== null && atLeast(byId.get(network.parentId)?.role, "moderator")));

    const handleDelete = async (network) => {
        if (!window.confirm(fill(list.deleteConfirm, { name: network.name }))) return;
        setRowError(null);
        try {
            await deleteNetwork(network.id, network.name);
            await load();
        } catch (err) {
            setRowError(err.response?.data?.message || list.deleteError);
        }
    };

    return (
        <div className="network-settings">
            <Settings.Title Icon={Network}>{copy.title}</Settings.Title>
            <Settings.Description>{copy.description}</Settings.Description>

            <Settings.Divider mod="thick" />

            <Settings.Section>
                <Settings.SectionTitle>{form.title}</Settings.SectionTitle>

                <form onSubmit={handleCreate} className="network-settings__form">
                    <SegmentedControl equalWidth label={form.title} disabled={submitting} value={mode} options={isAdmin ? [{ id: "network", label: form.networkMode }, { id: "sub", label: form.subMode }] : [{ id: "sub", label: form.subMode }]} onValueChange={value => { setMode(value); setEntries([{ name: "", memberships: {} }]); }} />
                    {mode === "sub" && <label>{form.parentLabel}<Select options={parentOptions} value={chosenParent} onValueChange={setParentId} disabled={submitting} /></label>}
                    {entries.map((entry, i) => <div className={`network-settings__setup-entry${i ? " network-settings__setup-entry--child" : ""}`} key={i}>
                        <div className="network-settings__setup-name">
                            <label>{i || mode === "sub" ? form.subMode : form.networkMode}<TextInput value={entry.name} maxLength={100} disabled={submitting} onChange={e => updateEntry(i, { name: e.target.value })} placeholder={form.namePlaceholder} /></label>
                            {i > 0 && <Button variant="secondary" type="button" disabled={submitting} onClick={() => setEntries(old => old.filter((_, j) => j !== i))}>{form.removeSub}</Button>}
                        </div>
                    </div>)}
                    {mode === "network" && <button className="network-settings__add-sub" type="button" disabled={submitting || entries.length >= 11} onClick={() => setEntries(old => [...old, { name: "", memberships: {} }])}><Plus size={16} />{form.addSub}</button>}
                    <Checkbox label={form.attach} checked={attach} onCheckedChange={setAttach} disabled={submitting} />
                    {candidateError && <Notice tone="error">{form.genericError}</Notice>}
                    {attach && <>
                        <ListFilter state={candidateFilter} />
                        {entries.map((entry, i) => <div className="network-settings__membership" key={i}>
                            <strong>{entry.name || (i ? `${form.subMode} ${i}` : mode === "sub" ? form.subMode : form.networkMode)}</strong>
                            {candidateFilter.rows.length ? candidateFilter.rows.map(u => <div className="network-settings__member" key={u.id}>
                                <span>{u.displayName || u.username}</span>
                                <Select options={[{ id: "none", label: form.notMember }, ...["user", "manager", "moderator", "guest"].map(role => ({ id: role, label: role }))]} value={entry.memberships[u.id] || "none"} disabled={submitting} onValueChange={role => setEntries(old => old.map((item, j) => {
                                    if (i !== j) return item;
                                    const memberships = { ...item.memberships };
                                    if (role === "none") delete memberships[u.id];
                                    else memberships[u.id] = role;
                                    return { ...item, memberships };
                                }))} />
                            </div>) : <Settings.Description>N/A</Settings.Description>}
                        </div>)}
                        <Settings.Description>{form.inheritance}</Settings.Description>
                    </>}

                    {formError && <Notice tone="error">{formError}</Notice>}
                    {notice && <Notice tone="success">{notice}</Notice>}

                    <div className="network-settings__footer"><Settings.Description>{mode === "network" ? `1 ${form.networkMode} · ${entries.length - 1} ${form.subMode}` : `1 ${form.subMode}`}</Settings.Description><Button type="submit" disabled={submitting || (mode === "sub" && !chosenParent) || (attach && candidateError)}>
                        {submitting ? form.submitting : mode === "sub" ? form.submitSub : form.submit}
                    </Button></div>
                </form>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{list.title}</Settings.SectionTitle>
                <ListFilter state={networkFilter} />
                {rowError && <Notice tone="error">{rowError}</Notice>}

                {isLoading ? (
                    <Settings.Description>{list.loading}</Settings.Description>
                ) : listError ? (
                    <Settings.Description>{listError}</Settings.Description>
                ) : (
                    ordered.filter(n => filtering || !collapsed.includes(n.parentId)).map((n) => (
                        <Settings.Row key={n.id} className={n.parentId !== null ? "network-settings__child" : ""}>
                            {managed.some(child => child.parentId === n.id) && <Button type="button" aria-expanded={!collapsed.includes(n.id)} aria-label={n.name} onClick={() => setCollapsed(old => old.includes(n.id) ? old.filter(id => id !== n.id) : [...old, n.id])}>{collapsed.includes(n.id) ? "▸" : "▾"}</Button>}
                            <Settings.RowContent>
                                {editingId === n.id ? (
                                    <TextInput
                                        value={editName}
                                        maxLength={100}
                                        autoFocus
                                        onChange={(e) => setEditName(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") handleRename(n);
                                            if (e.key === "Escape") setEditingId(null);
                                        }}
                                    />
                                ) : (
                                    <Settings.RowLabel>{n.name}</Settings.RowLabel>
                                )}
                                <Settings.RowDescription>
                                    {n.parentId !== null
                                        ? fill(list.subOf, { parent: byId.get(n.parentId)?.name ?? "" })
                                        : n.id === DEFAULT_NETWORK_ID
                                          ? list.defaultNote
                                          : ""}
                                </Settings.RowDescription>
                            </Settings.RowContent>

                            {editingId === n.id ? (
                                <>
                                    <Button type="button" onClick={() => handleRename(n)}>
                                        {list.save}
                                    </Button>
                                    <Button type="button" onClick={() => setEditingId(null)}>
                                        {list.cancel}
                                    </Button>
                                </>
                            ) : (
                                <Tooltip label={list.rename}>
                                    <button
                                        type="button"
                                        className="network-settings__icon-btn"
                                        aria-label={list.rename}
                                        onClick={() => {
                                            setRowError(null);
                                            setEditingId(n.id);
                                            setEditName(n.name);
                                        }}
                                    >
                                        <Pencil size={16} />
                                    </button>
                                </Tooltip>
                            )}

                            <Tooltip label={list.delete}>
                                <button
                                    type="button"
                                    className="network-settings__icon-btn network-settings__icon-btn--danger"
                                    aria-label={list.delete}
                                    disabled={!canDelete(n)}
                                    onClick={() => handleDelete(n)}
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
