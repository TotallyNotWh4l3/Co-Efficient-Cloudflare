// ===================================================
// ファイル名: NetworkSettings.jsx
// 概要: ネットワーク設定ページ (設定 > ネットワーク)。Moderator 以上。
//       管理者はトップレベルのネットワーク、モデレーターは担当ネットワークの
//       サブネットワークを作成できる。名前の変更と削除もここで行う。
// ===================================================

import { useCallback, useEffect, useMemo, useState } from "react";
import { Network, Pencil, Trash2 } from "lucide-react";

import "./network-settings.css";

import { createNetwork, deleteNetwork, getNetworks, renameNetwork } from "./networkService";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";
import { atLeast } from "../../shared/utils/roles";

import Settings from "../settings/components/SettingsComponents";
import Button from "../../common/ui/Button";
import TextInput from "../../common/ui/TextInput";
import Select from "../../common/ui/Select";
import Notice from "../../common/ui/Notice";
import Tooltip from "../../common/ui/Tooltip";

const DEFAULT_NETWORK_ID = 1; // the server refuses to delete it

const fill = (template = "", values) =>
    Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, value), template);

export default function NetworkSettings() {
    const { user } = useAuth();
    const copy = useLanguage()?.settings?.networks ?? {};
    const form = copy.create ?? {};
    const list = copy.list ?? {};
    const isAdmin = user?.role === "admin";

    const [networks, setNetworks] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [listError, setListError] = useState(null);

    const [name, setName] = useState("");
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
    const ordered = useMemo(() => {
        const tops = managed.filter((n) => n.parentId === null || !byId.has(n.parentId));
        return tops.flatMap((top) => [top, ...managed.filter((n) => n.parentId === top.id)]);
    }, [managed, byId]);

    // A sub-network can only hang under a top-level network the caller moderates.
    const parentOptions = useMemo(() => {
        const options = managed
            .filter((n) => n.parentId === null)
            .map((n) => ({ id: String(n.id), label: n.name }));
        return isAdmin ? [{ id: "", label: form.noParent }, ...options] : options;
    }, [managed, isAdmin, form.noParent]);

    const chosenParent = parentOptions.some((o) => o.id === parentId) ? parentId : (parentOptions[0]?.id ?? "");

    const handleCreate = async (e) => {
        e.preventDefault();
        setFormError(null);
        setNotice(null);
        const trimmed = name.trim();
        if (!trimmed) {
            setFormError(form.nameRequired);
            return;
        }
        setSubmitting(true);
        try {
            await createNetwork(trimmed, chosenParent === "" ? null : Number(chosenParent));
            setName("");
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
                    <Settings.Row>
                        <Settings.RowContent>
                            <Settings.RowLabel>{form.nameLabel}</Settings.RowLabel>
                        </Settings.RowContent>
                        <TextInput
                            value={name}
                            maxLength={100}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={form.namePlaceholder}
                        />
                    </Settings.Row>

                    {parentOptions.length > 0 && (
                        <Settings.Row className="settings__row--stacked">
                            <Settings.RowContent>
                                <Settings.RowLabel>{form.parentLabel}</Settings.RowLabel>
                            </Settings.RowContent>
                            <Select
                                options={parentOptions}
                                value={chosenParent}
                                onValueChange={(e) => setParentId(e)}
                            />
                        </Settings.Row>
                    )}

                    {formError && <Notice tone="error">{formError}</Notice>}
                    {notice && <Notice tone="success">{notice}</Notice>}

                    <Button type="submit" disabled={submitting || parentOptions.length === 0}>
                        {submitting ? form.submitting : form.submit}
                    </Button>
                </form>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{list.title}</Settings.SectionTitle>
                {rowError && <Notice tone="error">{rowError}</Notice>}

                {isLoading ? (
                    <Settings.Description>{list.loading}</Settings.Description>
                ) : listError ? (
                    <Settings.Description>{listError}</Settings.Description>
                ) : (
                    ordered.map((n) => (
                        <Settings.Row key={n.id}>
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
