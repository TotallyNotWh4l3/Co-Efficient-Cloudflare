import { useState } from "react";
import { ArrowUp, ArrowDown, CloudFog, CloudLightning, CloudMoon, CloudSun, Moon, Snowflake, Palette, X } from "lucide-react";
import { useLanguage } from "../settings/useLanguage";
import { useSettings } from "../settings/useSettings";
import { useLocation } from "../locations/useLocation";
import { useDashboard } from "../dashboard/useDashboard";
import ModulePager from "../../common/ModuleHost/ModulePager";
import RadioGroup from "../../common/ui/RadioGroup";
import QueryStatus from "../../shared/query/QueryStatus";
import { ErrorState, EmptyState, Skeleton } from "../../common/ui/StateMessage";
import useWeather from "./useWeather";
import WeatherChart from "./components/WeatherChart";
import { mapWeatherResponse } from "./utils/mapWeatherResponse";
import { getWeatherDescText, getWeatherGradient, METRIC_DEFS } from "./utils/weatherHelpers";
import { resolveLocation, weatherKind, weatherLayout } from "./weather.layout.mjs";
import "./weather.css";
import WeatherStructure from "./WeatherStructure";
import sun from "./icons/clear-day.svg";
import cloud from "./icons/overcast.svg";
import rain from "./icons/rain.svg";
import humidity from "./icons/humidity.svg";
import wind from "./icons/wind.svg";

const images = { clear: sun, cloud, rain, humidity, wind };
const symbols = { night: Moon, nightCloud: CloudMoon, partial: CloudSun, fog: CloudFog, storm: CloudLightning, snow: Snowflake };
const round = n => Number.isFinite(n) ? Math.round(n) : "–";
const metrics = METRIC_DEFS.filter(m => m.selectable !== false);

function SymbolIcon({ kind }) {
    const Icon = symbols[kind];
    return Icon ? <Icon className="ce-wx-icon" aria-hidden="true" /> :
        <img className="ce-wx-icon" src={images[kind]} alt="" draggable={false} />;
}

function Conditions({ data, copy, condition, place }) {
    const { temperature, highTemp, lowTemp, weatherCode, isDay } = data;
    return <div className="ce-wx-hero">
        <div className="ce-wx-copy">
            {place && <strong title={place}>{place}</strong>}
            <div className="ce-wx-readout">
                <b>{round(temperature)}<small>°C</small></b>
                <div className="ce-wx-detail"><span>{condition}</span>
                    <span className="ce-wx-extremes">
                        <span title={copy.high}><ArrowUp aria-label={copy.high} />{round(highTemp)}°</span>
                        <span title={copy.low}><ArrowDown aria-label={copy.low} />{round(lowTemp)}°</span>
                    </span>
                </div>
            </div>
        </div>
        <SymbolIcon kind={weatherKind(weatherCode, isDay)} />
    </div>;
}

function Stats({ data, copy }) {
    const rows = [["humidity", copy.humidity, data.humidity, "%"],
        ["wind", copy.wind, data.windSpeed, "m/s"], ["rain", copy.precipitation, data.precipChance, "%"]];
    return <div className="ce-wx-metrics">{rows.map(([icon, label, value, unit]) =>
        <div className="ce-wx-stat" key={icon} title={label}>
            <SymbolIcon kind={icon} /><div><span>{label}</span><b>{value ?? "–"}<small>{unit}</small></b></div>
        </div>)}</div>;
}

function Forecast({ mapped, plan, options, location, lang, ja, paused }) {
    const { current, dailyList, hourlyByDay } = mapped;
    const [date, setDate] = useState(null);
    const [tab, setTab] = useState("hourly");
    const [metric, setMetric] = useState("temp");

    const selected = Math.max(0, dailyList.findIndex(day => day.date === date));
    const t = lang.modules.weather;
    const hourly = tab === "hourly";
    const series = dailyList.map((_, i) => (hourlyByDay[i] ?? []).map(item => ({ label: item.time, item })));
    const dataset = hourly ? series[selected] : dailyList.map(item => ({ label: item.dayLabel, item }));
    const chartPage = plan.pages.findIndex(page => page.chart);
    const condition = code => getWeatherDescText(code, t.conditions);
    const place = options.title || mapped.locationName || location;
    const chart = <div className="ce-wx-graph">
        <div className="ce-wx-tools">
            {["hourly", "daily"].map(id => <button key={id} type="button" aria-pressed={tab === id}
                onClick={() => setTab(id)}>{t.forecast[id]}</button>)}
            {hourly && <select aria-label={ja ? "予報日" : "Forecast day"} value={selected}
                onChange={e => setDate(dailyList[Number(e.target.value)]?.date)}>
                {dailyList.map((d,i) => <option key={d.date} value={i}>{d.dayLabel}</option>)}
            </select>}
            <select value={metric} aria-label={ja ? "気象項目" : "Weather metric"}
                onChange={e => setMetric(e.target.value)}>
                {metrics.map(m => <option key={m.id} value={m.id}>{t.metrics[m.labelKey]}</option>)}
            </select>
        </div>
        {dataset?.length ? <WeatherChart key={tab + metric + selected} dataset={dataset}
            metricInfo={metrics.find(m => m.id === metric)} isHourly={hourly}
            allDaysDataset={hourly ? series : undefined} schoolStart={options.schoolStart ?? "08:30"}
            schoolEnd={options.schoolEnd ?? "15:30"} nowTime={current.time} showNow={selected === 0} />
            : <span>{t.current.noData}</span>}
    </div>;
    return <ModulePager items={plan.pages} itemId={p => p.id} source={plan.mode} singlePageItems
        settings={options} blocked={paused ? ["picker"] : []}>
        {([page], { goTo }) => <WeatherStructure page={page} plan={plan}
            hero={<Conditions data={current} copy={t.current} condition={condition(current.weatherCode)} place={plan.pages.length > 1 ? "" : place} />}
            metrics={<Stats data={current} copy={t.current} />}
            days={dailyList.slice(page.start, page.start + page.count).map((d, i) => {
                const index = page.start + i;
                return <button key={d.date} type="button" className="ce-wx-day"
                    title={d.date + " · " + condition(d.weatherCode)} aria-pressed={hourly && index === selected}
                    onClick={() => {
                        setDate(d.date);
                        setTab("hourly");
                        if (!page.chart && chartPage >= 0) goTo(chartPage);
                    }}>
                    <span>{index === 0 ? t.forecast.today || d.dayLabel : d.dayLabel}</span>
                    <SymbolIcon kind={weatherKind(d.weatherCode)} />
                    <span><b>{round(d.maxTemp)}°</b> {round(d.minTemp)}°</span>
                </button>;
            })} chart={chart} />}
    </ModulePager>;
}

