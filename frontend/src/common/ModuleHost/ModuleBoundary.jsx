import { Component } from "react";
import { useSettings } from "../../modules/settings/useSettings";
import { ErrorState } from "../ui/StateMessage";

function ModuleProblem({ module, failed = false }) {
    const { settings } = useSettings();
    const japanese = settings?.preferences?.language === "ja";
    const title = failed
        ? (japanese ? "モジュールを読み込めませんでした" : "Could not load module")
        : (japanese ? "未対応のモジュール" : "Unsupported module");
    return <ErrorState title={title}>{String(module.type)} · {String(module.id)}</ErrorState>;
}

// A failed feature chunk or render must leave sibling instances usable.
export default class ModuleBoundary extends Component {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        return this.state.failed ? <ModuleProblem module={this.props.module} failed /> : this.props.children;
    }
}

export function UnsupportedModule({ module }) {
    return <ModuleProblem module={module} />;
}
