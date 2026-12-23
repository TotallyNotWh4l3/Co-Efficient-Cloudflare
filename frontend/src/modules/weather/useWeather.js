import { getWeather } from "./weatherApi";
import { useModuleQuery } from "../../shared/query/useModuleQuery";

export default function useWeather(locationId, enabled = true) {
    const result = useModuleQuery("weather", [locationId ?? null], signal => getWeather(locationId, signal), enabled);
    return { ...result, weather: result.data ?? null, refresh: result.reload };
}
