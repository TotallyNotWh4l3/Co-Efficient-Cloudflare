// ===================================================
// ファイル名: useUserIcon.js
// 概要: 自分のアイコンを読み込む。ログイントークンが必要なため blob として取得する。
// ===================================================

import { useEffect, useState } from "react";
import API from "../../shared/api/apiClient";

export function useUserIcon(user) {
    const id = user?.id;
    const version = user?.icon;
    const [loaded, setLoaded] = useState(null); // { version, url }

    useEffect(() => {
        if (!version) return undefined;

        let url = null;
        let cancelled = false;

        API.get(`/users/${id}/icon`, { responseType: "blob", params: { v: version } })
            .then(({ data }) => {
                if (cancelled) return;
                url = URL.createObjectURL(data);
                setLoaded({ version, url });
            })
            .catch(() => {});

        return () => {
            cancelled = true;
            if (url) URL.revokeObjectURL(url);
        };
    }, [id, version]);

    return version && loaded?.version === version ? loaded.url : null;
}
