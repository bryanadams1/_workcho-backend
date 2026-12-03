/*
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";

const links = [
    { name: "Overview", path: "/admin", icon: "▦", end: true },
    { name: "Employees", path: "/admin/employees", icon: "♙" },
    { name: "Weekly Menu", path: "/admin/menu", icon: "☷" },
    { name: "Orders", path: "/admin/orders", icon: "▤" },
    { name: "Reports", path: "/admin/reports", icon: "▥" },
    { name: "Audit Logs", path: "/admin/audit", icon: "◷" },
];

export default function Sidebar() {
    const [isOpen, setIsOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    const navigate = useNavigate();

    function closeSidebar() {
        setIsOpen(false);
    }

    async function handleLogout() {
        if (loggingOut) return;

        const confirmed = window.confirm(
            "Are you sure you want to log out of WorkCho?"
        );

        if (!confirmed) return;

        try {
            setLoggingOut(true);

            await apiRequest("/auth/logout", {
                method: "POST",
            });

            closeSidebar();
            navigate("/login", { replace: true });
        } catch (error) {
            console.error("Logout failed:", error);
            window.alert(error.message || "Could not log out. Please try again.");
        } finally {
            setLoggingOut(false);
        }
    }

    return (
        <>
            <button
                type="button"
                className="mobile-menu-button"
                onClick={() => setIsOpen(!isOpen)}
                aria-label={isOpen ? "Close navigation" : "Open navigation"}
                aria-expanded={isOpen}
            >
                {isOpen ? "✕" : "☰"}
            </button>

            {isOpen && (
                <button
                    type="button"
                    className="sidebar-overlay"
                    onClick={closeSidebar}
                    aria-label="Close navigation"
                />
            )}

            <aside
                className={`workcho-sidebar ${isOpen ? "mobile-open" : ""}`}
            >
                <div className="sidebar-brand">
                    <div className="brand-icon">W</div>

                    <div className="brand-text">
                        <h4>WorkCho</h4>
                        <small>ADMINISTRATION</small>
                    </div>
                </div>

                <div className="sidebar-section">WORKSPACE</div>

                <nav className="sidebar-nav">
                    {links.map(link => (
                        <NavLink
                            key={link.path}
                            to={link.path}
                            end={link.end}
                            onClick={closeSidebar}
                            className={({ isActive }) =>
                                `sidebar-link ${isActive ? "active" : ""}`
                            }
                        >
                            <span className="sidebar-icon">
                                {link.icon}
                            </span>

                            <span>{link.name}</span>
                        </NavLink>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <div className="sidebar-footer-line" />

                    <small>WORKCHO MANAGEMENT</small>
                    <p></p>
                    <span className="sidebar-version">
                        Administration Portal
                    </span>

        
                </div>
            </aside>
        </>
    );
}
*/