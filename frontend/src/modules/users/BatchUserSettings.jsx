// ===================================================
// ファイル名: BatchUserSettings.jsx
// 概要: ユーザーの一括作成と、既存ユーザーの一括ネットワーク追加
// ===================================================

import { useEffect, useMemo, useState } from "react";

import Settings from "../settings/components/SettingsComponents";
import { useAuth } from "../auth/useAuth";
import { getNetworks, addMembersBatch } from "../network/networkService";
import { rankOf } from "../../shared/utils/roles";
import Button from "../../common/ui/Button";
import TextArea from "../../common/ui/TextArea";
import Select from "../../common/ui/Select";

// "username", "username, password" or "username, password, role" per line (commas or tabs).
function parseLines(text, defaultRole, roleIds) {
    return text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const [username, password, role] = line.split(/[,\t]/).map((part) => part.trim());
            return {
                username,
                ...(password ? { password } : {}),
                role: roleIds.includes(role) ? role : defaultRole,
            };
        });
}

const fill = (template, values) =>
    Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, value), template);

/**
 * Props: copy (settings.users strings), roleOptions ([{ id, label }] the caller may grant),
 * users (accounts shown in the list), createUsersBatch (from useUsers), onChanged (reload list).
 */
export default function BatchUserSettings({ copy, roleOptions, users, createUsersBatch, onChanged }) {
    const { user: currentUser } = useAuth();
    const batch = copy.batch ?? {};
    const attach = copy.attach ?? {};
    const roleIds = roleOptions.map((o) => o.id).filter((id) => id !== "admin"); // Administrators are not created in batches
    const defaultRole = roleIds.includes("user") ? "user" : roleIds[0];

    // Networks other than the active one where the caller is Administrator or Moderator.
    const [networks, setNetworks] = useState([]);
    useEffect(() => {
        let cancelled = false;
        getNetworks()
            .then((all) => {
                if (cancelled) return;
                setNetworks(
                    all.filter(
                        (n) => n.id !== currentUser?.networkId && rankOf(n.role) >= rankOf("moderator"),
                    ),
                );
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [currentUser?.networkId]);

    // ---- batch create ----
    const [text, setText] = useState("");
    const [role, setRole] = useState(defaultRole);
    const [extraIds, setExtraIds] = useState([]);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);
    const [results, setResults] = useState([]);
    const [copied, setCopied] = useState(false);

    const toggle = (list, setList, id) =>
        setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

    const handleCreate = async (e) => {
        e.preventDefault();
        setMessage(null);
        setCopied(false);
        const list = parseLines(text, role, roleIds);
        if (list.length === 0) {
            setMessage(batch.empty);
            return;
        }
        setBusy(true);
        const outcome = await createUsersBatch(list, extraIds);
        setResults(outcome);
        const ok = outcome.filter((r) => r.ok).length;
        setMessage(fill(batch.summary, { ok, failed: outcome.length - ok }));
        // Keep only the lines that failed, so they can be fixed and sent again.
        const failed = new Set(outcome.filter((r) => !r.ok).map((r) => r.username));
        setText(
            text
                .split(/\r?\n/)
                .filter((line) => failed.has(line.split(/[,\t]/)[0].trim()))
                .join("\n"),
        );
        setBusy(false);
    };

    const generated = useMemo(() => results.filter((r) => r.ok && r.password), [results]);
    const copyGenerated = async () => {
        const lines = generated.map((r) => `${r.username}\t${r.password}`).join("\n");
        try {
            await navigator.clipboard.writeText(lines);
            setCopied(true);
        } catch {
            /* clipboard blocked: the passwords stay visible below */
        }
    };

    // ---- attach existing users ----
    const [picked, setPicked] = useState([]);
    const [networkId, setNetworkId] = useState("");
    const [attachRole, setAttachRole] = useState(defaultRole);
    const [attachBusy, setAttachBusy] = useState(false);
    const [attachMessage, setAttachMessage] = useState(null);
    const [attachErrors, setAttachErrors] = useState([]);

    const handleAttach = async (e) => {
        e.preventDefault();
        setAttachMessage(null);
        setAttachErrors([]);
        const target = networkId || (networks[0] && String(networks[0].id));
        if (picked.length === 0 || !target) {
            setAttachMessage(attach.none);
            return;
        }
        setAttachBusy(true);
        try {
            const { results: outcome } = await addMembersBatch(Number(target), picked, attachRole);
            const ok = outcome.filter((r) => r.ok).length;
            setAttachMessage(fill(attach.summary, { ok, failed: outcome.length - ok }));
            setAttachErrors(outcome.filter((r) => !r.ok));
            setPicked([]);
            onChanged?.();
        } catch (err) {
            setAttachMessage(err.response?.data?.message || err.message);
        } finally {
            setAttachBusy(false);
        }
    };

    const attachable = users.filter((u) => u.id !== currentUser?.id && u.role !== "admin");

    return (
        <>
            <Settings.Section>
                <Settings.SectionTitle>{batch.title}</Settings.SectionTitle>
                <Settings.Description>{batch.description}</Settings.Description>

                <form onSubmit={handleCreate} className="user-mgmt-settings__form">
                    <TextArea
                        className="user-mgmt-settings__textarea"
                        rows={6}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder={batch.listPlaceholder}
                        aria-label={batch.listLabel}
                        spellCheck={false}
                    />

                    <Settings.Row className="settings__row--stacked">
                        <Settings.RowContent>
                            <Settings.RowLabel>{batch.defaultRoleLabel}</Settings.RowLabel>
                        </Settings.RowContent>
                        <Select
                            options={roleOptions.filter((o) => o.id !== "admin")}
                            value={role}
                            onValueChange={(e) => setRole(e)}
                        />
                    </Settings.Row>

                    {networks.length > 0 && (
                        <div className="user-mgmt-settings__checks">
                            <Settings.RowLabel>{batch.extraNetworksLabel}</Settings.RowLabel>
                            {networks.map((n) => (
                                <label key={n.id} className="user-mgmt-settings__check">
                                    <input
                                        type="checkbox"
                                        checked={extraIds.includes(n.id)}
                                        onChange={() => toggle(extraIds, setExtraIds, n.id)}
                                    />
                                    {n.name}
                                </label>
                            ))}
                        </div>
                    )}

                    {message && <p className="user-mgmt-settings__toast">{message}</p>}
                    {results.filter((r) => !r.ok).map((r) => (
                        <p key={r.username} className="user-mgmt-settings__error">
                            {r.username}: {r.error}
                        </p>
                    ))}

                    {generated.length > 0 && (
                        <div className="user-mgmt-settings__generated">
                            <Settings.Description>{batch.generatedNote}</Settings.Description>
                            {generated.map((r) => (
                                <code key={r.id}>{r.username} / {r.password}</code>
                            ))}
                            <Button type="button" onClick={copyGenerated}>
                                {copied ? batch.copied : batch.copyGenerated}
                            </Button>
                        </div>
                    )}

                    <Button type="submit" disabled={busy}>
                        {busy ? batch.submitting : batch.submit}
                    </Button>
                </form>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{attach.title}</Settings.SectionTitle>
                <Settings.Description>
                    {networks.length > 0 ? attach.description : attach.noNetworks}
                </Settings.Description>

                {networks.length > 0 && (
                    <form onSubmit={handleAttach} className="user-mgmt-settings__form">
                        <div className="user-mgmt-settings__checks user-mgmt-settings__checks--scroll">
                            {attachable.map((u) => (
                                <label key={u.id} className="user-mgmt-settings__check">
                                    <input
                                        type="checkbox"
                                        checked={picked.includes(u.id)}
                                        onChange={() => toggle(picked, setPicked, u.id)}
                                    />
                                    {u.username}
                                </label>
                            ))}
                        </div>

                        <Settings.Row className="settings__row--stacked">
                            <Settings.RowContent>
                                <Settings.RowLabel>{attach.networkLabel}</Settings.RowLabel>
                            </Settings.RowContent>
                            <Select
                                options={networks.map((n) => ({ id: String(n.id), label: n.name }))}
                                value={networkId || String(networks[0].id)}
                                onValueChange={(e) => setNetworkId(e)}
                            />
                        </Settings.Row>

                        <Settings.Row className="settings__row--stacked">
                            <Settings.RowContent>
                                <Settings.RowLabel>{attach.roleLabel}</Settings.RowLabel>
                            </Settings.RowContent>
                            <Select
                                options={roleOptions.filter((o) => o.id !== "admin")}
                                value={attachRole}
                                onValueChange={(e) => setAttachRole(e)}
                            />
                        </Settings.Row>

                        {attachMessage && <p className="user-mgmt-settings__toast">{attachMessage}</p>}
                        {attachErrors.map((r) => (
                            <p key={r.id} className="user-mgmt-settings__error">
                                {r.username ?? r.id}: {r.error}
                            </p>
                        ))}

                        <Button type="submit" disabled={attachBusy}>
                            {attachBusy ? attach.submitting : attach.submit}
                        </Button>
                    </form>
                )}
            </Settings.Section>

            <Settings.Divider />
        </>
    );
}
