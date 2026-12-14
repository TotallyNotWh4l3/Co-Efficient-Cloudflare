import { Toaster as ArkToaster, Toast } from "@ark-ui/react/toast";
import { X } from "lucide-react";
import { toaster } from "./toast";
import { useLanguage } from "../../modules/settings/useLanguage";
import "./toast.css";

/** Mount once, in App. */
export default function Toaster() {
    const { common } = useLanguage();

    return (
        <ArkToaster toaster={toaster}>
            {(t) => (
                <Toast.Root key={t.id} className={`ui-toast ui-toast--${t.type ?? "info"}`}>
                    <Toast.Title className="ui-toast__title">{t.title}</Toast.Title>
                    {t.description && (
                        <Toast.Description className="ui-toast__text">{t.description}</Toast.Description>
                    )}
                    <Toast.CloseTrigger className="ui-toast__close" aria-label={common.close}>
                        <X size={16} />
                    </Toast.CloseTrigger>
                </Toast.Root>
            )}
        </ArkToaster>
    );
}
