
// ===================================================
// ファイル名: AboutSettings.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: アプリについての設定ページ
// ===================================================

import "./about-settings.css";

import { Info, RotateCcw } from "lucide-react";
import { useState } from "react";

import { useSettings } from "../useSettings";
import { useDashboard } from "../../dashboard/useDashboard";
import { useDialog } from "../../../shared/dialog/useDialog";
import { useLanguage } from "../useLanguage";

import Settings from "../components/SettingsComponents";
import Button from "../../../common/ui/Button";

const APP_VERSION = "Beta 1.0.0";

const TECH_STACK = [
    { name: "React", role: "frontend" },
    { name: "Hono", role: "backend" },
    { name: "Cloudflare Workers", role: "runtime" },
    { name: "Cloudflare D1", role: "database" },
    { name: "Cloudflare Workers Assets", role: "hosting" },
];

export default function AboutSettings() {
    const { resetToDefaults } = useSettings();
    const { resetDashboard } = useDashboard();
    const { openDialog } = useDialog();
    const [resetting, setResetting] = useState(false);
    const [resetFailed, setResetFailed] = useState(false);

    const T = useLanguage();
    const copy = T?.settings?.about ?? {};
    const stackRoles = copy.stack?.roles ?? {};

    const handleReset = () => {
        openDialog({
            type: "confirm",
            props: {
                title: copy.resetTitle,
                description:
                    copy.resetMessage,
                confirmText: copy.resetConfirm,
                danger: true,
                onConfirm: async () => {
                    setResetting(true);
                    setResetFailed(false);
                    try {
                        await resetDashboard();
                        resetToDefaults();
                    } catch {
                        setResetFailed(true);
                    } finally {
                        setResetting(false);
                    }
                },
            },
        });
    };

    return (
        <div className="about-settings">
            <Settings.Title Icon={Info}>{copy.title}</Settings.Title>

            <Settings.Description>
                {copy.description}
            </Settings.Description>

            <Settings.Divider mod="thick" />

            <Settings.Section>
                <Settings.SectionTitle>{copy.versionTitle}</Settings.SectionTitle>

                <Settings.Row>
                    <Settings.RowContent>
                        <Settings.RowLabel>Co:Efficient</Settings.RowLabel>
                        <Settings.RowDescription>{APP_VERSION}</Settings.RowDescription>
                    </Settings.RowContent>
                </Settings.Row>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{copy.stack?.title}</Settings.SectionTitle>
                <Settings.Description>
                    {copy.stack?.description}
                </Settings.Description>

                <div className="about-settings__stack">
                {TECH_STACK.map((tech) => (
                    <Settings.Row key={tech.name}>
                        <Settings.RowContent>
                            <Settings.RowLabel>{tech.name}</Settings.RowLabel>
                            <Settings.RowDescription>
                                {stackRoles[tech.role] ?? tech.role}
                            </Settings.RowDescription>
                        </Settings.RowContent>
                    </Settings.Row>
                ))}
                </div>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{copy.resetSectionTitle}</Settings.SectionTitle>

                <Settings.Description>
                    {copy.resetSectionDescription}
                </Settings.Description>

                <Button className="about-settings__reset" variant="secondary" onClick={handleReset} disabled={resetting}>
                    <RotateCcw size={16} />
                    {copy.resetButton}
                </Button>
                {resetFailed && <p role="alert">{copy.resetFailed}</p>}
            </Settings.Section>
        </div>
    );
}
