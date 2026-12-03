
import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

const links = [
    { name: "Overview", path: "/admin", icon: "▦", end: true },
    { name: "Employees", path: "/admin/employees", icon: "♙" },
    { name: "Weekly Menu", path: "/admin/menu", icon: "☷" },
    { name: "Orders", path: "/admin/orders", icon: "▤" },
    { name: "Reports", path: "/admin/reports", icon: "▧" },
    { name: "Audit Logs", path: "/admin/audit", icon: "◷" },
];

function formatNotificationDate(value) {
    if (!value) return "";

    const date = new Date(
        /Z$|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`
    );

    if (Number.isNaN(date.getTime())) return "";

    return (
        date.toLocaleString("en-GB", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "UTC",
        }) + " GMT"
    );
}

function getProfileValue(...values) {
    return (
        values.find(
            value =>
                value !== undefined &&
                value !== null &&
                String(value).trim()
        ) || "Not provided"
    );
}

export default function AdminLayout() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [isOpen, setIsOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notificationLoading, setNotificationLoading] = useState(false);
    const [notificationError, setNotificationError] = useState("");
    const [notificationActionLoading, setNotificationActionLoading] =
        useState(false);

    const soundPlayedRef = useRef(false);
    const soundPendingRef = useRef(false);
    const initialLoadRef = useRef(false);

    const administrator =
        user?.fullName ||
        user?.employeeName ||
        user?.username ||
        user?.employeeId ||
        "Administrator";

    const initial = administrator.charAt(0).toUpperCase();

    const profileDetails = [
        {
            label: "Full Name",
            value: getProfileValue(user?.fullName, user?.employeeName),
        },
        {
            label: "Employee ID",
            value: getProfileValue(user?.employeeId),
        },
        {
            label: "Company Email",
            value: getProfileValue(user?.email, user?.companyEmail),
        },
        {
            label: "Department",
            value: getProfileValue(user?.department),
        },
        {
            label: "Account Role",
            value: getProfileValue(
                user?.role,
                user?.userRole,
                user?.authorities?.[0]?.authority
            ),
        },
    ];

    function closeSidebar() {
        setIsOpen(false);
    }

    function closeProfile() {
        setProfileOpen(false);
    }

    useEffect(() => {
        if (!profileOpen) return;

        function handleEscape(event) {
            if (event.key === "Escape") {
                closeProfile();
            }
        }

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("keydown", handleEscape);
        };
    }, [profileOpen]);

    async function handleLogout() {
        try {
            await logout();
        } catch (error) {
            console.error("Logout failed:", error);
        } finally {
            navigate("/login", { replace: true });
        }
    }

    const playNotificationSound = useCallback(async () => {
        if (soundPlayedRef.current) return true;

        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return false;

        let audioContext;

        try {
            audioContext = new AudioContextClass();

            if (audioContext.state === "suspended") {
                await audioContext.resume();
            }

            const oscillator = audioContext.createOscillator();
            const gain = audioContext.createGain();

            const startTime = audioContext.currentTime;

            oscillator.type = "sine";
            oscillator.frequency.setValueAtTime(880, startTime);
            oscillator.frequency.setValueAtTime(1174, startTime + 0.13);

            gain.gain.setValueAtTime(0.0001, startTime);
            gain.gain.exponentialRampToValueAtTime(
                0.12,
                startTime + 0.025
            );
            gain.gain.setValueAtTime(0.12, startTime + 0.17);
            gain.gain.exponentialRampToValueAtTime(
                0.0001,
                startTime + 0.3
            );

            oscillator.connect(gain);
            gain.connect(audioContext.destination);

            oscillator.start(startTime);
            oscillator.stop(startTime + 0.31);

            soundPlayedRef.current = true;
            soundPendingRef.current = false;

            oscillator.onended = () => {
                audioContext.close().catch(() => {});
            };

            return true;
        } catch (error) {
            console.info("Notification sound is waiting for interaction.");

            if (audioContext) {
                audioContext.close().catch(() => {});
            }

            return false;
        }
    }, []);

    const loadNotifications = useCallback(
        async (showLoading = false, playSoundOnLogin = false) => {
            try {
                if (showLoading) {
                    setNotificationLoading(true);
                }

                setNotificationError("");

                const [notificationData, countData] = await Promise.all([
                    apiRequest("/notifications"),
                    apiRequest("/notifications/unread-count"),
                ]);

                const loadedNotifications = Array.isArray(notificationData)
                    ? notificationData
                    : [];

                const unread = Number(countData) || 0;

                setNotifications(loadedNotifications);
                setUnreadCount(unread);

                if (
                    playSoundOnLogin &&
                    unread > 0 &&
                    !soundPlayedRef.current
                ) {
                    const played = await playNotificationSound();

                    if (!played) {
                        soundPendingRef.current = true;
                    }
                }
            } catch (error) {
                console.error("Could not load notifications:", error);
                setNotificationError("Could not load notifications.");
            } finally {
                if (showLoading) {
                    setNotificationLoading(false);
                }
            }
        },
        [playNotificationSound]
    );

    useEffect(() => {
        if (!initialLoadRef.current) {
            initialLoadRef.current = true;
            loadNotifications(true, true);
        }

        const interval = setInterval(() => {
            loadNotifications();
        }, 30000);

        return () => clearInterval(interval);
    }, [loadNotifications]);

    useEffect(() => {
        async function handleFirstInteraction() {
            if (!soundPendingRef.current || soundPlayedRef.current) return;

            await playNotificationSound();
        }

        document.addEventListener("pointerdown", handleFirstInteraction);
        document.addEventListener("keydown", handleFirstInteraction);

        return () => {
            document.removeEventListener("pointerdown", handleFirstInteraction);
            document.removeEventListener("keydown", handleFirstInteraction);
        };
    }, [playNotificationSound]);

    async function handleNotificationClick(notification) {
        if (notificationActionLoading) return;

        try {
            setNotificationActionLoading(true);

            if (!notification.read) {
                await apiRequest(
                    `/notifications/${notification.id}/read`,
                    { method: "PUT" }
                );

                setNotifications(previous =>
                    previous.map(item =>
                        item.id === notification.id
                            ? { ...item, read: true }
                            : item
                    )
                );

                setUnreadCount(previous => Math.max(0, previous - 1));
            }

            setNotificationsOpen(false);

            const destination =
                typeof notification.targetUrl === "string" &&
                notification.targetUrl.startsWith("/") &&
                !notification.targetUrl.startsWith("//")
                    ? notification.targetUrl
                    : "/admin";

            navigate(destination);
        } catch (error) {
            console.error("Could not open notification:", error);
            setNotificationError("Could not open this notification.");
            await loadNotifications();
        } finally {
            setNotificationActionLoading(false);
        }
    }

    async function handleMarkAllAsRead() {
        if (unreadCount === 0 || notificationActionLoading) return;

        try {
            setNotificationActionLoading(true);

            await apiRequest("/notifications/read-all", {
                method: "PUT",
            });

            setNotifications(previous =>
                previous.map(item => ({
                    ...item,
                    read: true,
                }))
            );

            setUnreadCount(0);
        } catch (error) {
            console.error("Could not mark notifications as read:", error);
            setNotificationError("Could not update notifications.");
        } finally {
            setNotificationActionLoading(false);
        }
    }

    return (
        <div className="admin-layout">
            <style>{`
                .admin-notification-wrapper {
                    position: relative;
                }

                .admin-notification-button {
                    position: relative;
                    width: 44px;
                    height: 44px;
                    border: 1px solid #e7ebf1;
                    border-radius: 12px;
                    background: #fff;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    transition: background .2s, border-color .2s;
                }

                .admin-notification-button:hover {
                    background: #f5f7fa;
                    border-color: #cbd5e1;
                }

                .admin-bell-avatar {
                    width: 36px;
                    height: 36px;
                    flex-shrink: 0;
                    display: grid;
                    place-items: center;
                    border-radius: 11px;
                    background: #fff1e9;
                    font-size: 19px;
                }

                .admin-notification-button .admin-bell-avatar {
                    width: auto;
                    height: auto;
                    background: transparent;
                    font-size: 22px;
                }

                .admin-notification-count {
                    position: absolute;
                    top: -6px;
                    right: -6px;
                    min-width: 19px;
                    height: 19px;
                    padding: 0 5px;
                    border-radius: 20px;
                    background: #e34d4d;
                    color: white;
                    font-size: 10px;
                    font-weight: 800;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 2px solid white;
                }

                .admin-notification-dropdown {
                    position: absolute;
                    top: calc(100% + 12px);
                    right: 0;
                    width: min(370px, calc(100vw - 30px));
                    background: white;
                    border: 1px solid #e8ebf0;
                    border-radius: 14px;
                    box-shadow: 0 12px 35px rgba(20, 35, 60, .14);
                    z-index: 1100;
                    overflow: hidden;
                }

                .admin-notification-header {
                    padding: 15px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    border-bottom: 1px solid #edf0f4;
                }

                .admin-notification-header strong {
                    font-size: 14px;
                    color: #172033;
                }

                .admin-notification-list {
                    max-height: 390px;
                    overflow-y: auto;
                }

                .admin-notification-item {
                    width: 100%;
                    border: 0;
                    border-bottom: 1px solid #f0f2f5;
                    background: white;
                    padding: 13px 15px;
                    text-align: left;
                    display: flex;
                    align-items: flex-start;
                    gap: 11px;
                    cursor: pointer;
                }

                .admin-notification-item:hover {
                    background: #f7f9fc;
                }

                .admin-notification-item.unread {
                    background: #f0f6ff;
                }

                .admin-notification-item.unread:hover {
                    background: #e8f1ff;
                }

                .admin-notification-item-content {
                    min-width: 0;
                    flex: 1;
                }

                .admin-notification-item strong {
                    display: block;
                    color: #26364d;
                    font-size: 13px;
                    margin-bottom: 5px;
                }

                .admin-notification-item p {
                    color: #68768a;
                    font-size: 12px;
                    margin: 0 0 7px;
                    line-height: 1.5;
                }

                .admin-notification-item small {
                    color: #929cac;
                    font-size: 10px;
                }

                .admin-notification-empty {
                    padding: 30px 15px;
                    text-align: center;
                    color: #8792a2;
                    font-size: 13px;
                }

                .admin-notification-empty .admin-bell-avatar {
                    margin: 0 auto 10px;
                }

                .admin-notification-footer {
                    padding: 11px 15px;
                    border-top: 1px solid #edf0f4;
                    text-align: center;
                }

                .admin-notification-footer button {
                    border: 0;
                    background: transparent;
                    color: #315b91;
                    font-size: 12px;
                    font-weight: 700;
                }

                .admin-notification-footer button:disabled {
                    opacity: .5;
                    cursor: not-allowed;
                }

                .admin-notification-error {
                    padding: 10px 15px;
                    color: #b91c1c;
                    background: #fef2f2;
                    font-size: 12px;
                }

                .admin-profile-trigger {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 5px 9px 5px 5px;
                    border: 1px solid transparent;
                    border-radius: 12px;
                    background: transparent;
                    text-align: left;
                    cursor: pointer;
                    transition: background .2s, border-color .2s;
                }

                .admin-profile-trigger:hover {
                    background: #f5f7fa;
                    border-color: #e7ebf1;
                }

                .admin-profile-trigger:focus-visible {
                    outline: 3px solid rgba(49, 91, 145, .25);
                }

                .admin-profile-trigger .admin-avatar {
                    flex-shrink: 0;
                }

                .admin-profile-modal-backdrop {
                    position: fixed;
                    inset: 0;
                    z-index: 2000;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 18px;
                    background: rgba(15, 23, 42, .55);
                    backdrop-filter: blur(3px);
                }

                .admin-profile-modal {
                    width: min(480px, 100%);
                    max-height: min(90vh, 700px);
                    overflow-y: auto;
                    background: #fff;
                    border-radius: 18px;
                    box-shadow: 0 24px 70px rgba(15, 23, 42, .25);
                    animation: adminProfileAppear .18s ease-out;
                }

                @keyframes adminProfileAppear {
                    from {
                        opacity: 0;
                        transform: translateY(8px) scale(.99);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }

                .admin-profile-modal-header {
                    display: flex;
                    align-items: flex-start;
                    justify-content: space-between;
                    gap: 15px;
                    padding: 22px 24px;
                    border-bottom: 1px solid #edf0f4;
                }

                .admin-profile-heading {
                    display: flex;
                    align-items: center;
                    gap: 13px;
                    min-width: 0;
                }

                .admin-profile-large-avatar {
                    width: 52px;
                    height: 52px;
                    flex-shrink: 0;
                    display: grid;
                    place-items: center;
                    border-radius: 15px;
                    background: #eaf1fb;
                    color: #244c7c;
                    font-size: 21px;
                    font-weight: 800;
                }

                .admin-profile-modal-header h5 {
                    margin: 0 0 5px;
                    color: #172033;
                    font-size: 17px;
                    font-weight: 750;
                }

                .admin-profile-modal-header p {
                    margin: 0;
                    color: #7a8798;
                    font-size: 12px;
                }

                .admin-profile-close {
                    width: 34px;
                    height: 34px;
                    flex-shrink: 0;
                    border: 0;
                    border-radius: 9px;
                    background: #f1f4f8;
                    color: #536174;
                    font-size: 19px;
                    cursor: pointer;
                }

                .admin-profile-close:hover {
                    background: #e5eaf1;
                }

                .admin-profile-body {
                    padding: 21px 24px 24px;
                }

                .admin-profile-section-label {
                    margin: 0 0 13px;
                    color: #929cac;
                    font-size: 10px;
                    font-weight: 800;
                    letter-spacing: 1px;
                    text-transform: uppercase;
                }

                .admin-profile-detail {
                    display: flex;
                    align-items: center;
                    padding: 13px 0;
                    border-bottom: 1px solid #f0f2f5;
                }

                .admin-profile-detail:last-child {
                    border-bottom: 0;
                }

                .admin-profile-detail-content {
                    min-width: 0;
                    flex: 1;
                }

                .admin-profile-detail-content small {
                    display: block;
                    margin-bottom: 4px;
                    color: #8a96a6;
                    font-size: 11px;
                }

                .admin-profile-detail-content strong {
                    display: block;
                    overflow-wrap: anywhere;
                    color: #253247;
                    font-size: 13px;
                    font-weight: 650;
                }

                .admin-profile-modal-footer {
                    padding: 14px 24px;
                    border-top: 1px solid #edf0f4;
                    display: flex;
                    justify-content: flex-end;
                }

                .admin-profile-done {
                    padding: 9px 21px;
                    border: 0;
                    border-radius: 9px;
                    background: #244c7c;
                    color: #fff;
                    font-size: 13px;
                    font-weight: 700;
                    cursor: pointer;
                }

                .admin-profile-done:hover {
                    background: #193b65;
                }

                @media (max-width: 576px) {
                    .admin-notification-dropdown {
                        right: -55px;
                    }

                    .admin-profile-modal-header,
                    .admin-profile-body {
                        padding-left: 18px;
                        padding-right: 18px;
                    }

                    .admin-profile-modal-footer {
                        padding-left: 18px;
                        padding-right: 18px;
                    }

                    .admin-details {
                        display: none;
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    .admin-profile-modal {
                        animation: none;
                    }
                }
            `}</style>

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

            <aside className={`workcho-sidebar ${isOpen ? "mobile-open" : ""}`}>
                <div className="sidebar-brand">
                    <div className="brand-icon">W</div>
                    <div>
                        <h4>WorkCho</h4>
                        <small>Administration</small>
                    </div>
                </div>

                <div className="sidebar-section">MAIN MENU</div>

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
                            <span className="sidebar-icon">{link.icon}</span>
                            {link.name}
                        </NavLink>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <small>ADMINISTRATOR ACCOUNT</small>
                    <p>{administrator}</p>
                    <span>Shared Services</span>

                    <button
                        type="button"
                        className="btn btn-outline-light w-100 mt-3"
                        onClick={handleLogout}
                    >
                        <i className="bi bi-box-arrow-right me-2" />
                        Logout
                    </button>
                </div>
            </aside>

            <div className="admin-main">
                <header className="workcho-topbar">
                    <div className="topbar-heading">
                        <h5>Administration</h5>
                        <small>Manage your workplace meal system</small>
                    </div>

                    <div className="d-flex align-items-center gap-3">
                        <div
                            className="admin-notification-wrapper"
                            onClick={event => event.stopPropagation()}
                        >
                            <button
                                type="button"
                                className="admin-notification-button"
                                onClick={() => {
                                    const next = !notificationsOpen;
                                    setNotificationsOpen(next);

                                    if (next) {
                                        loadNotifications(true);
                                    }
                                }}
                                aria-label={`Notifications, ${unreadCount} unread`}
                                aria-expanded={notificationsOpen}
                            >
                                <span className="admin-bell-avatar">🔔</span>

                                {unreadCount > 0 && (
                                    <span className="admin-notification-count">
                                        {unreadCount > 99 ? "99+" : unreadCount}
                                    </span>
                                )}
                            </button>

                            {notificationsOpen && (
                                <div className="admin-notification-dropdown">
                                    <div className="admin-notification-header">
                                        <strong>Notifications</strong>

                                        {unreadCount > 0 && (
                                            <button
                                                type="button"
                                                className="btn btn-link btn-sm p-0 text-decoration-none"
                                                onClick={handleMarkAllAsRead}
                                                disabled={notificationActionLoading}
                                            >
                                                Mark all as read
                                            </button>
                                        )}
                                    </div>

                                    {notificationError && (
                                        <div className="admin-notification-error">
                                            {notificationError}
                                        </div>
                                    )}

                                    <div className="admin-notification-list">
                                        {notificationLoading ? (
                                            <div className="admin-notification-empty">
                                                <span className="spinner-border spinner-border-sm me-2" />
                                                Loading notifications...
                                            </div>
                                        ) : notifications.length === 0 ? (
                                            <div className="admin-notification-empty">
                                                <div className="admin-bell-avatar">🔔</div>
                                                You're all caught up.
                                            </div>
                                        ) : (
                                            notifications.map(notification => (
                                                <button
                                                    type="button"
                                                    key={notification.id}
                                                    className={`admin-notification-item ${
                                                        notification.read ? "" : "unread"
                                                    }`}
                                                    onClick={() =>
                                                        handleNotificationClick(notification)
                                                    }
                                                    disabled={notificationActionLoading}
                                                >
                                                    <span className="admin-bell-avatar">
                                                        🔔
                                                    </span>

                                                    <div className="admin-notification-item-content">
                                                        <strong>
                                                            {!notification.read && (
                                                                <span className="text-primary me-2">
                                                                    ●
                                                                </span>
                                                            )}
                                                            {notification.title}
                                                        </strong>

                                                        <p>{notification.message}</p>

                                                        <small>
                                                            {formatNotificationDate(
                                                                notification.createdAt
                                                            )}
                                                        </small>
                                                    </div>
                                                </button>
                                            ))
                                        )}
                                    </div>

                                    <div className="admin-notification-footer">
                                        <button
                                            type="button"
                                            onClick={() => loadNotifications(true)}
                                            disabled={notificationLoading}
                                        >
                                            <i className="bi bi-arrow-clockwise me-1" />
                                            Refresh notifications
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            className="topbar-user admin-profile-trigger"
                            onClick={() => {
                                setNotificationsOpen(false);
                                setProfileOpen(true);
                            }}
                            aria-label="View administrator profile"
                            title="View profile details"
                        >
                            <div className="admin-avatar">{initial}</div>
                            <div className="admin-details">
                                <strong>{administrator}</strong>
                                <small>Shared Services</small>
                            </div>
                            <i className="bi bi-chevron-down small text-muted" />
                        </button>
                    </div>
                </header>

                <main
                    className="admin-content"
                    onClick={() => {
                        if (notificationsOpen) {
                            setNotificationsOpen(false);
                        }
                    }}
                >
                    <div className="admin-page-container">
                        <Outlet />
                    </div>
                </main>
            </div>

            {profileOpen && (
                <div
                    className="admin-profile-modal-backdrop"
                    onMouseDown={event => {
                        if (event.target === event.currentTarget) {
                            closeProfile();
                        }
                    }}
                >
                    <section
                        className="admin-profile-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="admin-profile-title"
                    >
                        <div className="admin-profile-modal-header">
                            <div className="admin-profile-heading">
                                <div className="admin-profile-large-avatar">
                                    {initial}
                                </div>

                                <div>
                                    <h5 id="admin-profile-title">
                                        Administrator Profile
                                    </h5>
                                    <p>Your registered account information</p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="admin-profile-close"
                                onClick={closeProfile}
                                aria-label="Close profile"
                            >
                                ×
                            </button>
                        </div>

                        <div className="admin-profile-body">
                            <p className="admin-profile-section-label">
                                Registration Details
                            </p>

                            {profileDetails.map(detail => (
                                <div
                                    className="admin-profile-detail"
                                    key={detail.label}
                                >
                                    <div className="admin-profile-detail-content">
                                        <small>{detail.label}</small>
                                        <strong>{detail.value}</strong>
                                    </div>
                                </div>
                            ))}
                        </div>

                       <div className="admin-profile-modal-footer">
    <button
        type="button"
        className="admin-profile-done"
        onClick={handleLogout}
    >
        <i className="bi bi-box-arrow-right me-2"></i>
        Log Out
    </button>
</div>
                    </section>
                </div>
            )}
        </div>
    );
}
