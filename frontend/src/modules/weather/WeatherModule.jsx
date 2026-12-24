import { useState } from "react";
import {
    ArrowUp, ArrowDown, Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain,
    CloudSun, Droplets, Moon, Snowflake, Sun, Wind,
} from "lucide-react";
import { useLanguage } from "../settings/useLanguage";
import { useSettings } from "../settings/useSettings";
import { useLocation } from "../locations/useLocation";
import ModulePager from "../../common/ModuleHost/ModulePager";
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
const symbols = {
    clear: Sun, cloud: Cloud, rain: CloudRain, humidity: Droplets, wind: Wind,
    night: Moon, nightCloud: CloudMoon, partial: CloudSun, fog: CloudFog, storm: CloudLightning, snow: Snowflake,
};
const round = n => Number.isFinite(n) ? Math.round(n) : "–";
const metrics = METRIC_DEFS.filter(m => m.selectable !== false);

function SymbolIcon({ kind, dynamic }) {
    if (dynamic && images[kind]) {
        return <img className="ce-wx-icon" src={images[kind]} alt="" draggable={false} />;
    }
    const Icon = symbols[kind];
    return <Icon className="ce-wx-icon" aria-hidden="true" />;
}

function Conditions({ data, copy, condition, dynamic }) {
    const { temperature, highTemp, lowTemp, weatherCode, isDay } = data;
    return <div className="ce-wx-hero">
        <div className="ce-wx-copy">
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
        <SymbolIcon kind={weatherKind(weatherCode, isDay)} dynamic={dynamic} />
    </div>;
}

function Stats({ data, copy, dynamic }) {
    const rows = [["humidity", copy.humidity, data.humidity, "%"],
        ["wind", copy.wind, data.windSpeed, "m/s"], ["rain", copy.precipitation, data.precipChance, "%"]];
    return <div className="ce-wx-metrics">{rows.map(([icon, label, value, unit]) =>
        <div className="ce-wx-stat" key={icon} title={label}>
            <SymbolIcon kind={icon} dynamic={dynamic} /><div><span>{label}</span><b>{value ?? "–"}<small>{unit}</small></b></div>
        </div>)}</div>;
}

function Forecast({ mapped, plan, options, lang, ja, dynamic }) {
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
    const chart = <div className="ce-wx-graph">
        <div className="ce-wx-tools">
            {["hourly", "daily"].map(id => <button key={id} type="button" aria-pressed={tab === id}
                onClick={() => setTab(id)}>{t.forecast[id]}</button>)}
        </div>
        {dataset?.length ? <WeatherChart reserveAxes={2} dataset={dataset}
            metricInfo={metrics.find(m => m.id === metric)} isHourly={hourly}
            allDaysDataset={hourly ? series : undefined} schoolStart={options.schoolStart ?? "08:30"}
            schoolEnd={options.schoolEnd ?? "15:30"} nowTime={current.time} showNow={selected === 0} />
            : <span>{t.current.noData}</span>}
    </div>;
    return <ModulePager items={plan.pages} itemId={p => p.id} source={plan.mode} singlePageItems
        settings={options}>
        {([page], { goTo }) => <WeatherStructure page={page} plan={plan}
            metricPicker={<div className="ce-wx-picker" role="group" aria-label={ja ? "気象項目" : "Weather metric"}>
                {metrics.map(({ id, labelKey, icon: Icon }) => (
                    <button key={id} type="button" title={t.metrics[labelKey]} aria-label={t.metrics[labelKey]}
                        aria-pressed={metric === id} onClick={() => setMetric(id)}>
                        <Icon size={16} aria-hidden="true" />
                    </button>
                ))}
            </div>}
            hero={<Conditions data={current} copy={t.current} condition={condition(current.weatherCode)} dynamic={dynamic} />}
            metrics={<Stats data={current} copy={t.current} dynamic={dynamic} />}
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
                    <SymbolIcon kind={weatherKind(d.weatherCode)} dynamic={dynamic} />
                    <span><b>{round(d.maxTemp)}°</b> {round(d.minTemp)}°</span>
                </button>;
            })} chart={chart} />}
    </ModulePager>;
}

export default function WeatherModule({ module, layout }) {
    const lang = useLanguage();
    const { settings } = useSettings();
    const ja = settings?.preferences?.language === "ja";
    const t = lang.modules.weather.current;
    const locations = useLocation();
    const options = { ...module.settings };
    // The compatibility bridge writes the winning mode to the legacy view key.
    if (options.view) options.mode = options.view;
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
    const showTitle = plan.mode === "forecast" || plan.pages.length > 1;
    return <div className="ce-weather" style={{ padding: plan.pad, background }} data-conditions={dynamic || undefined}>
        {(showTitle || query.stale || query.offline) && <div className="ce-wx-bar">
            {showTitle && <span>{options.title || place}</span>}
            <QueryStatus stale={query.stale} offline={query.offline} updatedAt={query.updatedAt} />
        </div>}
        <Forecast key={id} mapped={mapped} plan={plan} options={options} dynamic={dynamic}
            lang={lang} ja={ja} />
    </div>;
}

