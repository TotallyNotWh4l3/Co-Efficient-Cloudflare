// ===================================================
// ファイル名: InterfaceSettings.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: インターフェース設定ページ コンポーネント
// ===================================================

import "./interface-settings.css";

import { useSettings } from "../useSettings";
import { useLanguage } from "../useLanguage";
import { useLocation } from "../../locations/useLocation";
import { useDialog } from "../../../shared/dialog/useDialog";
import { useAuth } from "../../auth/useAuth";
import { resolveTheme } from "../../themes/resolveTheme";
import { useThemes } from "../../themes/useThemes";
import { THEME_GROUP_ORDER, themeGroupOf } from "../../themes/themeGroups";

import Settings from "../components/SettingsComponents";
import LocationList from "../../locations/LocationList";

import { LANGUAGE_OPTIONS } from "../../../shared/constants/interface/options";

import { Languages, MapPin, Check } from "lucide-react";
import { atLeast } from "../../../shared/utils/roles";
import SegmentedControl from "../../../common/ui/SegmentedControl";
import Button from "../../../common/ui/Button";
import { themeValuesToCssVars } from "../../themes/utils/colorUtils";
import Select from "../../../common/ui/Select";

export default function InterfaceSettings({ section = "language" }) {
    const { loading, settings, updatePreference, applyTheme, applyLocation } = useSettings();

    const T = useLanguage();

    const { locations, locationOptions, deleteLocation } = useLocation();
    const { themes } = useThemes();
    const { openDialog } = useDialog();
    const { user } = useAuth();

    if (loading) {
        return <div className="interface-settings">{T.settings.status.loading}</div>;
    }

    if (!settings) {
        return <div className="interface-settings">{T.settings.status.loadFailed}</div>;
    }

    // Same permission tier as Locations — managing the shared list (themes,
    // locations) is manager/admin only. The backend also enforces this;
    // this just keeps the buttons from showing to everyone.
    const canManageShared = atLeast(user, "manager");

    // Presets first (by group), then the classic built-ins, then custom themes in their own section.
    const groupedThemes = THEME_GROUP_ORDER.map((group) => ({
        group,
        themes: (themes ?? []).filter((theme) => themeGroupOf(theme) === group),
    }));

    const currentTheme = resolveTheme(themes ?? [], settings.preferences.appearance);

    return (
        <div className="interface-settings">
            <Settings.Title Icon={section === "locations" ? MapPin : Languages}>{T.settings.sidebar[section]}</Settings.Title>

            

            <Settings.Divider mod="thick" />

            {/* =======================
                LANGUAGE
            ======================== */}

            {section === "language" && (
            <Settings.Section>
                <Settings.SectionTitle>{T.settings.interface.language.title}</Settings.SectionTitle>

                <Settings.Description>
                    {T.settings.interface.language.description}
                </Settings.Description>

                <SegmentedControl
                    label={T.settings.interface.language.title}
                    value={settings.preferences.language}
                    options={LANGUAGE_OPTIONS}
                    onValueChange={(language) => updatePreference("language", language)}
                />
            </Settings.Section>
            )}


            {section === "language" && <Settings.Divider />}

            {/* =======================
                APPEARANCE
            ======================== */}

            {section === "language" && (
            <Settings.Section>
                <Settings.SectionTitle>
                    {T.settings.interface.appearance.title}
                </Settings.SectionTitle>

                <Settings.Description>
                    {T.settings.interface.appearance.description}
                </Settings.Description>

                {groupedThemes.map(({ group, themes: items }) => (
                    (items.length > 0 || group === "private") && (
                        <div className="interface-settings__theme-group" key={group}>
                            <h3>{T.settings.interface.appearance.groups[group] ?? group}</h3>
                            <div className="interface-settings__theme-grid">
                                {items.map((theme) => {
                                    const active = theme.id === currentTheme?.id;
                                    return (
                                        <Button key={theme.id} type="button" variant="secondary"
                                            className="interface-settings__theme-card" aria-pressed={active}
                                            onClick={() => applyTheme(theme.id)}>
                                            <span className="interface-settings__theme-sample" style={themeValuesToCssVars(theme.appearance ?? {})}>
                                                <span className="interface-settings__theme-sample-panel">Aa</span>
                                                <span className="interface-settings__theme-sample-accent" />
                                            </span>
                                            <span className="interface-settings__theme-name">{theme.name}{active && <Check size={16} aria-hidden="true" />}</span>
                                        </Button>
                                    );
                                })}
                                {!items.length && <span className="interface-settings__empty">N/A</span>}
                            </div>
                        </div>
                    )
                ))}

                {atLeast(user, "user") && (
                    <Settings.Row className="interface-settings__theme-actions">
                        <Button
                            variant="secondary"
                            disabled={!currentTheme || currentTheme.builtIn || (currentTheme.scope === "network" ? (!canManageShared || currentTheme.networkId !== user.networkId) : currentTheme.userId !== user.id)}
                            onClick={() =>
                                openDialog({
                                    type: "theme",
                                    props: { theme: currentTheme, mode: "edit" },
                                })
                            }
                        >
                            {T.settings.interface.appearance.themes.edit}
                        </Button>

                        <Button
                            variant="secondary"
                            onClick={() =>
                                openDialog({
                                    type: "theme",
                                    props: { baseTheme: currentTheme, mode: "create" },
                                })
                            }
                        >
                            {T.settings.interface.appearance.themes.create}
                        </Button>
                    </Settings.Row>
                )}
            </Settings.Section>
            )}


            {/* =======================
                LOCATION
            ======================== */}

            {section === "locations" && (
            <Settings.Section>
                <Settings.SectionTitle>{T.settings.interface.location.title}</Settings.SectionTitle>

                <Settings.Description>
                    {T.settings.interface.location.description}
                </Settings.Description>

                {/* Every user picks their own default from the shared list. */}
                <Select
                    label={T.settings.interface.location.title}
                    value={settings.preferences.locationId}
                    options={locationOptions}
                    onValueChange={(event) => applyLocation(event)}
                />

                {/* Managing the shared list itself (add/edit/delete) is
                    manager/admin only — the backend also enforces this,
                    this just keeps the buttons from showing to everyone. */}
                {canManageShared && (
                    <>
                        <LocationList
                            locations={locations}
                            defaultLocationId={settings.preferences.locationId}
                            canManage={canManageShared}
                            onEdit={(location) =>
                                openDialog({
                                    type: "location",
                                    props: {
                                        mode: "edit",
                                        location,
                                    },
                                })
                            }
                            onDelete={(location) =>
                                openDialog({
                                    type: "confirm",
                                    props: {
                                        title: T.settings.interface.location.deleteTitle,
                                        description:
                                            T.settings.interface.location.deleteMessage.replace(
                                                "{name}",
                                                location.name,
                                            ),
                                        confirmText: T.settings.interface.location.deleteConfirm,
                                        danger: true,
                                        onConfirm: () => deleteLocation(location.id),
                                    },
                                })
                            }
                        />

                        <Button
                            variant="secondary"
                            onClick={() =>
                                openDialog({
                                    type: "location",
                                    props: {
                                        mode: "create",
                                    },
                                })
                            }
                        >
                            {T.settings.interface.location.add}
                        </Button>
                    </>
                )}
            </Settings.Section>
            )}
        </div>
    );
}
