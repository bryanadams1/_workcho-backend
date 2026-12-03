/*
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

function formatNotificationDate(value) {
    if (!value) return "";

    const hasTimezone = /Z$|[+-]\d{2}:\d{2}$/.test(value);
    const date = new Date(hasTimezone ? value : `${value}Z`);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
    }) + " GMT";
}

export default function Topbar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notificationOpen, setNotificationOpen] = useState(false);
    const [notificationLoading, setNotificationLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [notificationError, setNotificationError] = useState("");

    const loadNotifications = useCallback(async () => {
        try {
            const [notificationData, unreadData] = await Promise.all([
                apiRequest("/notifications"),
                apiRequest("/notifications/unread-count"),
            ]);

            setNotifications(notificationData || []);
            setUnreadCount(Number(unreadData) || 0);
            setNotificationError("");
        } catch (error) {
            console.error("Could not load notifications:", error);
            setNotificationError("Could not load notifications.");
        }
    }, []);

    useEffect(() => {
        loadNotifications();

        const interval = setInterval(loadNotifications, 30000);

        return () => clearInterval(interval);
    }, [loadNotifications]);

    async function toggleNotifications() {
        const nextState = !notificationOpen;

        setNotificationOpen(nextState);

        if (nextState) {
            setNotificationLoading(true);
            await loadNotifications();
            setNotificationLoading(false);
        }
    }

    async function markAsRead(notification) {
        if (notification.read || actionLoading) {
            navigateToNotification(notification);
            return;
        }

        try {
            setActionLoading(true);

            await apiRequest(
                `/notifications/${notification.id}/read`,
                { method: "PUT" }
            );

            await loadNotifications();
        } catch (error) {
            console.error("Could not mark notification as read:", error);
        } finally {
            setActionLoading(false);
        }

        navigateToNotification(notification);
    }

    async function markAllAsRead() {
        if (actionLoading || unreadCount === 0) return;

        try {
            setActionLoading(true);

            await apiRequest("/notifications/read-all", {
                method: "PUT",
            });

            await loadNotifications();
        } catch (error) {
            console.error("Could not mark notifications as read:", error);
            setNotificationError("Could not update notifications.");
        } finally {
            setActionLoading(false);
        }
    }

    function navigateToNotification(notification) {
        const target = notification.targetUrl;

        const destination =
            typeof target === "string" &&
            target.startsWith("/") &&
            !target.startsWith("//")
                ? target
                : "/admin";

        setNotificationOpen(false);
        navigate(destination);
    }

    async function handleLogout() {
        try {
            await logout();
        } catch (error) {
            console.error("Logout failed:", error);
        } finally {
            navigate("/login", { replace: true });
        }
    }

    const administrator =
        user?.employeeId || user?.fullName || "Administrator";

    const initial = administrator.charAt(0).toUpperCase();

    return (
        <header className="workcho-topbar">
            <style>{`
                .topbar-notification-wrapper {
                    position: relative;
                }

                .topbar-notification-button {
                    position: relative;
                    width: 42px;
                    height: 42px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 1px solid #e2e8f0;
                    border-radius: 10px;
                    background: #fff;
                    color: #475569;
                    font-size: 19px;
                    cursor: pointer;
                    transition: background .2s, color .2s;
                }

                .topbar-notification-button:hover {
                    background: #f8fafc;
                    color: #2563eb;
                }

                .topbar-notification-count {
                    position: absolute;
                    top: -5px;
                    right: -5px;
                    min-width: 18px;
                    height: 18px;
                    padding: 0 4px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 2px solid #fff;
                    border-radius: 20px;
                    background: #ef4444;
                    color: #fff;
                    font-size: 10px;
                    font-weight: 700;
                }

                .topbar-notification-dropdown {
                    position: absolute;
                    top: calc(100% + 12px);
                    right: 0;
                    width: 350px;
                    max-width: calc(100vw - 30px);
                    background: #fff;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    box-shadow: 0 12px 35px rgba(15, 23, 42, .13);
                    z-index: 1050;
                    overflow: hidden;
                }

                .topbar-notification-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 16px;
                    border-bottom: 1px solid #edf0f4;
                }

                .topbar-notification-header h6 {
                    margin: 0;
                    font-size: 14px;
                    font-weight: 700;
                    color: #1e293b;
                }

                .topbar-mark-all {
                    padding: 0;
                    border: 0;
                    background: transparent;
                    color: #2563eb;
                    font-size: 11px;
                    font-weight: 600;
                }

                .topbar-mark-all:disabled {
                    opacity: .45;
                    cursor: not-allowed;
                }

                .topbar-notification-list {
                    max-height: 380px;
                    overflow-y: auto;
                }

                .topbar-notification-item {
                    width: 100%;
                    display: flex;
                    align-items: flex-start;
                    gap: 11px;
                    padding: 14px 16px;
                    border: 0;
                    border-bottom: 1px solid #f1f5f9;
                    background: #fff;
                    text-align: left;
                    cursor: pointer;
                }

                .topbar-notification-item:hover {
                    background: #f8fafc;
                }

                .topbar-notification-item.unread {
                    background: #eff6ff;
                }

                .topbar-notification-item.unread:hover {
                    background: #e8f1ff;
                }

                .topbar-notification-dot {
                    width: 8px;
                    height: 8px;
                    flex-shrink: 0;
                    margin-top: 5px;
                    border-radius: 50%;
                    background: #2563eb;
                }

                .topbar-notification-dot.read {
                    background: #cbd5e1;
                }

                .topbar-notification-content {
                    min-width: 0;
                    flex: 1;
                }

                .topbar-notification-content strong {
                    display: block;
                    margin-bottom: 4px;
                    color: #1e293b;
                    font-size: 12px;
                    font-weight: 700;
                }

                .topbar-notification-content p {
                    margin: 0 0 5px;
                    color: #64748b;
                    font-size: 12px;
                    line-height: 1.5;
                }

                .topbar-notification-content small {
                    color: #94a3b8;
                    font-size: 10px;
                }

                .topbar-notification-empty {
                    padding: 35px 20px;
                    text-align: center;
                    color: #64748b;
                }

                .topbar-notification-empty i {
                    display: block;
                    margin-bottom: 10px;
                    font-size: 25px;
                    color: #94a3b8;
                }

                .topbar-notification-empty p {
                    margin: 0;
                    font-size: 12px;
                }

                .topbar-notification-error {
                    padding: 12px 16px;
                    color: #b91c1c;
                    font-size: 12px;
                }

                @media (max-width: 576px) {
                    .topbar-notification-dropdown {
                        right: -55px;
                    }

                    .admin-details {
                        display: none;
                    }
                }
            `}</style>

            <div className="topbar-heading">
                <span className="topbar-eyebrow">WORKSPACE</span>
                <h5>Administration</h5>
                <small>Manage your workplace meal system</small>
            </div>

            <div className="topbar-user">
                <div className="topbar-notification-wrapper">
                    <button
                        type="button"
                        className="topbar-notification-button"
                        onClick={toggleNotifications}
                        aria-label="Notifications"
                        aria-expanded={notificationOpen}
                    >
                        <i className="bi bi-bell"></i>

                        {unreadCount > 0 && (
                            <span className="topbar-notification-count">
                                {unreadCount > 99 ? "99+" : unreadCount}
                            </span>
                        )}
                    </button>

                    {notificationOpen && (
                        <div className="topbar-notification-dropdown">
                            <div className="topbar-notification-header">
                                <h6>Notifications</h6>

                                <button
                                    type="button"
                                    className="topbar-mark-all"
                                    onClick={markAllAsRead}
                                    disabled={actionLoading || unreadCount === 0}
                                >
                                    Mark all as read
                                </button>
                            </div>

                            {notificationError && (
                                <div className="topbar-notification-error">
                                    {notificationError}
                                </div>
                            )}

                            <div className="topbar-notification-list">
                                {notificationLoading ? (
                                    <div className="topbar-notification-empty">
                                        <div className="spinner-border spinner-border-sm text-primary mb-2"></div>
                                        <p>Loading notifications...</p>
                                    </div>
                                ) : notifications.length === 0 ? (
                                    <div className="topbar-notification-empty">
                                        <i className="bi bi-bell-slash"></i>
                                        <p>No notifications yet.</p>
                                    </div>
                                ) : (
                                    notifications.map(notification => (
                                        <button
                                            type="button"
                                            key={notification.id}
                                            className={`topbar-notification-item ${
                                                !notification.read ? "unread" : ""
                                            }`}
                                            onClick={() => markAsRead(notification)}
                                            disabled={actionLoading}
                                        >
                                            <span
                                                className={`topbar-notification-dot ${
                                                    notification.read ? "read" : ""
                                                }`}
                                            />

                                            <span className="topbar-notification-content">
                                                <strong>{notification.title}</strong>
                                                <p>{notification.message}</p>
                                                <small>
                                                    {formatNotificationDate(notification.createdAt)}
                                                </small>
                                            </span>
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <div className="admin-avatar">
                    {initial}
                </div>

                <div className="admin-details">
                    <strong>{administrator}</strong>
                    <small>Shared Services</small>
                </div>

                <div className="topbar-divider" />

                <button
                    type="button"
                    className="topbar-logout"
                    onClick={handleLogout}
                >
                    <span>↪</span>
                    Logout
                </button>
            </div>
        </header>
    );
}
*/