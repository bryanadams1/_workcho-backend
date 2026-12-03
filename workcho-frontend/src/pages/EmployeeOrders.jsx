
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(`${value}T00:00:00Z`);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}

function formatDateTime(value) {
    if (!value) return "Not submitted yet";

    const hasTimezone = /Z$|[+-]\d{2}:\d{2}$/.test(value);
    const date = new Date(hasTimezone ? value : `${value}Z`);

    if (Number.isNaN(date.getTime())) return "Date unavailable";

    return `${date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    })} at ${date.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
    })} GMT`;
}

function getOrderStatus(status) {
    switch (status) {
        case "SUBMITTED":
            return {
                label: "Submitted",
                className: "submitted",
                description: "Your meal selections have been submitted successfully.",
                icon: "bi-check-circle",
            };

        case "LOCKED":
            return {
                label: "Locked",
                className: "locked",
                description: "Your order is locked and can no longer be changed.",
                icon: "bi-lock",
            };

        case "DRAFT":
            return {
                label: "Draft",
                className: "draft",
                description: "Your selections have not been submitted yet.",
                icon: "bi-pencil-square",
            };

        default:
            return {
                label: "No order",
                className: "empty",
                description: "You have not placed an order for this week.",
                icon: "bi-inbox",
            };
    }
}

