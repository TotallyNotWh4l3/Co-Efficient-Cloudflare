import Dialog from "./Dialog";

/** Side panel for long content. Mounted only while open, like Dialog. */
export default function Drawer({ children, title, ...props }) {
    return (
        <Dialog {...props} title={title} presentation="drawer">
            {children}
        </Dialog>
    );
}
