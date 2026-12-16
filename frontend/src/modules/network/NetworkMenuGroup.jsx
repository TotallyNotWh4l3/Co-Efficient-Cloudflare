// ===================================================
// ファイル名: NetworkMenuGroup.jsx
// 概要: アカウントメニュー内のネットワーク切り替え
//       メニューを開いたときだけ一覧を取得する。所属が1つだけなら何も表示しない。
// ===================================================

import { useEffect, useState } from "react";
import { MenuRadioGroup, MenuRadioItem, MenuItemIndicator, MenuSeparator } from "../../common/ui/Menu";
import { Check } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";
import { getNetworks } from "./networkService";
import "./network-menu.css";

export default function NetworkMenuGroup() {
    const { user, switchNetwork } = useAuth();
    const lang = useLanguage();
    const copy = lang.network ?? {};
    const roleLabels = lang.settings?.users?.roles ?? {};

    const [networks, setNetworks] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;

        getNetworks()
            .then((list) => alive && setNetworks(list))
            .catch(() => alive && setNetworks([]));

        return () => {
            alive = false;
        };
    }, []);

    if (!networks || networks.length < 2) return null;

    // Keep a subnetwork selectable even when its parent isn't available.
    const visibleIds = new Set(networks.map(n => n.id));
    const ordered = networks
        .filter(n => !visibleIds.has(n.parentId))
        .flatMap(parent => [parent, ...networks.filter(n => n.parentId === parent.id)]);

    // Items keep the menu open; a successful switch remounts the app.
    const handleSelect = (value) => {
        const id = networks.find((n) => String(n.id) === value).id;
        if (id === user.networkId) return;

        setFailed(false);
        switchNetwork(id).catch(() => setFailed(true));
    };

    return (
        <>
            <div className="network-menu__label">{copy.label}</div>

            <MenuRadioGroup
                value={String(user.networkId)}
                onValueChange={(e) => handleSelect(e.value)}
            >
                {ordered.map((network) => (
                    <MenuRadioItem
                        key={network.id}
                        value={String(network.id)}
                        className={`sidebar__identity-menu-item network-menu__item${
                            visibleIds.has(network.parentId) ? " network-menu__item--sub" : ""
                        }`}
                        closeOnSelect={false}
                    >
                        <span className="network-menu__check">
                            <MenuItemIndicator>
                                <Check size={14} />
                            </MenuItemIndicator>
                        </span>
                        <span className="network-menu__name">{network.name}</span>
                        <span className="network-menu__role">
                            {roleLabels[network.role] ?? network.role}
                        </span>
                    </MenuRadioItem>
                ))}
            </MenuRadioGroup>

            {failed && (
                <p className="network-menu__error" role="alert">
                    {copy.switchFailed}
                </p>
            )}

            <MenuSeparator className="network-menu__separator" />
        </>
    );
}
