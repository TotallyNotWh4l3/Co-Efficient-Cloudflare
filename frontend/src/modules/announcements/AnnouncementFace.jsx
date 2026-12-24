import { useRef, useState } from "react";
import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import { Archive, Pin, Plus, Search, X } from "lucide-react";
import ModulePager from "../../common/ModuleHost/ModulePager";
import CollapsibleHeader from "../../common/ModuleHost/CollapsibleHeader";
import useHeaderCollapse from "../../common/ModuleHost/useHeaderCollapse";
import Button from "../../common/ui/Button";
import Dialog from "../../common/ui/Dialog";
import Select from "../../common/ui/Select";
import TextInput from "../../common/ui/TextInput";
import { EmptyState, ErrorState, Skeleton } from "../../common/ui/StateMessage";
import useModuleSize from "../../shared/modules/useModuleSize";
import { CATEGORY_CONFIG, CATEGORY_TABS, formatTimestamp, getPrimaryCategory } from "../../shared/constants/modules/announcementConstants";
import { accessIdentity, resourceKey } from "../../shared/query/policy.mjs";
import { useInvalidate, useModuleQuery } from "../../shared/query/useModuleQuery";
import QueryStatus from "../../shared/query/QueryStatus";
import { atLeast, canModifyItem, canWrite } from "../../shared/utils/roles";
import { useAuth } from "../auth/useAuth";
import { useSettings } from "../settings/useSettings";
import { useLanguage } from "../settings/useLanguage";
import useAnnouncements from "./useAnnouncements";
import service from "./announcementService";
import AnnouncementFormModal from "./components/AnnouncementFormModal";
import { noticePlan, noticeFit, noticeText, filterNotices, withPendingReads } from "./announcement.layout.mjs";
import "./announcement-module.css";
import "./announcement-face.css";

function ArchiveList({ manager, ja, t, onClose }) {
    const query = useModuleQuery("announcements", ["archive"], () => service.getArchived());
    const invalidate = useInvalidate();
    const restore = useMutation({
        networkMode:"always",
        mutationFn: id => service.restore(id),
        onSuccess: () => invalidate("announcements"),
        onError: () => query.reload(),
    });
    return <Dialog title={t.archive.title} onClose={onClose} busy={restore.isPending}>
        <div className="an-dialog-body">
            {query.denied ? <QueryStatus denied retry={query.reload} /> : query.loading ? <Skeleton /> :
                query.error || !query.data ? <Button onClick={query.reload}>{ja ? "再試行" : "Retry"}</Button> :
                query.data.length === 0 ? <p>{t.archive.empty}</p> : query.data.map(item => {
                    const { title, content } = noticeText(item,ja);
                    return <article key={item.id}>
                        <strong>{title}</strong>
                        <p>{content}</p>
                        <small>{t.archive.archivedOn} · {item.archivedAt?.slice(0,10)}</small>
                        {manager && <Button variant="secondary" disabled={restore.isPending}
                            onClick={() => restore.mutate(item.id)}>{t.archive.restore}</Button>}
                    </article>;
                })}
            {restore.isError && <p role="alert">{ja ? "復元できませんでした" : "Could not restore the notice."}</p>}
        </div>
    </Dialog>;
}

function Editor({ item, query, t, close }) {
    const [title,setTitle] = useState(item?.title ?? "");
    const [content,setContent] = useState(item?.content ?? "");
    const [categories,setCategories] = useState(item?.categories?.length ? item.categories : ["general"]);
    const [pinned,setPinned] = useState(Boolean(item?.isPinned));
    const save = useMutation({
        networkMode:"always",
        mutationFn: payload => item ? query.updateAnnouncement(item.id,payload) : query.createAnnouncement(payload),
        onSuccess: close,
        onError: () => query.reload(),
    });
    function toggle(id) {
        if (categories.includes(id) && categories.length === 1) return;
        if (id === "urgent" && !categories.includes(id)) setPinned(true);
        setCategories(categories.includes(id) ? categories.filter(c => c !== id) : [...categories,id]);
    }
    function submit(event) {
        event.preventDefault();
        if (!title.trim() || !content.trim() || save.isPending) return;
        // Preserve a separately authored translation when editing the primary text.
        save.mutate({ title, content, categories, isPinned:pinned || categories.includes("urgent"),
            titleJa:item?.titleJa && item.titleJa !== item.title ? item.titleJa : title,
            contentJa:item?.contentJa && item.contentJa !== item.content ? item.contentJa : content });
    }
    return <AnnouncementFormModal busy={save.isPending} errorMessage={save.isError ? t.toast.saveFailedGeneric : null}
        editingId={item?.id ?? null} formTitle={title} formContent={content}
        formCategories={categories} formIsPinned={pinned} onTitleChange={setTitle} onContentChange={setContent}
        onToggleCategory={toggle} onPinnedChange={setPinned} onSubmit={submit} onClose={() => !save.isPending && close()} />;
}

