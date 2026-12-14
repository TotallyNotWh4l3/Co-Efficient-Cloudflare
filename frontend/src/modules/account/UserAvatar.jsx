// ===================================================
// ファイル名: UserAvatar.jsx
// 概要: ユーザーアイコン。アイコンはトークンが必要なので blob として取得して表示する。
//       アイコンが無い・取得できない場合は人型アイコンを表示する。
// ===================================================

import { useEffect, useState } from "react";
import { User } from "lucide-react";

import { fetchIconBlob } from "./accountService";

// user: { id, icon } where `icon` is a version string (changes when the image changes) or null.
export default function UserAvatar({ user, size = 18, className = "" }) {
    const [src, setSrc] = useState(null);
    const hasIcon = Boolean(user?.icon) && user?.kind !== "guest" && user?.kind !== "display";

    useEffect(() => {
        if (!hasIcon) return undefined;

        let cancelled = false;
        let url = null;

        fetchIconBlob(user.id)
            .then((blob) => {
                if (cancelled) return;
                url = URL.createObjectURL(blob);
                setSrc(url);
            })
            .catch(() => !cancelled && setSrc(null));

        return () => {
            cancelled = true;
            if (url) URL.revokeObjectURL(url);
        };
    }, [hasIcon, user?.id, user?.icon]);

    if (hasIcon && src) {
        return (
            <img
                className={`user-avatar ${className}`}
                src={src}
                alt=""
                width={size}
                height={size}
                style={{ borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
            />
        );
    }

    return <User size={size} className={className} />;
}
