import { useCallback, useMemo, useRef } from "react";
import { useModuleQuery, useInvalidate } from "../../shared/query/useModuleQuery";
import { useLanguage } from "../settings/useLanguage";
import { useSettings } from "../settings/useSettings";
import locationService from "./locationService";

const empty = [];
export function useLocation() {
    const lang = useLanguage();
    const langRef = useRef(lang);
    langRef.current = lang;
    const { settings, loading: settingsLoading } = useSettings();
    const query = useModuleQuery("locations", [], signal => locationService.getAll(signal));
    const locations = Array.isArray(query.data) ? query.data : empty;
    const invalidate = useInvalidate();

    const currentLocation = useMemo(() => {
        if (!settings) return null;
        return locations.find((l) => l.id === settings.preferences.locationId) ?? null;
    }, [locations, settings]);

    const locationOptions = useMemo(
        () => locations.map((l) => ({ id: l.id, label: l.name })),
        [locations],
    );

    const requestCurrentLocation = useCallback(() => {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error(langRef.current.errors.geolocationUnsupported));
                return;
            }
            navigator.geolocation.getCurrentPosition(
                ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
                reject,
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
            );
        });
    }, []);

    const createLocation = useCallback(async payload => {
        const created = await locationService.create(payload);
        await invalidate("locations");
        return created;
    }, [invalidate]);
    const updateLocation = useCallback(async (id, updates) => {
        const updated = await locationService.update(id, updates);
        await invalidate("locations", "weather");
        return updated;
    }, [invalidate]);
    const deleteLocation = useCallback(async id => {
        await locationService.remove(id);
        await invalidate("locations", "weather");
    }, [invalidate]);

    return {
        ...query, loading: query.loading || settingsLoading,
        error: query.data ? null : query.error?.message,
        locations, currentLocation, locationOptions, requestCurrentLocation,
        createLocation, updateLocation, deleteLocation,
    };
}
