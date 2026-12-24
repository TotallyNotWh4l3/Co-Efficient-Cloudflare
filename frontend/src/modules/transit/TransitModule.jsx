import useHeaderCollapse from "../../common/ModuleHost/useHeaderCollapse";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, BusFront, TrainFront, Accessibility } from "lucide-react";
import ModulePager from "../../common/ModuleHost/ModulePager";
import { EmptyState, ErrorState, Skeleton } from "../../common/ui/StateMessage";
import QueryStatus from "../../shared/query/QueryStatus";
import { useLanguage } from "../settings/useLanguage";
import { useSettings } from "../settings/useSettings";
import useClock from "../clock/useClock";
import useTransit from "./useTransit";
import { getDayType } from "./utils/transitHelpers";
import {
    laneDepartures,
    getLaneState,
    formatCountdown,
    fillTemplate,
    STATION_X,
    EXIT_X,
} from "./utils/transitLane";
import {
    transitFit,
    transitOptions,
    headingFor,
    selectDirection,
    departuresAfter,
    railPosition,
} from "./transit.layout.mjs";
import { TransitShell, TransitGrid, Rail } from "./TransitStructure";

function Direction({ heading, text }) {
    const Icon = heading === "down" ? ArrowDown : ArrowUp;
    return (
        <span className="ct-direction" data-heading={heading} title={text}>
            <Icon size={16} aria-hidden="true" />
            <span>{text}</span>
        </span>
    );
}

