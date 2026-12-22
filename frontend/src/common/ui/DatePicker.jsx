import { DatePicker as Ark, parseDate } from "@ark-ui/react/date-picker";
import ControlPopup from "./ControlPopup";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import Button from "./Button";
import { useField } from "./useField";
import { useLanguage } from "../../modules/settings/useLanguage";
import { useSettings } from "../../modules/settings/useSettings";
import "./date-picker.css";

const pad = (n) => String(n).padStart(2, "0");
const LOCALES = { en: "en-US", ja: "ja-JP" };

/** 'YYYY-MM-DD' -> Ark date, or undefined when empty or not a real date. */
function toDate(text) {
    if (!text) return undefined;
    try {
        return parseDate(text);
    } catch {
        return undefined;
    }
}

/** Typed text -> Ark date. Accepts full-width digits and - . / separators; the format of the saved value stays YYYY/MM/DD. */
function parseTyped(text) {
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text.normalize("NFKC").trim().replace(/[/.]/g, "-"));
    return match ? toDate(`${match[1]}-${pad(match[2])}-${pad(match[3])}`) : undefined;
}

const format = (date) => `${date.year}/${pad(date.month)}/${pad(date.day)}`;

function todayDate() {
    const now = new Date();
    return parseDate(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
}

function ViewHeader({ copy }) {
    return (
        <Ark.ViewControl className="ui-date__nav">
            <Ark.PrevTrigger className="ui-date__nav-button" aria-label={copy.prevMonth}>
                <ChevronLeft size={16} />
            </Ark.PrevTrigger>
            <Ark.ViewTrigger className="ui-date__view-button">
                <Ark.RangeText />
            </Ark.ViewTrigger>
            <Ark.NextTrigger className="ui-date__nav-button" aria-label={copy.nextMonth}>
                <ChevronRight size={16} />
            </Ark.NextTrigger>
        </Ark.ViewControl>
    );
}

/**
 * Date input: type the date or pick it in the calendar. Sundays first.
 * value / min / max: 'YYYY-MM-DD' (the API format) or ''. onChange receives a string, not an event,
 * and only fires for a complete, real, in-range date (or "" when cleared).
 */
export default function DatePicker({ value, onChange, onValueChange, min, max, disabled, className = "" }) {
    const copy = useLanguage().picker;
    const { settings } = useSettings();
    const field = useField();
    const locale = LOCALES[settings?.preferences?.language] ?? LOCALES.en;
    const current = toDate(value);

    return (
        <Ark.Root
            className={`ui-date ${className}`}
            locale={locale}
            startOfWeek={0}
            value={current ? [current] : []}
            min={toDate(min)}
            max={toDate(max)}
            format={format}
            parse={(text) => parseTyped(text)}
            disabled={disabled}
            ids={field ? { input: () => field.id } : undefined}
            positioning={{ placement: "bottom-start", strategy: "fixed", hideWhenDetached: true }}
            onValueChange={(e) => (onValueChange ?? onChange)?.(e.value[0] ? e.value[0].toString() : "")}
        >
            <Ark.Control className="ui-date__control">
                <Ark.Input
                    className="ui-input ui-date__input"
                    placeholder="YYYY/MM/DD"
                    inputMode="numeric"
                    autoComplete="off"
                    required={field?.required || undefined}
                    aria-invalid={field?.invalid || undefined}
                    aria-describedby={field?.describedBy}
                />
                <Ark.Trigger className="ui-date__toggle" aria-label={copy.openCalendar}>
                    <CalendarDays size={18} />
                </Ark.Trigger>
            </Ark.Control>
            <ControlPopup>
                <Ark.Positioner className="ui-date__positioner">
                    <Ark.Content className="ui-date__content" aria-label={copy.chooseDate}>
                        <Ark.Context>
                            {(api) => (
                                <>
                                    <Ark.View view="day">
                                        <ViewHeader copy={copy} />
                                        <Ark.Table className="ui-date__table">
                                            <Ark.TableHead>
                                                <Ark.TableRow>
                                                    {api.weekDays.map((day, i) => (
                                                        <Ark.TableHeader key={i} className="ui-date__weekday">
                                                            {day.narrow}
                                                        </Ark.TableHeader>
                                                    ))}
                                                </Ark.TableRow>
                                            </Ark.TableHead>
                                            <Ark.TableBody>
                                                {api.weeks.map((week, i) => (
                                                    <Ark.TableRow key={i}>
                                                        {week.map((day, j) => (
                                                            <Ark.TableCell key={j} value={day}>
                                                                <Ark.TableCellTrigger className="ui-date__cell">
                                                                    {day.day}
                                                                </Ark.TableCellTrigger>
                                                            </Ark.TableCell>
                                                        ))}
                                                    </Ark.TableRow>
                                                ))}
                                            </Ark.TableBody>
                                        </Ark.Table>
                                    </Ark.View>

                                    <Ark.View view="month">
                                        <ViewHeader copy={copy} />
                                        <Ark.Table className="ui-date__table">
                                            <Ark.TableBody>
                                                {api.getMonthsGrid({ columns: 4, format: "short" }).map((months, i) => (
                                                    <Ark.TableRow key={i}>
                                                        {months.map((month, j) => (
                                                            <Ark.TableCell key={j} value={month.value}>
                                                                <Ark.TableCellTrigger className="ui-date__cell">
                                                                    {month.label}
                                                                </Ark.TableCellTrigger>
                                                            </Ark.TableCell>
                                                        ))}
                                                    </Ark.TableRow>
                                                ))}
                                            </Ark.TableBody>
                                        </Ark.Table>
                                    </Ark.View>

                                    <Ark.View view="year">
                                        <ViewHeader copy={copy} />
                                        <Ark.Table className="ui-date__table">
                                            <Ark.TableBody>
                                                {api.getYearsGrid({ columns: 4 }).map((years, i) => (
                                                    <Ark.TableRow key={i}>
                                                        {years.map((year, j) => (
                                                            <Ark.TableCell key={j} value={year.value}>
                                                                <Ark.TableCellTrigger className="ui-date__cell">
                                                                    {year.label}
                                                                </Ark.TableCellTrigger>
                                                            </Ark.TableCell>
                                                        ))}
                                                    </Ark.TableRow>
                                                ))}
                                            </Ark.TableBody>
                                        </Ark.Table>
                                    </Ark.View>

                                    <div className="ui-date__footer">
                                        <Button type="button" variant="secondary" onClick={() => api.clearValue()}>
                                            {copy.clear}
                                        </Button>
                                        <Button type="button" variant="secondary" onClick={() => api.setValue([todayDate()])}>
                                            {copy.today}
                                        </Button>
                                    </div>
                                </>
                            )}
                        </Ark.Context>
                    </Ark.Content>
                </Ark.Positioner>
            </ControlPopup>
        </Ark.Root>
    );
}
