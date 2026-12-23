import TextInput from "../../common/ui/TextInput";
// ===================================================
// ファイル名: ColorField.jsx
// 概要: テーマ用カラー入力フィールド (カラーピッカー / HEX / RGB / 不透明度)
//       ThemeDialog (Advanced) と NormalCustomizer で共用
// ===================================================

import { useState } from "react";
import ColorPicker from "../../common/ui/ColorPicker";

import { useLanguage } from "../settings/useLanguage";
import {
    HEX_COLOR_PATTERN,
    formatColor,
    getAlpha,
    hexToRgb,
    parseColor,
    parseRgbString,
    rgbToHex,
    valueToRgbText,
} from "./utils/colorUtils";

export default function ColorField({ label, value, onChange, disabled, extra = null }) {
    const dialogCopy = useLanguage().settings.interface.appearance.dialog;
    const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
    const [format, setFormat] = useState("hex"); // "hex" | "rgb"
    const switchLabel = fill(dialogCopy.switchTo, { format: format === "hex" ? "RGB" : "HEX" });

    const parsed = parseColor(value);
    const alpha = getAlpha(value);

    // Keep the existing opacity independent of the palette's RGB selection.
    const pickerValue = parsed ? rgbToHex(parsed) : "#000000";

    const toggleFormat = () => {
        if (disabled) return;
        setFormat((prev) => (prev === "hex" ? "rgb" : "hex"));
    };

    const hexDisplay = parsed
        ? rgbToHex(parsed).slice(1)
        : HEX_COLOR_PATTERN.test(value ?? "")
          ? value.slice(1)
          : (value ?? "").replace(/^#/, "");
    const rgbDisplay = valueToRgbText(value) || "";
    const displayValue = format === "hex" ? hexDisplay : rgbDisplay;

    const handlePicked = (hex) => {
        const rgb = hexToRgb(hex);
        if (rgb) onChange(formatColor({ ...rgb, a: alpha }));
    };

    const handleTextChange = (raw) => {
        if (format === "hex") {
            const cleaned = raw.replace(/^#/, "");
            const next = `#${cleaned}`;
            // Only normalise once a full 6-digit hex is typed, otherwise a
            // valid 3-digit prefix would expand under the user mid-typing.
            if (cleaned.length === 6 && HEX_COLOR_PATTERN.test(next)) {
                onChange(formatColor({ ...hexToRgb(next), a: alpha }));
            } else {
                onChange(next);
            }
        } else {
            const rgb = parseRgbString(raw);
            if (rgb) {
                onChange(formatColor({ ...rgb, a: alpha }));
            } else {
                onChange(raw);
            }
        }
    };

    const handleAlphaChange = (percent) => {
        if (!parsed) return;
        onChange(formatColor({ ...parsed, a: Number(percent) / 100 }));
    };

    return (
        <div className="theme-dialog__color-field">
            <span className="theme-dialog__swatch-wrap" aria-hidden="true">
                <span
                    className="theme-dialog__swatch"
                    style={{ background: value || "transparent" }}
                />
            </span>

            <ColorPicker
                value={pickerValue}
                onValueChange={handlePicked}
                label={fill(dialogCopy.pickColorFor, { label })}
                disabled={disabled}
                className="theme-dialog__picker-btn"
            />

            <div className="theme-dialog__color-inputs">
                <div className="theme-dialog__color-label-row">
                    <span className="theme-dialog__color-label">{label}</span>
                    {extra}
                </div>

                <div className="theme-dialog__color-text-wrap">
                    {format === "hex" && (
                        <span className="theme-dialog__color-hash" aria-hidden="true">
                            #
                        </span>
                    )}
                    <TextInput
                        type="text"
                        aria-label={`${label} (${format.toUpperCase()})`}
                        className="theme-dialog__color-text"
                        value={displayValue}
                        onChange={(e) => handleTextChange(e.target.value)}
                        onKeyDown={(e) => {
                            if (
                                format === "hex" &&
                                e.key === "Backspace" &&
                                e.currentTarget.selectionStart === 0 &&
                                e.currentTarget.selectionEnd === 0
                            ) {
                                e.preventDefault();
                            }
                        }}
                        spellCheck={false}
                        disabled={disabled}
                        placeholder={format === "hex" ? "rrggbb" : "r, g, b"}
                    />
                </div>

                <div className="theme-dialog__alpha-row">
                    <button
                        type="button"
                        className="theme-dialog__format-toggle"
                        onClick={toggleFormat}
                        disabled={disabled}
                        aria-label={switchLabel}
                        title={switchLabel}
                    >
                        {format === "hex" ? "HEX" : "RGB"}
                    </button>
                    <input
                        type="range"
                        className="theme-dialog__alpha-slider"
                        min={0}
                        max={100}
                        value={Math.round(alpha * 100)}
                        onChange={(e) => handleAlphaChange(e.target.value)}
                        disabled={disabled || !parsed}
                        aria-label={dialogCopy.advanced.alpha}
                        title={dialogCopy.advanced.alpha}
                    />
                    <span className="theme-dialog__alpha-value">{Math.round(alpha * 100)}%</span>
                </div>
            </div>
        </div>
    );
}
