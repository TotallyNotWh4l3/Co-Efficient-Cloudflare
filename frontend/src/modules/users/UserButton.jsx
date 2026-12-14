
// ===================================================
// ファイル名: UserButton.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: ユーザーボタンコンポーネント
// ===================================================

import Menu, { MenuItem, MenuSeparator } from "../../common/ui/Menu";
import { LogIn, LogOut, ChevronDown } from "lucide-react";
import UserAvatar from "../account/UserAvatar";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";
import "./user-button.css";

export default function UserButton() {
    const { user, logout } = useAuth();
    const lang = useLanguage();

    const isLoggedIn = user !== null;

    return (
        <Menu
            className="user-button__content"
            trigger={
                <button className="user-button">
                    <UserAvatar user={user} size={18} />

                    <span className="user-button__username">
                        {isLoggedIn ? user.username : lang.userMenu.guest}
                    </span>

                    <ChevronDown size={16} />
                </button>
            }
        >
                    <div className="user-button__label">
                        {lang.userMenu.account}
                    </div>

                    {!isLoggedIn && (
                        <MenuItem value="login" className="user-button__item">
                            <LogIn size={16} />
                            {lang.sidebar.login}
                        </MenuItem>
                    )}

                    {isLoggedIn && (
                        <>
                            <MenuSeparator className="user-button__separator" />

                            <MenuItem value="logout" className="user-button__item" onSelect={logout}>
                                <LogOut size={16} />
                                {lang.sidebar.logout}
                            </MenuItem>
                        </>
                    )}
        </Menu>
    );
}
