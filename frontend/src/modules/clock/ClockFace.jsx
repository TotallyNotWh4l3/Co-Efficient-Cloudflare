import { memo } from "react";
import "./clock-face.css";

const DialMarks = memo(function DialMarks({ minutes, numbers, mini }) {
    return <>
        {Array.from({ length: minutes ? 60 : 12 }, (_, i) =>
            <i key={i} className="ce-dial-tick" data-major={!minutes || i % 5 === 0 || undefined}
                style={{ transform: `rotate(${i * (minutes ? 6 : 30)}deg)` }} />)}
        {numbers && [12, 3, 6, 9].map((n, i) =>
            <span key={n} className="ce-dial-number" style={{
                left: [50, 84, 50, 16][i] + "%", top: [16, 50, 84, 50][i] + "%",
            }}>{mini ? <i /> : n}</span>)}
    </>;
});

function Dial({ layout, values }) {
    const angles = values?.angles ?? [305, 55, 174];
    return <span className="ce-dial" aria-hidden="true" style={{ width: layout.dial, height: layout.dial,
        fontSize: Math.min(24, layout.dial * .094) }}>
        <DialMarks minutes={layout.showMinutes} numbers={layout.showNumbers} mini={!values} />
        {["hour", "minute", "second"].map((kind, i) => i === 2 && !layout.secondHand ? null :
            <i key={kind} className={`ce-hand ce-hand--${kind}`}
                style={{ transform: `translateX(-50%) rotate(${angles[i]}deg)` }} />)}
        <i className="ce-dial-pin" />
    </span>;
}

function mark(width) {
    return <i className="ce-clock-mark" style={{ width: width + "em" }} />;
}

// Empty slots use static shapes. Only the live wrapper subscribes to time.
export default function ClockFace({ layout: l, values, label }) {
    const mini = !values;
    return <span className="ce-clock" data-stack={l.stacked || undefined} data-mini={mini || undefined}
        role={mini ? undefined : "timer"} aria-live="off" aria-label={label} aria-hidden={mini || undefined}
        style={{ padding: l.pad, gap: l.gap }}>
        {l.analog && <Dial layout={l} values={values} />}
        {!l.dialOnly && <span className="ce-clock-info" style={{ gap: l.gap }}>
            <span className="ce-clock-time" style={{ fontSize: l.font }}>
                <span>{values?.time ?? mark(2.55)}</span>
                {l.seconds && <span className="ce-clock-seconds">{mini ? mark(1.38) : ":" + values.seconds}</span>}
                {l.hour12 && <span className="ce-clock-period">{values?.period ?? mark(1.6)}</span>}
            </span>
            {l.date && <span className="ce-clock-date" style={{ fontSize: l.dateFont }}>
                {values?.date ?? mark(l.longDate ? 12 : 7)}
            </span>}
        </span>}
        {l.split && <span className="ce-clock-panel" style={{ flexBasis: l.panel, fontSize: l.panelFont }}>
            <span className="ce-clock-weekday">{values?.weekday ?? mark(4)}</span>
            <span className="ce-clock-day" style={{ fontSize: l.dayFont }}>{values?.day ?? mark(1)}</span>
            <span className="ce-clock-month">{values?.month ?? mark(5)}</span>
        </span>}
    </span>;
}