function wait(seconds, t, precise, styled = false) {
    if (seconds == null) return "—";
    if (precise) return formatCountdown(seconds);
    const minutes = Math.ceil(seconds / 60);
    if (!minutes) return t.now;
    const template = minutes >= 60 ? t.inHourMin : t.inMin;
    const label = fillTemplate(template, { h: Math.floor(minutes / 60), m: minutes % 60, n: minutes });
    const prefix = template.match(/^[^{]+(?=\{)/)?.[0];
    return styled && prefix
        ? <><span className="ct-wait-prefix">{prefix}</span>{label.slice(prefix.length)}</>
        : label;
}

function Departure({ item, next, t, options, now, ja }) {
    const tomorrow = new Date(item.at).toDateString() !== now.toDateString();
    const name = item.dest ? fillTemplate(t.toDest, { dest: item.dest }) : item.line;
    const details = [tomorrow && t.tomorrow, item.multiLine && item.line, item.series]
        .filter(Boolean)
        .join(" · ");
    const service = t.types[item.type] ?? item.type;
    const countdown = wait(item.seconds, t, options.seconds);
    const label = [
        next && (ja ? "次の発車" : "Next departure"),
        item.displayTime,
        name,
        details,
        service,
        item.accessible && t.accessible,
        countdown,
    ]
        .filter(Boolean)
        .join(" · ");
    return (
        <div
            className="ct-entry"
            data-next={next || undefined}
            title={label}
            role="group"
            aria-label={label}
        >
            <b className="ct-time">{item.displayTime}</b>
            <span className="ct-destination">
                {name}
                {details && <small>{details}</small>}
            </span>
            <span className="ct-service" data-service={item.type}>
                {item.accessible && <Accessibility size={12} aria-label={t.accessible} />}
                {service}
            </span>
            <strong className="ct-wait">{wait(item.seconds, t, options.seconds, true)}</strong>
        </div>
    );
}

function Lane({ direction, heading, stop, now, options, t, Vehicle }) {
    const state = getLaneState(direction, stop.type, now);
    const { next, last, phase, vehicleX, vehicleOpacity, secondsToNext } = state;
    const position = railPosition(vehicleX, STATION_X, heading, EXIT_X);
    const vehicle = phase === "departed" ? last : next;
    const vehicleLabel =
        vehicle &&
        [t.types[vehicle.type] ?? vehicle.type, vehicle.series].filter(Boolean).join(" · ");
    const phaseText =
        phase === "atStation" && stop.type === "busStop"
            ? t.line.phase.atStop
            : t.line.phase[phase];
    const service = next ? t.types[next.type] ?? next.type : t.noService;
    const summary = next ? [next.displayTime, next.dest ?? next.line, service].filter(Boolean).join(" · ") : service;
    const stopped = phase === "atStation";
    return (
        <div className="ct-lane" data-heading={heading}>
            <Direction heading={heading} text={direction.label} />
            <Rail
                heading={heading}
                position={position}
                opacity={vehicleOpacity}
                label={stopped ? [vehicleLabel, phaseText].filter(Boolean).join(" · ") : vehicleLabel}
                stopped={stopped}
                marker={<Vehicle size={20} aria-hidden="true" />}
            />
            <span className="ct-summary" title={summary}>{service}</span>
            <strong className="ct-wait" title={phaseText}>
                {wait(secondsToNext, t, options.seconds, true)}
            </strong>
        </div>
    );
}

function Service({ module, stop, options, t, ja, status }) {
    const header = useHeaderCollapse(module);
    const now = useClock(options.seconds || options.line);
    const [paused, setPaused] = useState(false);
    const directions = stop.directions ?? [];
    const direction = selectDirection(directions, module.settings?.directionId);
    const Vehicle = stop.type === "busStop" ? BusFront : TrainFront;
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const schedule = useMemo(
        () => (direction && !options.line ? laneDepartures(direction, new Date(day)) : []),
        [day, direction, options.line],
    );
    const items = options.line
        ? directions
        : departuresAfter(schedule, now.getTime(), options.count);
    const source = JSON.stringify([
        stop.id,
        options.line ? "line" : "board",
        options.line ? null : direction?.id,
    ]);
    const fit = (w, h, n) => transitFit(options, w, h, n);
    return (
        <TransitShell
            header={header}
            options={options}
            title={
                <span className="ct-stop">
                    <Vehicle size={17} aria-hidden="true" />
                    <strong title={stop.name}>{module.settings?.title || stop.name}</strong>
                    <small>{t.dayTypes[getDayType(now)]}</small>
                </span>
            }
            context={
                options.line ? (
                    <span>
                        {directions.length > 1
                            ? ja
                                ? "各方面"
                                : "All directions"
                            : directions[0]?.label}
                    </span>
                ) : (
                    direction && (
                        <Direction
                            heading={headingFor(direction, directions.indexOf(direction))}
                            text={direction.label}
                        />
                    )
                )
            }
        >
            {status}
            {!items.length ? (
                <EmptyState
                    title={
                        !options.line && !direction && directions.length
                            ? ja
                                ? "選択した方面は利用できません"
                                : "Selected direction unavailable"
                            : t.noService
                    }
                />
            ) : (
                <ModulePager
                    source={source}
                    items={items}
                    itemId={(item) => (options.line ? item.id : item.pageId)}
                    settings={module.settings ?? {}}
                    paused={paused}
                    onPausedChange={setPaused}
                    measurePages={fit}
                >
                    {(visible, { start, width, height }) => {
                        const { columns } = fit(width, height, items.length);
                        return (
                            <TransitGrid
                                options={options}
                                columns={Math.min(columns, visible.length)}
                                first={start === 0}
                            >
                                {visible.map((item, i) =>
                                    options.line ? (
                                        <Lane
                                            key={item.id}
                                            direction={item}
                                            heading={headingFor(item, start + i)}
                                            stop={stop}
                                            now={now}
                                            t={t}
                                            options={options}
                                            Vehicle={Vehicle}
                                        />
                                    ) : (
                                        <Departure
                                            key={item.pageId}
                                            item={item}
                                            next={start + i === 0}
                                            options={options}
                                            t={t}
                                            now={now}
                                            ja={ja}
                                        />
                                    ),
                                )}
                            </TransitGrid>
                        );
                    }}
                </ModulePager>
            )}
        </TransitShell>
    );
}

export default function TransitModule({ module }) {
    const t = useLanguage().modules.transit;
    const { settings } = useSettings();
    const query = useTransit(module.settings?.stopId);
    if (query.denied) return <QueryStatus denied retry={query.reload} />;
    if (query.isLoading) return <Skeleton height="100%" />;
    if (query.error)
        return (
            <ErrorState
                title={t.status.errorTitle}
                retryLabel={t.status.retry}
                onRetry={query.reload}
            >
                {query.error}
            </ErrorState>
        );
    if (!query.stop)
        return (
            <EmptyState
                title={
                    query.stopMissing
                        ? t.stopMissing
                        : query.offline
                          ? settings?.preferences?.language === "ja"
                              ? "オフライン"
                              : "Offline"
                          : query.stops.length
                            ? t.selectStop
                            : t.noStops
                }
            />
        );
    return (
        <Service
            module={module}
            stop={query.stop}
            options={transitOptions(module.settings ?? {})}
            t={t}
            ja={settings?.preferences?.language === "ja"}
            status={
                <QueryStatus
                    stale={query.stale}
                    offline={query.offline}
                    updatedAt={query.updatedAt}
                />
            }
        />
    );
}