export default function EmployeeOrders() {
    const [menus, setMenus] = useState([]);
    const [selectedMenuId, setSelectedMenuId] = useState("");
    const [order, setOrder] = useState(null);

    const [menusLoading, setMenusLoading] = useState(true);
    const [orderLoading, setOrderLoading] = useState(false);
    const [error, setError] = useState("");

    const loadMenus = useCallback(async () => {
        try {
            setMenusLoading(true);
            setError("");

            const data = await apiRequest("/menus");

            const availableMenus = (data || [])
                .filter(menu =>
                    menu.status === "PUBLISHED" ||
                    menu.status === "CLOSED"
                )
                .sort(
                    (a, b) =>
                        new Date(b.weekStart) - new Date(a.weekStart)
                );

            setMenus(availableMenus);

            setSelectedMenuId(currentId => {
                const exists = availableMenus.some(
                    menu => String(menu.id) === String(currentId)
                );

                if (exists) return currentId;

                return availableMenus.length
                    ? String(availableMenus[0].id)
                    : "";
            });

            if (availableMenus.length === 0) {
                setOrder(null);
            }
        } catch (err) {
            setError(err.message || "Could not load weekly menus.");
        } finally {
            setMenusLoading(false);
        }
    }, []);

    const loadOrder = useCallback(async (menuId) => {
        if (!menuId) {
            setOrder(null);
            return;
        }

        try {
            setOrderLoading(true);
            setError("");

            const data = await apiRequest(`/orders/${menuId}/mine`);

            setOrder(data);
        } catch (err) {
            setOrder(null);
            setError(err.message || "Could not load your order.");
        } finally {
            setOrderLoading(false);
        }
    }, []);

    useEffect(() => {
        loadMenus();
    }, [loadMenus]);

    useEffect(() => {
        if (selectedMenuId) {
            loadOrder(selectedMenuId);
        } else {
            setOrder(null);
        }
    }, [selectedMenuId, loadOrder]);

    const refreshOrder = async () => {
        if (selectedMenuId) {
            await loadOrder(selectedMenuId);
        } else {
            await loadMenus();
        }
    };

    const selectedMenu = menus.find(
        menu => String(menu.id) === String(selectedMenuId)
    );

    const selections = order?.selections || [];
    const status = getOrderStatus(order?.status);

    if (menusLoading) {
        return (
            <div className="employee-orders-loading">
                <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Loading...</span>
                </div>
                <p>Loading your order history...</p>
            </div>
        );
    }

    return (
        <div className="employee-orders-page">
            <style>{`
                .employee-orders-page {
                    width: 100%;
                    color: #1e293b;
                }

                .orders-heading {
                    margin-bottom: 25px;
                }

                .orders-heading h2 {
                    font-size: 25px;
                    letter-spacing: -.5px;
                }

                .orders-heading p {
                    font-size: 14px;
                    color: #64748b;
                }

                .orders-panel {
                    background: #fff;
                    border: 1px solid #e8edf3;
                    border-radius: 12px;
                    overflow: hidden;
                }

                .orders-panel-header {
                    padding: 19px 22px;
                    border-bottom: 1px solid #edf0f4;
                }

                .orders-panel-header h5 {
                    font-size: 15px;
                    font-weight: 700;
                    margin-bottom: 4px;
                }

                .orders-panel-body {
                    padding: 22px;
                }

                .orders-week-select {
                    min-height: 44px;
                    border-color: #dce3eb;
                    font-size: 13px;
                }

                .orders-week-select:focus {
                    border-color: #93c5fd;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, .1);
                }

                .orders-summary {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 16px;
                    padding: 20px 22px;
                    background: #fff;
                    border: 1px solid #e8edf3;
                    border-radius: 12px;
                    margin-bottom: 20px;
                }

                .orders-summary-left {
                    display: flex;
                    align-items: center;
                    gap: 14px;
                    min-width: 0;
                }

                .orders-summary-icon {
                    width: 44px;
                    height: 44px;
                    flex-shrink: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 11px;
                    background: #eff6ff;
                    color: #2563eb;
                    font-size: 18px;
                }

                .orders-summary h6 {
                    font-size: 14px;
                    font-weight: 700;
                    margin-bottom: 4px;
                }

                .orders-summary p {
                    color: #64748b;
                    font-size: 12px;
                    margin: 0;
                }

                .orders-status-badge {
                    display: inline-flex;
                    align-items: center;
                    padding: 7px 11px;
                    border-radius: 20px;
                    font-size: 12px;
                    font-weight: 600;
                    white-space: nowrap;
                }

                .orders-status-badge.submitted {
                    background: #dcfce7;
                    color: #166534;
                }

                .orders-status-badge.locked {
                    background: #e2e8f0;
                    color: #334155;
                }

                .orders-status-badge.draft {
                    background: #fef3c7;
                    color: #92400e;
                }

                .orders-status-badge.empty {
                    background: #f1f5f9;
                    color: #64748b;
                }

                .orders-submitted-info {
                    padding: 13px 22px;
                    border-top: 1px solid #edf0f4;
                    color: #64748b;
                    font-size: 12px;
                }

                .orders-table {
                    margin-bottom: 0;
                }

                .orders-table th {
                    padding: 14px 18px;
                    background: #f8fafc;
                    color: #64748b;
                    font-size: 11px;
                    font-weight: 700;
                    letter-spacing: .4px;
                    text-transform: uppercase;
                    white-space: nowrap;
                }

                .orders-table td {
                    padding: 16px 18px;
                    color: #334155;
                    font-size: 13px;
                    vertical-align: middle;
                }

                .orders-table tbody tr:last-child td {
                    border-bottom: 0;
                }

                .orders-day {
                    font-weight: 600;
                    color: #172033;
                }

                .orders-selected {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 6px 10px;
                    border-radius: 20px;
                    background: #dcfce7;
                    color: #166534;
                    font-size: 11px;
                    font-weight: 600;
                }

                .orders-empty {
                    padding: 45px 20px;
                    text-align: center;
                }

                .orders-empty-icon {
                    width: 55px;
                    height: 55px;
                    margin: 0 auto 15px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 15px;
                    background: #f1f5f9;
                    color: #64748b;
                    font-size: 24px;
                }

                .orders-empty h5 {
                    font-size: 16px;
                    font-weight: 700;
                }

                .orders-empty p {
                    max-width: 360px;
                    margin: 0 auto 18px;
                    color: #64748b;
                    font-size: 13px;
                }

                .employee-orders-loading {
                    min-height: 280px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    gap: 12px;
                    color: #64748b;
                }

                .employee-orders-loading p {
                    margin: 0;
                    font-size: 13px;
                }

                @media (max-width: 576px) {
                    .orders-heading {
                        align-items: flex-start !important;
                        flex-direction: column;
                        gap: 12px;
                    }

                    .orders-heading button {
                        width: 100%;
                    }

                    .orders-panel-header,
                    .orders-panel-body {
                        padding: 17px;
                    }

                    .orders-summary {
                        align-items: flex-start;
                        padding: 17px;
                    }

                    .orders-summary-left {
                        align-items: flex-start;
                    }

                    .orders-submitted-info {
                        padding: 13px 17px;
                    }
                }
            `}</style>

            <div className="d-flex justify-content-between align-items-center orders-heading">
                <div>
                    <h2 className="fw-bold mb-1">My Orders</h2>
                    <p className="mb-0">
                        View your weekly meal selections and order history.
                    </p>
                </div>

                <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={refreshOrder}
                    disabled={orderLoading}
                >
                    <i className="bi bi-arrow-clockwise me-2"></i>
                    Refresh
                </button>
            </div>

            {error && (
                <div className="alert alert-danger d-flex justify-content-between align-items-center gap-3">
                    <span>{error}</span>
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={refreshOrder}
                    >
                        Try again
                    </button>
                </div>
            )}

            {menus.length === 0 ? (
                <div className="orders-panel">
                    <div className="orders-empty">
                        <div className="orders-empty-icon">
                            <i className="bi bi-calendar-x"></i>
                        </div>

                        <h5>No Weekly Menus Available</h5>
                        <p>
                            Your order history will appear here when weekly menus
                            are published.
                        </p>

                        <Link to="/employee/menu" className="btn btn-primary">
                            View Weekly Menu
                        </Link>
                    </div>
                </div>
            ) : (
                <>
                    <div className="orders-panel mb-4">
                        <div className="orders-panel-body">
                            <div className="row align-items-center g-3">
                                <div className="col-md-5">
                                    <h6 className="fw-bold mb-1">
                                        Order History
                                    </h6>
                                    <p className="text-muted small mb-0">
                                        Select a week to view your order.
                                    </p>
                                </div>

                                <div className="col-md-7">
                                    <label
                                        htmlFor="orderWeek"
                                        className="form-label small fw-semibold"
                                    >
                                        Menu Week
                                    </label>

                                    <select
                                        id="orderWeek"
                                        className="form-select orders-week-select"
                                        value={selectedMenuId}
                                        onChange={event =>
                                            setSelectedMenuId(event.target.value)
                                        }
                                        disabled={orderLoading}
                                    >
                                        {menus.map(menu => (
                                            <option
                                                key={menu.id}
                                                value={menu.id}
                                            >
                                                {formatDate(menu.weekStart)} - {formatDate(menu.weekEnd)}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>

                    {orderLoading ? (
                        <div className="employee-orders-loading">
                            <div className="spinner-border text-primary" role="status">
                                <span className="visually-hidden">Loading...</span>
                            </div>
                            <p>Loading your selected meals...</p>
                        </div>
                    ) : (
                        <>
                            <div className="orders-summary">
                                <div className="orders-summary-left">
                                    <div className="orders-summary-icon">
                                        <i className={`bi ${status.icon}`}></i>
                                    </div>

                                    <div>
                                        <h6>Order Status</h6>
                                        <p>{status.description}</p>
                                    </div>
                                </div>

                                <span className={`orders-status-badge ${status.className}`}>
                                    {status.label}
                                </span>
                            </div>

                            <div className="orders-panel">
                                <div className="orders-panel-header">
                                    <h5>Selected Meals</h5>
                                    <small className="text-muted">
                                        {selectedMenu
                                            ? `${formatDate(selectedMenu.weekStart)} - ${formatDate(selectedMenu.weekEnd)}`
                                            : ""}
                                    </small>
                                </div>

                                {selections.length === 0 ? (
                                    <div className="orders-empty">
                                        <div className="orders-empty-icon">
                                            <i className="bi bi-receipt"></i>
                                        </div>

                                        <h5>No Meals Selected</h5>
                                        <p>
                                            You haven't selected any meals for this week.
                                            Your selections will appear here after you
                                            choose your meals.
                                        </p>

                                        <Link
                                            to="/employee/menu"
                                            className="btn btn-primary"
                                        >
                                            <i className="bi bi-plus-circle me-2"></i>
                                            Choose Meals
                                        </Link>
                                    </div>
                                ) : (
                                    <div className="table-responsive">
                                        <table className="table table-hover orders-table">
                                            <thead>
                                                <tr>
                                                    <th className="ps-4">Day</th>
                                                    <th>Selected Meal</th>
                                                    <th className="text-end pe-4">
                                                        Selection
                                                    </th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {selections.map((selection, index) => (
                                                    <tr key={selection.menuDayId || index}>
                                                        <td className="ps-4">
                                                            <span className="orders-day">
                                                                {selection.day}
                                                            </span>
                                                        </td>

                                                        <td>{selection.mealName}</td>

                                                        <td className="text-end pe-4">
                                                            <span className="orders-selected">
                                                                <i className="bi bi-check-circle-fill"></i>
                                                                Selected
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                {order?.submittedAt && (
                                    <div className="orders-submitted-info">
                                        <i className="bi bi-clock me-2"></i>
                                        Submitted: {formatDateTime(order.submittedAt)}
                                    </div>
                                )}
                            </div>

                            <div className="d-flex justify-content-end mt-4">
                                <Link
                                    to="/employee/menu"
                                    className="btn btn-outline-primary"
                                >
                                    <i className="bi bi-calendar-week me-2"></i>
                                    View Weekly Menu
                                </Link>
                            </div>
                        </>
                    )}
                </>
            )}
        </div>
    );
}
