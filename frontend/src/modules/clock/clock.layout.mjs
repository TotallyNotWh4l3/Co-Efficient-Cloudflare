const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const positive = n => Number.isFinite(n) ? Math.max(0, n) : 0;

// Size is the measured host slot or the editor's post-gap rectangle.
// Neither rendering mode measures the screen or reads the zoom level.
export function clockLayout(size, settings = {}) {
    const width = positive(size?.width), height = positive(size?.height);
    const design = ["split", "analog"].includes(settings.design) ? settings.design : "centered";
    const edge = Math.min(width, height);
    const pad = Math.min(edge / 8, clamp(edge * .055, 5, 24));
    const w = width - pad * 2, h = height - pad * 2;
    const gap = Math.min(edge / 12, clamp(edge * .045, 4, 18));
    const analog = design === "analog";
    const stacked = analog ? w < h * 1.25 : w < h * 1.08 || w < 190;
    const dialOnly = analog && (stacked ? h < 108 || w < 82 : w < 158 || h < 52);
    let dial = 0, panel = 0, tw = w, th = h;
    if (analog) {
        dial = dialOnly ? Math.min(w, h) : stacked ? Math.min(w, h * .64) : Math.min(h, w * .48);
        if (dialOnly) tw = th = 0;
        else if (stacked) th -= dial + gap;
        else tw -= dial + gap;
    }
    const split = design === "split" && settings.showDate !== false &&
        (stacked ? w >= 88 && h >= 116 : w >= 190 && h >= 66);
    if (split) {
        panel = (stacked ? h : w) * (stacked ? .48 : .34);
        if (stacked) th -= panel + gap;
        else tw -= panel + gap;
    }
    const panelW = stacked ? w : panel, panelH = stacked ? panel : h;
    const panelLong = panelW >= 135 && panelH >= 102;
    const hour12 = settings.hour12 === true;
    const seconds = settings.showSeconds !== false && tw >= (hour12 ? 136 : 118) && th >= 32;
    const date = !split && design !== "split" && settings.showDate !== false && tw >= 105 && th >= 50;
    const longDate = tw >= 245 && th >= 76;
    const dateFont = Math.min(tw / (longDate ? 17 : 11), th * .20, 30);
    const timeSpace = Math.max(0, th - (date ? dateFont * 1.35 + gap : 0));
    const font = Math.max(0, Math.min(tw / (3.15 + (seconds ? 1 : 0) + (hour12 ? .68 : 0)), timeSpace * .83));
    return { design, pad, gap, stacked, split, analog, dialOnly, dial, panel, hour12,
        date, longDate, seconds, secondHand: analog && settings.showSeconds !== false && dial >= 60,
        font, dateFont, panelFont: Math.min(panelW / (panelLong ? 9.5 : 7.6), panelH * .16, 25),
        dayFont: Math.min(panelW * .64, panelH * .39, 120),
        panelLong,
        showNumbers: dial >= 100, showMinutes: dial >= 72 };
}

export function clockParts(now, hour12) {
    const hour = now.getHours(), minute = now.getMinutes(), second = now.getSeconds();
    const pad = n => String(n).padStart(2, "0");
    return {
        time: (hour12 ? String(hour % 12 || 12) : pad(hour)) + ":" + pad(minute),
        seconds: pad(second), pm: hour >= 12,
        angles: [(hour % 12) * 30 + minute / 2 + second / 120, minute * 6 + second / 10, second * 6],
    };
}
