// ===================================================
// ファイル名: DashboardSettings.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: ダッシュボード設定ページ コンポーネント
// ===================================================

import "./dashboard-settings.css";

import { LayoutGrid } from "lucide-react";
import { useState } from "react";

import { useDashboard } from "../../dashboard/useDashboard";
import { useLanguage } from "../useLanguage";

import Settings from "../components/SettingsComponents";
import Slider from "../../../common/ui/Slider";
import Button from "../../../common/ui/Button";
import Select from "../../../common/ui/Select";

const FIELDS = [
    { key: "gap", min: 0, max: 48, unit: "px" },
    { key: "padding", min: 0, max: 48, unit: "px" },
];

export default function DashboardSettings({ onEditLayout }) {
    const copy = useLanguage().settings.dashboard;

    return (
        <div className="dashboard-settings">
            <Settings.Title Icon={LayoutGrid}>{copy.title}</Settings.Title>
            <Settings.Section>
                <Settings.SectionTitle>{copy.pickLayout}</Settings.SectionTitle>
                <Select label={copy.pickLayout} emptyLabel={copy.noLayouts} disabled />
            </Settings.Section>
            <Settings.Section>
                <Button onClick={onEditLayout}>{copy.editTab}</Button>
            </Settings.Section>
            <LayoutSettings />
        </div>
    );
}

function LayoutSettings() {
    const { dashboard, updateLayout } = useDashboard();
    const [saving, setSaving] = useState(false);
    const [sizeError, setSizeError] = useState(false);
    const [draftSize, setDraftSize] = useState(null);

    const T = useLanguage();
    const copy = T?.settings?.dashboard ?? {};

    const layout = dashboard?.layout ?? { columns: 3, rows: 4, gap: 16, padding: 16 };
    const savedSize = layout.gridSize ?? 1;
    const size = draftSize ?? savedSize;

    async function changeSize(value) {
        if (value === savedSize) {
            setDraftSize(null);
            return;
        }
        setSaving(true);
        setSizeError(false);
        try {
            await updateLayout("gridSize", value);
        } catch {
            setSizeError(true);
        } finally {
            setDraftSize(null);
            setSaving(false);
        }
    }

    return (
        <div className="dashboard-settings">
            <Settings.Description>{copy.description}</Settings.Description>

            <Settings.Section>
                <Settings.SectionTitle>{copy.layout?.title}</Settings.SectionTitle>

                <Settings.Description>{copy.layout?.description}</Settings.Description>

                <div className="dashboard-settings__layout">
                <div
                    className="dashboard-settings__preview"
                    aria-hidden="true"
                    style={{
                        "--preview-cell": `${size * 8}px`,
                        "--preview-pitch": `${size * 8 + layout.gap}px`,
                        "--preview-padding": `${layout.padding}px`,
                    }}
                />

                <div className="dashboard-settings__controls">
                <Settings.Row>
                    <span className="dashboard-settings__name">{copy.layout?.gridSize}</span>
                    <Slider
                        label={copy.layout?.gridSize}
                        min={1}
                        max={12}
                        value={size}
                        onValueChange={setDraftSize}
                        onValueChangeEnd={changeSize}
                        disabled={saving || !dashboard}
                    />
                    <output className="dashboard-settings__value">{size * 8} px</output>
                </Settings.Row>
                {sizeError && <p role="alert">{copy.layout?.gridSizeFailed}</p>}
                {FIELDS.map(({ key, min, max, unit }) => (
                    <Settings.Row key={key}>
                        <span className="dashboard-settings__name">{copy.layout?.[key]}</span>
                        <Slider
                            min={min}
                            max={max}
                            value={layout[key]}
                            disabled={saving}
                            label={copy.layout?.[key]}
                            onValueChange={(next) => updateLayout(key, next)}
                        />
                        <output className="dashboard-settings__value">
                            {layout[key]}
                            {unit}
                        </output>
                    </Settings.Row>
                ))}
                </div>
                </div>
            </Settings.Section>
        </div>
    );
}