export default function WeatherModule({ module, layout }) {
    const lang = useLanguage();
    const { settings } = useSettings();
    const { updateModuleSettings } = useDashboard();
    const ja = settings?.preferences?.language === "ja";
    const t = lang.modules.weather.current;
    const locations = useLocation();
    const options = { ...module.settings };
    // The compatibility bridge writes the winning mode to the legacy view key.
    if (options.view) options.mode = options.view;
    const [open, setOpen] = useState(false);
    const layers = module.settingsLayers;
    const reference = layer => layer && Object.hasOwn(layer, "locationId") ? layer.locationId : layer?.location;
    const instance = reference(layers?.instance);
    const saved = instance === undefined ? reference(layers ? layers.layout : options) : instance;
    const id = resolveLocation(saved, settings?.preferences?.locationId, locations.locationOptions);
    const query = useWeather(id, id != null && !locations.loading);
    const mapped = query.weather?.current ? mapWeatherResponse(query.weather, lang) : null;
    if (mapped) {
        const raw = query.weather.current;
        const first = query.weather.daily?.[0];
        // Leave missing measurements distinct from real zeroes.
        Object.assign(mapped.current, {
            temperature: raw.temperature, humidity: raw.humidity, windSpeed: raw.windSpeed,
            highTemp: first?.high, lowTemp: first?.low, precipChance: first?.precipitation,
        });
    }
    const retry = id == null ? locations.reload : query.refresh;
    if (locations.denied || query.denied) return <QueryStatus denied retry={retry} />;
    if (locations.loading || query.loading) return <Skeleton height="100%" />;
    if (locations.error || (!mapped && query.error)) return <ErrorState title={t.error} retryLabel={t.retry} onRetry={retry} />;
    if (!mapped) return <EmptyState title={id == null ? (ja ? "地点を選択してください" : "Select an available location") : t.noData}
        action={<button type="button" onClick={retry}>{t.retry}</button>} />;
    const place = locations.locationOptions.find(o => o.id === id)?.label;
    const plan = weatherLayout(layout, options, mapped.dailyList.length);
    if (plan.pages[0].id === "empty") return <EmptyState title={t.noData} action={<button type="button" onClick={retry}>{t.retry}</button>} />;
    const dynamic = options.background === "conditions";
    const { weatherCode, isDay } = mapped.current;
    const background = dynamic ? "linear-gradient(#06152988,#06152999)," + getWeatherGradient(weatherCode, isDay) : undefined;
    const label = ja ? "背景" : "Background";
    return <div className="ce-weather" style={{ padding: plan.pad, background }} data-conditions={dynamic || undefined}
        onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
        <div className="ce-wx-bar">
            <span>{plan.mode === "forecast" || plan.pages.length > 1 ? options.title || place : ""}</span>
            <QueryStatus stale={query.stale} offline={query.offline} updatedAt={query.updatedAt} />
            <button type="button" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>
                {open ? <X size={14} /> : <Palette size={14} />}
            </button>
        </div>
        {open && <div className="ce-wx-background">
            <RadioGroup label={label} orientation="vertical" size="sm" value={options.background ?? "theme"}
                options={[{ id: "theme", label: ja ? "テーマ" : "Theme" },
                    { id: "conditions", label: ja ? "天気に合わせる" : "Weather conditions" }]}
                onValueChange={value => updateModuleSettings(module.id, "background", value)} />
        </div>}
        <Forecast key={id} mapped={mapped} plan={plan} location={place} options={options}
            lang={lang} ja={ja} paused={open} />
    </div>;
}