function Board({ module, user, query, extended }) {
    const { settings } = useSettings();
    const t = useLanguage().modules.announcement;
    const ja = settings?.preferences?.language === "ja";
    const header = useHeaderCollapse(module);
    const host = useRef(null);
    const { width,height } = useModuleSize(host);
    const plan = noticePlan(module.settings,width,height);
    const [search,setSearch] = useState("");
    const [searching,setSearching] = useState(false);
    const [category,setCategory] = useState("all");
    const [dialog,setDialog] = useState(null);
    const close = () => setDialog(null);
    const manager = atLeast(user,"manager");
    const client = useQueryClient();
    const invalidate = useInvalidate();
    const mutationKey = resourceKey(client.moduleScope,"announcements","read");
    const pending = useMutationState({ filters:{ mutationKey, status:"pending" }, select:m => m.state.variables });
    const read = useMutation({
        networkMode:"always",
        mutationKey,
        mutationFn:id => service.markRead(id),
        onSuccess:() => invalidate("announcements"),
        onError:err => {
            if ([401,403].includes(err?.response?.status)) { close(); return invalidate("announcements"); }
        },
    });
    const action = useMutation({
        networkMode:"always",
        mutationFn:async ({kind,id}) => {
            if (kind === "archive") {
                await service.archive(id);
                await invalidate("announcements");
            } else await query.deleteAnnouncement(id);
        },
        onSuccess:close,
        onError:() => invalidate("announcements"),
    });
    const items = withPendingReads(query.announcements,pending);
    const filtered = filterNotices(items,category,search,ja);
    const unread = items.filter(i => !i.isRead).length;
    const selected = items.find(item => item.id === dialog?.id);
    const needsItem = dialog?.kind === "detail" || dialog?.kind === "edit";
    if (needsItem && !selected) setDialog(null);
    const localized = selected && noticeText(selected,ja);
    const archive = ja ? "アーカイブに移動" : "Archive";
    function open(item) {
        action.reset();
        setDialog({ kind:"detail", id:item.id });
        if (!item.isRead) read.mutate(item.id);
    }
    const source = JSON.stringify([module.id,extended,category,search.trim(),ja]);
    const face = plan.design === "cards" ? "bulletin" : plan.design;
    const vars = { "--an-pad":plan.pad+"px", "--an-gap":plan.gap+"px", "--an-bar":plan.bar+"px",
        "--an-cols":plan.columns };
    const label = t.filters.searchPlaceholder;
    return <div ref={host} className="ce-notices" aria-label={module.settings?.title || t.header.title}>
        <div className={"an-view an-"+face+(plan.compact ? " an-compact" : "")} style={vars}>
            <CollapsibleHeader collapsed={header.collapsed} onToggle={header.toggle}>
                <div className="an-controls">
                    {searching ? <TextInput type="search" autoFocus aria-label={label} value={search} placeholder={label}
                        onChange={e => setSearch(e.target.value)}
                        onKeyDown={e => { if (e.key === "Escape") { setSearching(false); setSearch(""); } }} /> :
                        <Select size="sm" fontSize={Math.max(11, Math.min(16, width * .04, height * .09))} label={ja ? "カテゴリ" : "Category"} value={category}
                            options={CATEGORY_TABS.map(id => ({id,label:t.categories[id]}))} onValueChange={setCategory} />}
                    <button type="button" className="an-search" aria-label={searching ? t.form.cancel : label}
                        onClick={() => { setSearching(!searching); setSearch(""); }}>
                        {searching ? <X size={14} /> : <Search size={14} />}
                    </button>
                    {!searching && <>
                        <button type="button" title={t.archive.title} aria-label={t.archive.title}
                            onClick={() => setDialog({kind:"archive"})}><Archive size={14} /></button>
                        {canWrite(user) && <button type="button" className="an-create" title={t.header.create}
                            aria-label={t.header.create} onClick={() => setDialog({kind:"create"})}><Plus size={14} /></button>}
                        <span className="an-unread">{unread} {t.header.unread}</span>
                    </>}
                </div>
            </CollapsibleHeader>
            <QueryStatus stale={query.stale} offline={query.offline} updatedAt={query.updatedAt} />
            {!filtered.length ? <EmptyState title={t.list.emptyTitle}>{t.list.emptyText}</EmptyState> :
                <ModulePager items={filtered} itemId={item => item.id} source={source} settings={module.settings}
                    blocked={dialog || searching ? ["dialog"] : []} defaultSeconds={15}
                    measurePages={(_,h,n) => noticeFit(plan,h,n)}>
                    {(visible,{height:h}) => {
                        const itemHeight = noticeFit(plan,h,visible.length).item;
                        return <div className="an-list" style={{"--an-item":itemHeight+"px"}} data-short={itemHeight < 65 || undefined}>
                            {visible.map(item => {
                                const {title,content} = noticeText(item,ja);
                                const cat = getPrimaryCategory(item.categories);
                                const Icon = CATEGORY_CONFIG[cat]?.icon ?? CATEGORY_CONFIG.general.icon;
                                return <button type="button" key={item.id} className={"an-item"+(item.isPinned ? " an-pinned" : "")}
                                    data-category={cat} onClick={() => open(item)} title={title}>
                                    <span className="an-item-head">
                                        {!item.isRead && <span role="img" aria-label={t.item.unread} className="an-unread-dot" />}
                                        <span className="an-title">{title}</span>
                                        {item.isPinned && <Pin size={12} aria-label={t.detail.pinned} />}
                                    </span>
                                    <span className="an-meta">
                                        <span className="an-category"><Icon size={12} /> {t.categories[cat] ?? cat}</span>
                                        <span className="an-time">{formatTimestamp(item.createdAt,t.time,ja ? "ja" : "en")}</span>
                                    </span>
                                    <span className="an-summary">{content}</span>
                                </button>;
                            })}
                        </div>;
                    }}
                </ModulePager>}
        </div>
        {dialog?.kind === "detail" && selected && <Dialog title={localized.title} onClose={close} busy={action.isPending}>
            <div className="an-dialog-body">
                <small>{selected.author} · {formatTimestamp(selected.createdAt,t.time,ja ? "ja" : "en")}
                    {selected.isEdited && " · "+t.detail.edited}</small>
                <strong>{[selected.isPinned && t.detail.pinned, ...(selected.categories || ["general"]).map(c => t.categories[c] ?? c)].filter(Boolean).join(" · ")}</strong>
                <p>{localized.content}</p>
                {read.isError && read.variables === selected.id && !selected.isRead &&
                    <Button variant="secondary" onClick={() => read.mutate(selected.id)}>
                        {ja ? "既読にできませんでした。再試行" : "Could not mark as read. Retry"}</Button>}
                {action.isError && <p role="alert">{t.toast.saveFailedGeneric}</p>}
                <div className="an-actions">
                    {canModifyItem(user,selected) && <>
                        <Button disabled={action.isPending} onClick={() => setDialog({kind:"edit",id:selected.id})}>{t.item.edit}</Button>
                        <Button variant="secondary" disabled={action.isPending} onClick={() => {
                            if (window.confirm(t.item.delete+" · "+localized.title+"?")) action.mutate({kind:"delete",id:selected.id});
                        }}>{t.item.delete}</Button>
                    </>}
                    {manager && <Button variant="secondary" disabled={action.isPending}
                        onClick={() => action.mutate({kind:"archive",id:selected.id})}>{archive}</Button>}
                </div>
            </div>
        </Dialog>}
        {dialog?.kind === "archive" && <ArchiveList manager={manager} ja={ja} t={t} onClose={close} />}
        {((dialog?.kind === "create" && canWrite(user)) ||
            (dialog?.kind === "edit" && selected && canModifyItem(user,selected))) &&
            <Editor item={selected} query={query} t={t} close={close} />}
    </div>;
}

export default function AnnouncementFace({ module }) {
    const { user } = useAuth();
    const client = useQueryClient();
    const { extended } = noticePlan(module.settings);
    const query = useAnnouncements({recentOnly:!extended});
    const t = useLanguage().modules.announcement;
    const ja = useSettings().settings?.preferences?.language === "ja";
    if (!user) return null;
    if (query.denied) return <QueryStatus denied retry={query.reload} />;
    if (query.isLoading) return <Skeleton height="100%" />;
    if (query.error) return <ErrorState title={t.header.title} retryLabel={ja ? "再試行" : "Retry"} onRetry={query.reload}>{query.error}</ErrorState>;
    const key = JSON.stringify([client.moduleScope.generation, accessIdentity(user), module.id, extended]);
    return <Board key={key} module={module} user={user} query={query} extended={extended} />;
}
