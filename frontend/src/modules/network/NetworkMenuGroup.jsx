// ===================================================
// ファイル名: NetworkMenuGroup.jsx
// 概要: アカウントメニュー内のネットワーク切り替え
//       メニューを開いたときだけ一覧を取得する。所属が1つだけなら何も表示しない。
// ===================================================

import { useEffect, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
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

    const handleSelect = (event, id) => {
        // Keep the menu open until the switch is done; a successful switch remounts the app.
        event.preventDefault();
        if (id === user.networkId) return;

        setFailed(false);
        switchNetwork(id).catch(() => setFailed(true));
    };

    return (
        <>
            <DropdownMenu.Label className="network-menu__label">{copy.label}</DropdownMenu.Label>

            <DropdownMenu.RadioGroup value={String(user.networkId)}>
                {networks.map((network) => (
                    <DropdownMenu.RadioItem
                        key={network.id}
                        value={String(network.id)}
                        className={`sidebar__identity-menu-item network-menu__item${
                            network.parentId ? " network-menu__item--sub" : ""
                        }`}
                        onSelect={(event) => handleSelect(event, network.id)}
                    >
                        <span className="network-menu__check">
                            <DropdownMenu.ItemIndicator>
                                <Check size={14} />
                            </DropdownMenu.ItemIndicator>
                        </span>
                        <span className="network-menu__name">{network.name}</span>
                        <span className="network-menu__role">
                            {roleLabels[network.role] ?? network.role}
                        </span>
                    </DropdownMenu.RadioItem>
                ))}
            </DropdownMenu.RadioGroup>

            {failed && (
                <p className="network-menu__error" role="alert">
                    {copy.switchFailed}
                </p>
            )}

            <DropdownMenu.Separator className="network-menu__separator" />
        </>
    );
}
