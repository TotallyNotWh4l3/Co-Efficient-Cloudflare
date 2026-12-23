import { useMemo } from "react";
import { useSettings } from "../settings/useSettings";
import { useLanguage } from "../settings/useLanguage";
import useClock from "./useClock";
import ClockFace from "./ClockFace";
import { clockLayout, clockParts } from "./clock.layout.mjs";

function formats(locale) {
    const fmt = options => new Intl.DateTimeFormat(locale, options);
    return {
        full: fmt({ dateStyle: "full" }),
        short: fmt({ weekday: "short", month: "short", day: "numeric" }),
        weekday: fmt({ weekday: "long" }),
        brief: fmt({ weekday: "short" }),
        month: fmt({ month: "long", year: "numeric" }),
        compact: fmt({ month: "short", year: "numeric" }),
    };
}

export default function ClockModule({ module, layout }) {
    const { settings } = useSettings();
    const copy = useLanguage().modules.clock;
    const locale = settings?.preferences?.language === "ja" ? "ja-JP" : "en-US";
    const format = useMemo(() => formats(locale), [locale]);
    const face = clockLayout(layout ?? module.rect, module.settings ?? {});
    const now = useClock(face.seconds || face.secondHand);
    const parts = clockParts(now, face.hour12);
    const values = {
        ...parts, period: parts.pm ? copy.pm : copy.am,
        date: (face.longDate ? format.full : format.short).format(now),
        weekday: (face.panelLong ? format.weekday : format.brief).format(now),
        day: now.getDate(),
        month: (face.panelLong ? format.month : format.compact).format(now),
    };
    const label = [module.settings?.title, parts.time + (face.seconds || face.secondHand ? ":" + parts.seconds : ""),
        face.hour12 && values.period, (face.date || face.split) && format.full.format(now)].filter(Boolean).join(" ");
    return <ClockFace layout={face} values={values} label={label} />;
}
