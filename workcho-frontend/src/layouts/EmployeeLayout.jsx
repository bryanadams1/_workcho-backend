
import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

const links = [
    { name: "Dashboard", path: "/employee", icon: "⌂", end: true },
    { name: "Weekly Menu", path: "/employee/menu", icon: "☷" },
    { name: "My Orders", path: "/employee/orders", icon: "▤" },
];

function formatNotificationDate(value) {
    if (!value) return "";

    const date = new Date(
        /Z$|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`
    );

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
    }) + " GMT";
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

export default function EmployeeLayout() {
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

    const initialNotificationCheck = useRef(false);
    const notificationSoundPlayed = useRef(false);
    const notificationSoundPending = useRef(false);
    const audioContextRef = useRef(null);

    const employeeName =
        user?.fullName ||
        user?.employeeName ||
        user?.username ||
        user?.employeeId ||
        "Employee";

    const initial = employeeName.charAt(0).toUpperCase();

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
                user?.authorities?.[0]?.authority,
                "EMPLOYEE"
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

    async function playNotificationSound() {
        if (notificationSoundPlayed.current) return;

        try {
            const AudioContextClass =
                window.AudioContext || window.webkitAudioContext;

            if (!AudioContextClass) {
                notificationSoundPending.current = false;
                return;
            }

            if (!audioContextRef.current) {
                audioContextRef.current = new AudioContextClass();
            }

            const audioContext = audioContextRef.current;

            if (audioContext.state !== "running") {
                await audioContext.resume();
            }

            if (audioContext.state !== "running") {
                notificationSoundPending.current = true;
                return;
            }

            const now = audioContext.currentTime;

            function playTone(frequency, startTime, duration) {
                const oscillator = audioContext.createOscillator();
                const gain = audioContext.createGain();

                oscillator.type = "sine";
                oscillator.frequency.setValueAtTime(frequency, startTime);

                gain.gain.setValueAtTime(0, startTime);
                gain.gain.linearRampToValueAtTime(
                    0.12,
                    startTime + 0.025
                );
                gain.gain.exponentialRampToValueAtTime(
                    0.001,
                    startTime + duration
                );

                oscillator.connect(gain);
                gain.connect(audioContext.destination);

                oscillator.start(startTime);
                oscillator.stop(startTime + duration + 0.02);
            }

            playTone(880, now, 0.16);
            playTone(1174.66, now + 0.19, 0.22);

            notificationSoundPlayed.current = true;
            notificationSoundPending.current = false;
        } catch (error) {
            console.warn("Notification sound could not play:", error);
            notificationSoundPending.current = true;
        }
    }

    async function handleFirstInteraction() {
        if (
            notificationSoundPending.current &&
            !notificationSoundPlayed.current
        ) {
            await playNotificationSound();
        }
    }

    async function loadNotifications(showLoading = false) {
        try {
            if (showLoading) setNotificationLoading(true);

            setNotificationError("");

            const [notificationData, countData] = await Promise.all([
                apiRequest("/notifications"),
                apiRequest("/notifications/unread-count"),
            ]);

            const loadedNotifications = Array.isArray(notificationData)
                ? notificationData
                : [];

            const loadedUnreadCount = Number(countData) || 0;

            setNotifications(loadedNotifications);
            setUnreadCount(loadedUnreadCount);

            if (!initialNotificationCheck.current) {
                initialNotificationCheck.current = true;

                if (loadedUnreadCount > 0) {
                    notificationSoundPending.current = true;
                    await playNotificationSound();
                }
            }
        } catch (error) {
            console.error("Could not load notifications:", error);
            setNotificationError("Could not load notifications.");
        } finally {
            if (showLoading) setNotificationLoading(false);
        }
    }

    useEffect(() => {
        loadNotifications(true);

        const interval = setInterval(() => {
            loadNotifications();
        }, 30000);

        return () => {
            clearInterval(interval);

            if (audioContextRef.current) {
                audioContextRef.current.close().catch(() => {});
                audioContextRef.current = null;
            }
        };
    }, []);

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
                    : "/employee/menu";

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
                previous.map(item => ({ ...item, read: true }))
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
        <div className="admin-layout employee-layout">
            <style>{`
                .employee-layout {
                    --employee-navy: #172b4d;
                    --employee-blue: #315b91;
                    --employee-blue-light: #eef4fc;
                    --employee-orange: #f29a38;
                }

                .employee-notification-wrapper {
                    position: relative;
                }

                .employee-notification-button {
                    position: relative;
                    width: 44px;
                    height: 44px;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    background: #fff;
                    color: #34445c;
                    font-size: 22px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: background .2s ease, border-color .2s ease;
                    cursor: pointer;
                }

                .employee-notification-button:hover {
                    background: #eef4fc;
                    border-color: #cbdcf1;
                }

                .employee-notification-count {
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

                .employee-notification-dropdown {
                    position: absolute;
                    top: calc(100% + 12px);
                    right: 0;
                    width: min(360px, calc(100vw - 30px));
                    background: white;
                    border: 1px solid #e8ebf0;
                    border-radius: 13px;
                    box-shadow: 0 12px 35px rgba(20, 35, 60, .14);
                    z-index: 1100;
                    overflow: hidden;
                }

                .employee-notification-header {
                    padding: 15px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    border-bottom: 1px solid #edf0f4;
                }

                .employee-notification-header strong {
                    color: #172b4d;
                    font-size: 14px;
                }

                .employee-notification-list {
                    max-height: 380px;
                    overflow-y: auto;
                }

                .employee-notification-item {
                    width: 100%;
                    border: 0;
                    border-bottom: 1px solid #f0f2f5;
                    background: white;
                    padding: 14px 15px;
                    text-align: left;
                    display: block;
                    cursor: pointer;
                }

                .employee-notification-item:hover {
                    background: #f7f9fc;
                }

                .employee-notification-item.unread {
                    background: #f0f6ff;
                }

                .employee-notification-item.unread:hover {
                    background: #e8f1ff;
                }

                .employee-notification-item strong {
                    display: block;
                    color: #26364d;
                    font-size: 13px;
                    margin-bottom: 5px;
                }

                .employee-notification-item p {
                    color: #68768a;
                    font-size: 12px;
                    margin: 0 0 7px;
                    line-height: 1.5;
                }

                .employee-notification-item small {
                    color: #929cac;
                    font-size: 10px;
                }

                .employee-notification-empty {
                    padding: 30px 15px;
                    text-align: center;
                    color: #8792a2;
                    font-size: 13px;
                }

                .employee-notification-empty .employee-notification-empty-icon {
                    display: block;
                    font-size: 27px;
                    margin-bottom: 8px;
                }

                .employee-notification-footer {
                    padding: 11px 15px;
                    border-top: 1px solid #edf0f4;
                    text-align: center;
                }

                .employee-notification-footer button {
                    border: 0;
                    background: transparent;
                    color: #315b91;
                    font-size: 12px;
                    font-weight: 700;
                }

                .employee-topbar-bell {
                    line-height: 1;
                    display: inline-block;
                    transform-origin: top center;
                }

                .employee-notification-button:hover .employee-topbar-bell {
                    animation: employee-bell-ring .55s ease;
                }

                @keyframes employee-bell-ring {
                    0%, 100% { transform: rotate(0); }
                    20% { transform: rotate(14deg); }
                    40% { transform: rotate(-12deg); }
                    60% { transform: rotate(8deg); }
                    80% { transform: rotate(-5deg); }
                }

                .employee-profile-trigger {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 5px 9px 5px 5px;
                    border: 1px solid transparent;
                    border-radius: 12px;
                    background: transparent;
                    text-align: left;
                    cursor: pointer;
                    transition: background .2s ease, border-color .2s ease;
                }

                .employee-profile-trigger:hover {
                    background: #eef4fc;
                    border-color: #dce7f5;
                }

                .employee-profile-trigger:focus-visible {
                    outline: 3px solid rgba(49, 91, 145, .25);
                }

                .employee-profile-trigger .admin-avatar {
                    flex-shrink: 0;
                }

                .employee-profile-modal-backdrop {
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

                .employee-profile-modal {
                    width: min(480px, 100%);
                    max-height: min(90vh, 700px);
                    overflow-y: auto;
                    background: #fff;
                    border-radius: 18px;
                    box-shadow: 0 24px 70px rgba(15, 23, 42, .25);
                    animation: employeeProfileAppear .18s ease-out;
                }

                @keyframes employeeProfileAppear {
                    from {
                        opacity: 0;
                        transform: translateY(8px) scale(.99);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }

                .employee-profile-modal-header {
                    display: flex;
                    align-items: flex-start;
                    justify-content: space-between;
                    gap: 15px;
                    padding: 22px 24px;
                    border-bottom: 1px solid #edf0f4;
                }

                .employee-profile-heading {
                    display: flex;
                    align-items: center;
                    gap: 13px;
                    min-width: 0;
                }

                .employee-profile-large-avatar {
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

                .employee-profile-modal-header h5 {
                    margin: 0 0 5px;
                    color: #172b4d;
                    font-size: 17px;
                    font-weight: 750;
                }

                .employee-profile-modal-header p {
                    margin: 0;
                    color: #7a8798;
                    font-size: 12px;
                }

                .employee-profile-close {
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

                .employee-profile-close:hover {
                    background: #e5eaf1;
                }

                .employee-profile-body {
                    padding: 21px 24px 24px;
                }

                .employee-profile-section-label {
                    margin: 0 0 13px;
                    color: #929cac;
                    font-size: 10px;
                    font-weight: 800;
                    letter-spacing: 1px;
                    text-transform: uppercase;
                }

                .employee-profile-detail {
                    display: flex;
                    align-items: center;
                    padding: 13px 0;
                    border-bottom: 1px solid #f0f2f5;
                }

                .employee-profile-detail:last-child {
                    border-bottom: 0;
                }

                .employee-profile-detail-content {
                    min-width: 0;
                    flex: 1;
                }

                .employee-profile-detail-content small {
                    display: block;
                    margin-bottom: 4px;
                    color: #8a96a6;
                    font-size: 11px;
                }

                .employee-profile-detail-content strong {
                    display: block;
                    overflow-wrap: anywhere;
                    color: #253247;
                    font-size: 13px;
                    font-weight: 650;
                }

                .employee-profile-modal-footer {
                    padding: 14px 24px;
                    border-top: 1px solid #edf0f4;
                    display: flex;
                    justify-content: flex-end;
                }

                .employee-profile-done {
                    padding: 9px 21px;
                    border: 0;
                    border-radius: 9px;
                    background: #315b91;
                    color: #fff;
                    font-size: 13px;
                    font-weight: 700;
                    cursor: pointer;
                }

                .employee-profile-done:hover {
                    background: #244c7c;
                }

                @media (max-width: 576px) {
                    .employee-notification-dropdown {
                        right: -55px;
                    }

                    .employee-notification-button {
                        width: 41px;
                        height: 41px;
                    }

                    .employee-profile-modal-header,
                    .employee-profile-body {
                        padding-left: 18px;
                        padding-right: 18px;
                    }

                    .employee-profile-modal-footer {
                        padding-left: 18px;
                        padding-right: 18px;
                    }

                    .employee-details {
                        display: none;
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    .employee-notification-button:hover .employee-topbar-bell,
                    .employee-profile-modal {
                        animation: none;
                    }
                }
            `}</style>

            {/* Mobile menu button */}
            <button
                type="button"
                className="mobile-menu-button"
                onClick={() => setIsOpen(!isOpen)}
                aria-label={isOpen ? "Close navigation" : "Open navigation"}
                aria-expanded={isOpen}
            >
                {isOpen ? "✕" : "☰"}
            </button>

            {/* Mobile overlay */}
            {isOpen && (
                <button
                    type="button"
                    className="sidebar-overlay"
                    onClick={closeSidebar}
                    aria-label="Close navigation"
                />
            )}

            {/* Sidebar */}
            <aside
                className={`workcho-sidebar employee-sidebar ${
                    isOpen ? "mobile-open" : ""
                }`}
            >
                <div className="sidebar-brand">
                    <div className="brand-icon">W</div>

                    <div>
                        <h4>WorkCho</h4>
                        <small>Employee Portal</small>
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

                <div className="sidebar-footer employee-sidebar-footer">
                    <small>EMPLOYEE ACCOUNT</small>
                    <p>{employeeName}</p>

                    <button
                        type="button"
                        className="btn btn-outline-light w-100 mt-3"
                        onClick={handleLogout}
                    >
                        <i className="bi bi-box-arrow-right me-2"></i>
                        Logout
                    </button>
                </div>
            </aside>

            {/* Main content */}
            <div className="admin-main employee-main">
                <header className="workcho-topbar">
                    <div>
                        <h5>Employee Portal</h5>
                        <small>Meal Ordering System</small>
                    </div>

                    <div className="d-flex align-items-center gap-3">
                        {/* Notifications */}
                        <div className="employee-notification-wrapper">
                            <button
                                type="button"
                                className="employee-notification-button"
                                onClick={async () => {
                                    await handleFirstInteraction();

                                    const next = !notificationsOpen;
                                    setNotificationsOpen(next);

                                    if (next) {
                                        loadNotifications(true);
                                    }
                                }}
                                aria-label={`Notifications, ${unreadCount} unread`}
                                aria-expanded={notificationsOpen}
                            >
                                <span
                                    className="employee-topbar-bell"
                                    aria-hidden="true"
                                >
                                    🔔
                                </span>

                                {unreadCount > 0 && (
                                    <span className="employee-notification-count">
                                        {unreadCount > 99 ? "99+" : unreadCount}
                                    </span>
                                )}
                            </button>

                            {notificationsOpen && (
                                <div className="employee-notification-dropdown">
                                    <div className="employee-notification-header">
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
                                        <div className="alert alert-danger rounded-0 mb-0 py-2 px-3 small">
                                            {notificationError}
                                        </div>
                                    )}

                                    <div className="employee-notification-list">
                                        {notificationLoading ? (
                                            <div className="employee-notification-empty">
                                                <span className="spinner-border spinner-border-sm me-2" />
                                                Loading notifications...
                                            </div>
                                        ) : notifications.length === 0 ? (
                                            <div className="employee-notification-empty">
                                                <span className="employee-notification-empty-icon">
                                                    🔔
                                                </span>
                                                You're all caught up.
                                            </div>
                                        ) : (
                                            notifications.map(notification => (
                                                <button
                                                    type="button"
                                                    key={notification.id}
                                                    className={`employee-notification-item ${
                                                        notification.read ? "" : "unread"
                                                    }`}
                                                    onClick={() =>
                                                        handleNotificationClick(notification)
                                                    }
                                                    disabled={notificationActionLoading}
                                                >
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
                                                </button>
                                            ))
                                        )}
                                    </div>

                                    <div className="employee-notification-footer">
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

                        {/* Clickable employee profile */}
                        <button
                            type="button"
                            className="topbar-user employee-profile-trigger"
                            onClick={() => {
                                setNotificationsOpen(false);
                                setProfileOpen(true);
                            }}
                            aria-label="View employee profile"
                            title="View profile details"
                        >
                            <div className="admin-avatar">{initial}</div>

                            <div className="admin-details">
                                <strong>{employeeName}</strong>
                                <small>Employee</small>
                            </div>

                            <i className="bi bi-chevron-down small text-muted" />
                        </button>
                    </div>
                </header>

                <main
                    className="admin-content"
                    onPointerDown={handleFirstInteraction}
                    onClick={() => {
                        if (notificationsOpen) {
                            setNotificationsOpen(false);
                        }
                    }}
                >
                    <Outlet />
                </main>
            </div>

            {/* Employee profile modal */}
            {profileOpen && (
                <div
                    className="employee-profile-modal-backdrop"
                    onMouseDown={event => {
                        if (event.target === event.currentTarget) {
                            closeProfile();
                        }
                    }}
                >
                    <section
                        className="employee-profile-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="employee-profile-title"
                    >
                        <div className="employee-profile-modal-header">
                            <div className="employee-profile-heading">
                                <div className="employee-profile-large-avatar">
                                    {initial}
                                </div>

                                <div>
                                    <h5 id="employee-profile-title">
                                        Employee Profile
                                    </h5>
                                    <p>Your registered account information</p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="employee-profile-close"
                                onClick={closeProfile}
                                aria-label="Close profile"
                            >
                                ×
                            </button>
                        </div>

                        <div className="employee-profile-body">
                            <p className="employee-profile-section-label">
                                Registration Details
                            </p>

                            {profileDetails.map(detail => (
                                <div
                                    className="employee-profile-detail"
                                    key={detail.label}
                                >
                                    <div className="employee-profile-detail-content">
                                        <small>{detail.label}</small>
                                        <strong>{detail.value}</strong>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="employee-profile-modal-footer">
    <button
        type="button"
        className="employee-profile-done"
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
