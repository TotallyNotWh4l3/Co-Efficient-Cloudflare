import "./weather-face.css";

// Stable slots let Mini mirror page composition without mounting live controls.
export default function WeatherStructure({ plan, page, hero, metrics, days, chart, metricPicker }) {
    return <div className="ce-wx-page" data-wide={plan.wide || undefined}
        data-tiny={plan.tiny || undefined} data-design={plan.design}
        style={{ gap: plan.gap, "--wx-gap": plan.gap + "px" }}>
        {(page.current || page.metrics) && <div className="ce-wx-current"
            style={{ flex: page.count ? "0 0 " + plan.currentHeight + "px" : "1 1 0" }}>
            {page.current && hero}
            {page.metrics && metrics}
        </div>}
        {page.chart && metricPicker}
        {page.count > 0 && <div className="ce-wx-days" style={{
            gridTemplateColumns: "repeat(" + page.count + ", minmax(0,1fr))",
            flex: page.chart ? "0 0 " + plan.daysHeight + "px" : "1 1 0",
        }}>{days}</div>}
        {page.chart && chart}
    </div>;
}
