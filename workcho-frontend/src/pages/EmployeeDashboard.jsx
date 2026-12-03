
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

function getUtcDate(value) {
    if (!value) return null;

    const hasTimezone = /Z$|[+-]\d{2}:\d{2}$/.test(value);
    return new Date(hasTimezone ? value : `${value}Z`);
}

export default function EmployeeDashboard() {
    const { user } = useAuth();

    const [menu, setMenu] = useState(null);
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [selectedMealsOpen, setSelectedMealsOpen] = useState(false);

    const loadDashboard = useCallback(async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const menuData = await apiRequest("/menus");

            const availableMenus = (
                Array.isArray(menuData) ? menuData : []
            )
                .filter(item =>
                    item.status === "PUBLISHED" ||
                    item.status === "CLOSED"
                )
                .sort((a, b) =>
                    String(b.weekStart).localeCompare(String(a.weekStart))
                );

            const currentMenu = availableMenus[0] || null;
            setMenu(currentMenu);

            if (currentMenu) {
                const orderData = await apiRequest(
                    `/orders/${currentMenu.id}/mine`
                );
                setOrder(orderData);
            } else {
                setOrder(null);
            }
        } catch (err) {
            setError(err.message || "Could not load your dashboard.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    const employeeName =
        user?.fullName ||
        user?.employeeName ||
        user?.employeeId ||
        "Employee";

    const selections = order?.selections || [];
    const orderStatus = order?.status || "NOT STARTED";

    const orderStatusClasses = {
        SUBMITTED: "employee-dashboard-status-success",
        LOCKED: "employee-dashboard-status-locked",
        DRAFT: "employee-dashboard-status-draft",
        "NOT STARTED": "employee-dashboard-status-neutral",
    };

    const orderStatusClass =
        orderStatusClasses[orderStatus] ||
        "employee-dashboard-status-neutral";

    return (
        <div className="employee-dashboard">
            <style>{`
                .employee-dashboard {
                    max-width: 1250px;
                    margin: 0 auto;
                    padding: 12px 0 35px;
                    color: #172033;
                }

                .employee-dashboard-welcome {
                    margin-bottom: 25px;
                }

                .employee-dashboard-welcome h2 {
                    font-size: 27px;
                    font-weight: 800;
                    margin-bottom: 7px;
                    color: #172033;
                }

                .employee-dashboard-welcome p {
                    color: #778194;
                    margin: 0;
                }

                .employee-dashboard-label {
                    display: inline-flex;
                    align-items: center;
                    gap: 7px;
                    color: #315b91;
                    background: #eef4fc;
                    border: 1px solid #dce8f7;
                    border-radius: 20px;
                    padding: 7px 12px;
                    font-size: 11px;
                    font-weight: 750;
                    letter-spacing: .5px;
                }

                .employee-dashboard-refresh {
                    border-radius: 9px;
                    font-weight: 650;
                    padding: 9px 14px;
                    border-color: #dce4ef;
                    color: #315b91;
                    background: white;
                }

                .employee-dashboard-refresh:hover {
                    background: #eef4fc;
                    border-color: #cbdcf1;
                    color: #244b7d;
                }

                .employee-dashboard-stat {
                    position: relative;
                    height: 100%;
                    min-height: 158px;
                    overflow: hidden;
                    background: #fff;
                    border: 1px solid #e5eaf1;
                    border-radius: 15px;
                    padding: 19px;
                    box-shadow: 0 3px 12px rgba(25, 45, 75, .035);
                    transition: transform .2s ease, box-shadow .2s ease;
                    text-decoration: none;
                    display: block;
                    color: inherit;
                }

                .employee-dashboard-stat:hover {
                    transform: translateY(-3px);
                    box-shadow: 0 9px 22px rgba(25, 45, 75, .08);
                    color: inherit;
                }

                .employee-dashboard-stat:focus-visible {
                    outline: 3px solid rgba(49, 91, 145, .3);
                    outline-offset: 3px;
                }

                .employee-dashboard-stat::after {
                    content: "";
                    position: absolute;
                    width: 95px;
                    height: 95px;
                    border-radius: 50%;
                    right: -34px;
                    top: -38px;
                    background: var(--stat-soft);
                    opacity: .75;
                    pointer-events: none;
                }

                .employee-dashboard-stat-top {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 17px;
                }

                .employee-dashboard-stat-icon {
                    width: 46px;
                    height: 46px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 13px;
                    background: var(--stat-soft);
                    color: var(--stat-color);
                    font-size: 21px;
                }

                .employee-dashboard-stat p {
                    color: #778397;
                    font-size: 13px;
                    font-weight: 600;
                    margin-bottom: 6px;
                }

                .employee-dashboard-stat h3 {
                    color: #172033;
                    font-size: 23px;
                    font-weight: 800;
                    margin: 0 0 5px;
                }

                .employee-dashboard-stat small {
                    color: #8a95a5;
                    font-size: 12px;
                }

                .employee-dashboard-card {
                    background: white;
                    border: 1px solid #e5eaf1;
                    border-radius: 15px;
                    padding: 21px;
                    margin-bottom: 19px;
                    box-shadow: 0 3px 12px rgba(25, 45, 75, .025);
                }

                .employee-dashboard-card h5 {
                    color: #172033;
                    font-weight: 750;
                    margin-bottom: 5px;
                }

                .employee-dashboard-muted {
                    color: #8490a0;
                    font-size: 13px;
                }

                .employee-dashboard-status {
                    display: inline-flex;
                    align-items: center;
                    padding: 7px 11px;
                    border-radius: 20px;
                    font-size: 11px;
                    font-weight: 750;
                    letter-spacing: .2px;
                }

                .employee-dashboard-status-success {
                    background: #e8f7ee;
                    color: #16703d;
                }

                .employee-dashboard-status-locked {
                    background: #edf0f4;
                    color: #536071;
                }

                .employee-dashboard-status-draft {
                    background: #fff3d9;
                    color: #8a6100;
                }

                .employee-dashboard-status-neutral {
                    background: #f0f2f5;
                    color: #657184;
                }

                .employee-dashboard-meals-toggle {
                    width: 100%;
                    border: 0;
                    background: transparent;
                    padding: 0;
                    text-align: left;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                    color: inherit;
                }

                .employee-dashboard-meals-toggle:focus-visible {
                    outline: 3px solid rgba(49, 91, 145, .2);
                    outline-offset: 5px;
                    border-radius: 5px;
                }

                .employee-dashboard-meals-toggle:hover h5 {
                    color: #315b91;
                }

                .employee-dashboard-meals-count {
                    display: inline-flex;
                    align-items: center;
                    gap: 7px;
                    color: #315b91;
                    background: #eef4fc;
                    border: 1px solid #dce8f7;
                    border-radius: 20px;
                    padding: 7px 11px;
                    font-size: 11px;
                    font-weight: 750;
                    white-space: nowrap;
                }

                .employee-dashboard-meals-content {
                    margin-top: 18px;
                    padding-top: 15px;
                    border-top: 1px solid #edf0f4;
                }

                .employee-dashboard-table {
                    margin-bottom: 0;
                    vertical-align: middle;
                }

                .employee-dashboard-table th {
                    color: #7b8696;
                    font-size: 11px;
                    text-transform: uppercase;
                    letter-spacing: .4px;
                    font-weight: 750;
                    border-bottom-color: #edf0f4;
                    padding: 12px;
                }

                .employee-dashboard-table td {
                    padding: 13px 12px;
                    font-size: 13px;
                }

                .employee-dashboard-day {
                    display: inline-flex;
                    align-items: center;
                    min-width: 86px;
                    color: #315b91;
                    font-weight: 750;
                }

                .employee-dashboard-empty {
                    text-align: center;
                    padding: 28px 15px;
                    color: #8490a0;
                }

                .employee-dashboard-empty i {
                    font-size: 30px;
                    display: block;
                    margin-bottom: 10px;
                    color: #9aabc0;
                }

                @media (max-width: 576px) {
                    .employee-dashboard {
                        padding-top: 5px;
                    }

                    .employee-dashboard-welcome h2 {
                        font-size: 23px;
                    }

                    .employee-dashboard-card {
                        padding: 16px;
                    }

                    .employee-dashboard-stat {
                        padding: 16px;
                        min-height: 150px;
                    }

                    .employee-dashboard-meals-count {
                        font-size: 10px;
                        padding: 6px 8px;
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    .employee-dashboard-stat {
                        transition: none;
                    }

                    .employee-dashboard-stat:hover {
                        transform: none;
                    }
                }
            `}</style>

            <div className="employee-dashboard-welcome d-flex justify-content-between align-items-start flex-wrap gap-3">
                <div>
                    <h2>Welcome, {employeeName}!</h2>
                    <p>Here's your meal ordering overview.</p>
                </div>

                <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="employee-dashboard-label">
                        <i className="bi bi-person-check" />
                        EMPLOYEE PORTAL
                    </span>

                    <button
                        type="button"
                        className="btn employee-dashboard-refresh"
                        onClick={() => loadDashboard(true)}
                        disabled={refreshing}
                    >
                        <i className={`bi bi-arrow-clockwise me-2 ${refreshing ? "weekly-spin" : ""}`} />
                        {refreshing ? "Refreshing..." : "Refresh"}
                    </button>
                </div>
            </div>

            {error && (
                <div className="alert alert-danger d-flex justify-content-between align-items-center gap-3">
                    <span>{error}</span>
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => loadDashboard(true)}
                        disabled={refreshing}
                    >
                        Retry
                    </button>
                </div>
            )}

            {loading ? (
                <div className="employee-dashboard-card text-center py-5">
                    <div className="spinner-border text-primary mb-3" />
                    <p className="mb-0 text-muted">
                        Loading your dashboard...
                    </p>
                </div>
            ) : (
                <>
                    <div className="row g-3 mb-4">
                        <div className="col-12 col-sm-6 col-xl-6">
                            <Link
                                to="/employee/menu"
                                className="employee-dashboard-stat"
                                style={{
                                    "--stat-color": "#315b91",
                                    "--stat-soft": "#eaf1fb",
                                }}
                                aria-label="Open the current weekly menu"
                            >
                                <div className="employee-dashboard-stat-top">
                                    <div className="employee-dashboard-stat-icon">
                                        <i className="bi bi-calendar2-week-fill" />
                                    </div>
                                    <i className="bi bi-arrow-up-right text-muted" />
                                </div>

                                <p>Current Menu</p>
                                <h3 className="fs-5">
                                    {menu ? "View Weekly Menu" : "Not Available"}
                                </h3>
                                <small>
                                    {menu
                                        ? "Tap here to view this week's meals"
                                        : "Check back when a menu is published"}
                                </small>
                            </Link>
                        </div>

                        <div className="col-12 col-sm-6 col-xl-6">
                            <div
                                className="employee-dashboard-stat"
                                style={{
                                    "--stat-color": "#26734d",
                                    "--stat-soft": "#eaf6ef",
                                }}
                            >
                                <div className="employee-dashboard-stat-top">
                                    <div className="employee-dashboard-stat-icon">
                                        <i className="bi bi-clipboard2-check-fill" />
                                    </div>
                                    <i className="bi bi-shield-check text-muted" />
                                </div>

                                <p>Order Status</p>
                                <div className="mt-1 mb-2">
                                    <span className={`employee-dashboard-status ${orderStatusClass}`}>
                                        {orderStatus}
                                    </span>
                                </div>
                                <small>Your current order</small>
                            </div>
                        </div>
                    </div>

                    <div className="employee-dashboard-card">
                        <button
                            type="button"
                            className="employee-dashboard-meals-toggle"
                            onClick={() => setSelectedMealsOpen(previous => !previous)}
                            aria-expanded={selectedMealsOpen}
                            aria-controls="employee-selected-meals-content"
                        >
                            <div>
                                <h5 className="mb-1">Your Selected Meals</h5>
                                <p className="employee-dashboard-muted mb-0">
                                    Your choices for the current week.
                                </p>
                            </div>

                            <span className="employee-dashboard-meals-count">
                                {selections.length} of 5 selected
                                <i className={`bi ${selectedMealsOpen ? "bi-chevron-up" : "bi-chevron-down"}`} />
                            </span>
                        </button>

                        {selectedMealsOpen && (
                            <div
                                id="employee-selected-meals-content"
                                className="employee-dashboard-meals-content"
                            >
                                {selections.length > 0 ? (
                                    <>
                                        <div className="table-responsive">
                                            <table className="table employee-dashboard-table">
                                                <thead>
                                                    <tr>
                                                        <th>Day</th>
                                                        <th>Selected Meal</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {selections.map(selection => (
                                                        <tr key={selection.menuDayId}>
                                                            <td>
                                                                <span className="employee-dashboard-day">
                                                                    <i className="bi bi-calendar-day me-2" />
                                                                    {selection.day}
                                                                </span>
                                                            </td>
                                                            <td className="fw-semibold">
                                                                {selection.mealName}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>

                                        {menu && (
                                            <div className="mt-3">
                                                <Link
                                                    to="/employee/menu"
                                                    className="btn btn-outline-primary btn-sm"
                                                >
                                                    <i className="bi bi-pencil-square me-2" />
                                                    View Weekly Menu
                                                </Link>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <div className="employee-dashboard-empty">
                                        <i className="bi bi-egg-fried" />
                                        <strong>No meals selected yet</strong>
                                        <p className="small mb-0 mt-1">
                                            Your meal selections will appear here.
                                        </p>

                                        {menu && (
                                            <Link
                                                to="/employee/menu"
                                                className="btn btn-outline-primary btn-sm mt-3"
                                            >
                                                View Weekly Menu
                                            </Link>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
