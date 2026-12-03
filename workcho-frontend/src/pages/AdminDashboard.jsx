
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";

const currencyFormatter = new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
});

const WEEKDAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
];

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
    if (!value) return "Not set";

    const hasTimezone = /Z$|[+-]\d{2}:\d{2}$/.test(value);
    const date = new Date(hasTimezone ? value : `${value}Z`);

    if (Number.isNaN(date.getTime())) return "Not set";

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

function getMenuStatus(status) {
    const normalized = String(status || "").toUpperCase();

    if (normalized === "PUBLISHED") {
        return { label: "Published", className: "status-published" };
    }

    if (normalized === "CLOSED") {
        return { label: "Closed", className: "status-closed" };
    }

    return {
        label: normalized || "Unknown",
        className: "status-default",
    };
}

function normalizeDay(value) {
    const day = String(value || "").trim().toUpperCase();

    return WEEKDAYS.find(weekday =>
        day.startsWith(weekday.toUpperCase())
    ) || null;
}

export default function AdminDashboard() {
    const [employees, setEmployees] = useState([]);
    const [orders, setOrders] = useState([]);
    const [menus, setMenus] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadDashboard = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const [employeeData, orderData, menuData] = await Promise.all([
                apiRequest("/employees"),
                apiRequest("/orders/admin"),
                apiRequest("/menus"),
            ]);

            setEmployees(Array.isArray(employeeData) ? employeeData : []);
            setOrders(Array.isArray(orderData) ? orderData : []);
            setMenus(Array.isArray(menuData) ? menuData : []);
        } catch (err) {
            setError(err.message || "Could not load dashboard information.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    const activeEmployees = useMemo(
        () => employees.filter(employee => employee.active !== false),
        [employees]
    );

    const currentMenu = useMemo(() => {
        return [...menus]
            .filter(menu =>
                ["PUBLISHED", "CLOSED"].includes(
                    String(menu.status || "").toUpperCase()
                )
            )
            .sort((a, b) =>
                String(b.weekStart || "").localeCompare(
                    String(a.weekStart || "")
                )
            )[0] || null;
    }, [menus]);

    const weeklyOrders = useMemo(() => {
        if (!currentMenu) return [];

        return orders.filter(order => {
            if (order.menuId != null) {
                return Number(order.menuId) === Number(currentMenu.id);
            }

            return (
                order.weekStart &&
                String(order.weekStart) === String(currentMenu.weekStart)
            );
        });
    }, [orders, currentMenu]);

    const submittedOrders = useMemo(
        () =>
            weeklyOrders.filter(order =>
                ["SUBMITTED", "LOCKED"].includes(
                    String(order.status || "").toUpperCase()
                )
            ),
        [weeklyOrders]
    );

    const totalMeals = submittedOrders.reduce(
        (total, order) => total + (order.selections?.length || 0),
        0
    );

    const totalDebit = submittedOrders.reduce(
        (total, order) => total + Number(order.totalDebit || 0),
        0
    );

    // Count submitted employee selections for each meal on each weekday.
    const dailyMealPopularity = useMemo(() => {
        const result = WEEKDAYS.map(day => ({
            day,
            meals: [],
            totalOrders: 0,
        }));

        submittedOrders.forEach(order => {
            (order.selections || []).forEach(selection => {
                const dayName = normalizeDay(
                    selection.day || selection.dayOfWeek
                );

                if (!dayName) return;

                const dayEntry = result.find(item => item.day === dayName);
                if (!dayEntry) return;

                const mealName =
                    selection.mealName ||
                    selection.foodOptionName ||
                    selection.foodName ||
                    "Unnamed meal";

                const mealKey = selection.foodOptionId != null
                    ? String(selection.foodOptionId)
                    : mealName.toLowerCase();

                let meal = dayEntry.meals.find(
                    item => item.key === mealKey
                );

                if (!meal) {
                    meal = {
                        key: mealKey,
                        name: mealName,
                        count: 0,
                    };

                    dayEntry.meals.push(meal);
                }

                meal.count += 1;
                dayEntry.totalOrders += 1;
            });
        });

        result.forEach(day => {
            day.meals.sort((a, b) => b.count - a.count);
        });

        return result;
    }, [submittedOrders]);

    const statistics = [
        {
            title: "Active Employees",
            value: activeEmployees.length,
            description: "Active employee accounts",
            icon: "bi-people-fill",
            theme: "navy",
        },
        {
            title: "Submitted Orders",
            value: submittedOrders.length,
            description: "Orders received this week",
            icon: "bi-clipboard-check-fill",
            theme: "blue",
        },
        {
            title: "Meals Selected",
            value: totalMeals,
            description: "Confirmed meal selections",
            icon: "bi-egg-fried",
            theme: "orange",
        },
        {
            title: "Total Meal Debits",
            value: currencyFormatter.format(totalDebit),
            description: "Current week's total",
            icon: "bi-wallet-fill",
            theme: "navy",
        },
    ];

    const menuStatus = currentMenu
        ? getMenuStatus(currentMenu.status)
        : null;

    return (
        <div className="admin-dashboard-page">
            <style>{`
                .admin-dashboard-page {
                    width: 100%;
                    color: #1e293b;
                }

                .dashboard-heading {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 16px;
                    margin-bottom: 25px;
                }

                .dashboard-heading h2 {
                    margin: 0 0 6px;
                    color: #172033;
                    font-size: 24px;
                    font-weight: 750;
                    letter-spacing: -.5px;
                }

                .dashboard-heading p {
                    margin: 0;
                    color: #64748b;
                    font-size: 13px;
                }

                .dashboard-refresh {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    padding: 10px 15px;
                    border: 1px solid #e2e8f0;
                    border-radius: 9px;
                    background: white;
                    color: #334155;
                    font-size: 12px;
                    font-weight: 650;
                    transition: .2s;
                }

                .dashboard-refresh:hover {
                    background: #f8fafc;
                    border-color: #cbd5e1;
                }

                .dashboard-refresh:disabled {
                    opacity: .6;
                    cursor: not-allowed;
                }

                .dashboard-spinning {
                    animation: dashboard-spin 1s linear infinite;
                }

                @keyframes dashboard-spin {
                    to { transform: rotate(360deg); }
                }

                .dashboard-error {
                    padding: 13px 16px;
                    margin-bottom: 20px;
                    border: 1px solid #fecaca;
                    border-radius: 9px;
                    background: #fef2f2;
                    color: #991b1b;
                    font-size: 13px;
                }

                .dashboard-error button {
                    margin-left: 12px;
                    border: 0;
                    background: transparent;
                    color: inherit;
                    font-weight: 700;
                }

                .dashboard-loading {
                    min-height: 300px;
                    display: flex;
                    flex-direction: column;
                    justify-content: center;
                    align-items: center;
                    gap: 12px;
                    color: #64748b;
                    font-size: 13px;
                }

                .dashboard-stats {
                    display: grid;
                    grid-template-columns: repeat(4, minmax(0, 1fr));
                    gap: 17px;
                    margin-bottom: 25px;
                }

                .dashboard-stat {
                    position: relative;
                    min-width: 0;
                    min-height: 165px;
                    padding: 20px;
                    overflow: hidden;
                    border: 1px solid #e8edf3;
                    border-radius: 13px;
                    background: white;
                    box-shadow: 0 3px 12px rgba(20, 35, 60, .025);
                    transition: transform .2s, box-shadow .2s;
                }

                .dashboard-stat:hover {
                    transform: translateY(-3px);
                    box-shadow: 0 9px 24px rgba(20, 35, 60, .07);
                }

                .dashboard-stat.navy {
                    --stat-color: #263c60;
                    --stat-soft: #eaf0f8;
                }

                .dashboard-stat.blue {
                    --stat-color: #3974b9;
                    --stat-soft: #eaf3ff;
                }

                .dashboard-stat.orange {
                    --stat-color: #df7546;
                    --stat-soft: #fff0e8;
                }

                .dashboard-stat-top {
                    position: relative;
                    z-index: 1;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                }

                .dashboard-stat-title {
                    color: #64748b;
                    font-size: 12px;
                    font-weight: 650;
                }

                .dashboard-stat-icon {
                    width: 46px;
                    height: 46px;
                    display: grid;
                    place-items: center;
                    flex-shrink: 0;
                    border: 1px solid var(--stat-soft);
                    border-radius: 14px;
                    background: var(--stat-soft);
                    color: var(--stat-color);
                    font-size: 19px;
                }

                .dashboard-stat-value {
                    position: relative;
                    z-index: 1;
                    margin: 17px 0 5px;
                    color: #172033;
                    font-size: 27px;
                    font-weight: 750;
                    letter-spacing: -.7px;
                    overflow-wrap: anywhere;
                }

                .dashboard-stat-description {
                    position: relative;
                    z-index: 1;
                    color: #94a3b8;
                    font-size: 11px;
                }

                .dashboard-content-grid {
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 18px;
                    margin-bottom: 20px;
                }

                .dashboard-panel {
                    min-width: 0;
                    padding: 22px;
                    border: 1px solid #e8edf3;
                    border-radius: 12px;
                    background: white;
                }

                .dashboard-panel-heading {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 19px;
                }

                .dashboard-panel-heading h5 {
                    margin: 0 0 5px;
                    color: #172033;
                    font-size: 14px;
                    font-weight: 750;
                }

                .dashboard-panel-heading p {
                    margin: 0;
                    color: #94a3b8;
                    font-size: 11px;
                }

                .dashboard-panel-icon {
                    width: 40px;
                    height: 40px;
                    display: grid;
                    place-items: center;
                    flex-shrink: 0;
                    border-radius: 12px;
                    background: #eaf0f8;
                    color: #263c60;
                    font-size: 17px;
                }

                .dashboard-menu-card {
                    padding: 19px;
                    border: 1px solid #e8edf3;
                    border-radius: 10px;
                    background: #fbfcfe;
                }

                .dashboard-menu-top {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 12px;
                }

                .dashboard-menu-top small {
                    color: #94a3b8;
                    font-size: 10px;
                    font-weight: 750;
                    letter-spacing: .7px;
                }

                .dashboard-menu-top h4 {
                    margin: 7px 0 0;
                    color: #172033;
                    font-size: 16px;
                    font-weight: 750;
                }

                .dashboard-status {
                    padding: 6px 10px;
                    border-radius: 20px;
                    font-size: 10px;
                    font-weight: 750;
                    white-space: nowrap;
                }

                .status-published {
                    background: #dcfce7;
                    color: #166534;
                }

                .status-closed {
                    background: #e2e8f0;
                    color: #334155;
                }

                .status-default {
                    background: #f1f5f9;
                    color: #64748b;
                }

                .dashboard-deadline {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 15px 0;
                    margin-top: 15px;
                    border-top: 1px solid #e8edf3;
                }

                .dashboard-deadline > i {
                    color: #64748b;
                    font-size: 18px;
                }

                .dashboard-deadline small,
                .dashboard-deadline strong {
                    display: block;
                }

                .dashboard-deadline small {
                    margin-bottom: 4px;
                    color: #94a3b8;
                    font-size: 10px;
                }

                .dashboard-deadline strong {
                    color: #334155;
                    font-size: 12px;
                }

                .dashboard-link {
                    display: inline-flex;
                    align-items: center;
                    gap: 7px;
                    margin-top: 10px;
                    color: #d96736;
                    font-size: 12px;
                    font-weight: 700;
                    text-decoration: none;
                }

                .dashboard-link:hover {
                    color: #b94e25;
                    text-decoration: underline;
                }

                .dashboard-empty {
                    padding: 28px 12px;
                    text-align: center;
                }

                .dashboard-empty > i {
                    display: block;
                    margin-bottom: 12px;
                    color: #94a3b8;
                    font-size: 27px;
                }

                .dashboard-empty h6 {
                    color: #334155;
                    font-size: 13px;
                    font-weight: 700;
                }

                .dashboard-empty p {
                    max-width: 290px;
                    margin: 6px auto 15px;
                    color: #94a3b8;
                    font-size: 11px;
                    line-height: 1.6;
                }

                .dashboard-primary-link {
                    display: inline-flex;
                    padding: 9px 14px;
                    border-radius: 7px;
                    background: #e87542;
                    color: white;
                    font-size: 11px;
                    font-weight: 650;
                    text-decoration: none;
                }

                .dashboard-primary-link:hover {
                    background: #d96736;
                    color: white;
                }

                /* Daily meal popularity */

                .meal-popularity-panel {
                    margin-bottom: 20px;
                }

                .meal-popularity-week {
                    color: #64748b;
                    font-size: 11px;
                    font-weight: 650;
                }

                .meal-popularity-days {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 14px;
                }

                .meal-day-card {
                    min-width: 0;
                    padding: 17px;
                    border: 1px solid #e8edf3;
                    border-radius: 10px;
                    background: #fbfcfe;
                }

                .meal-day-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 10px;
                    padding-bottom: 13px;
                    margin-bottom: 12px;
                    border-bottom: 1px solid #e8edf3;
                }

                .meal-day-header h6 {
                    margin: 0;
                    color: #263c60;
                    font-size: 13px;
                    font-weight: 750;
                }

                .meal-day-total {
                    padding: 5px 9px;
                    border-radius: 20px;
                    background: #eaf0f8;
                    color: #263c60;
                    font-size: 10px;
                    font-weight: 700;
                    white-space: nowrap;
                }

                .meal-popularity-list {
                    display: flex;
                    flex-direction: column;
                    gap: 13px;
                }

                .meal-popularity-item {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                }

                .meal-popularity-name {
                    min-width: 0;
                    color: #334155;
                    font-size: 12px;
                    font-weight: 600;
                    overflow-wrap: anywhere;
                }

                .meal-popularity-count {
    flex-shrink: 0;
    min-width: 62px;
    padding: 6px 9px;
    border-radius: 7px;
    background: #eaf3ff;
    color: #d96736;
    font-size: 11px;
    font-weight: 750;
    text-align: center;
}

                .meal-popularity-empty {
                    padding: 12px 0;
                    color: #94a3b8;
                    font-size: 11px;
                    line-height: 1.5;
                }

                .meal-popularity-footer {
                    display: flex;
                    align-items: center;
                    gap: 7px;
                    margin-top: 17px;
                    padding-top: 13px;
                    border-top: 1px solid #e8edf3;
                    color: #94a3b8;
                    font-size: 10px;
                }

                @media (max-width: 1100px) {
                    .dashboard-stats {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                    }
                }

                @media (max-width: 700px) {
                    .meal-popularity-days {
                        grid-template-columns: 1fr;
                    }
                }

                @media (max-width: 576px) {
                    .dashboard-heading {
                        align-items: flex-start;
                        flex-direction: column;
                    }

                    .dashboard-refresh {
                        width: 100%;
                    }

                    .dashboard-stats {
                        gap: 11px;
                    }

                    .dashboard-stat {
                        min-height: 150px;
                        padding: 15px;
                    }

                    .dashboard-stat-title {
                        font-size: 11px;
                    }

                    .dashboard-stat-icon {
                        width: 39px;
                        height: 39px;
                        border-radius: 11px;
                        font-size: 16px;
                    }

                    .dashboard-stat-value {
                        font-size: 22px;
                    }

                    .dashboard-stat-description {
                        font-size: 10px;
                    }

                    .dashboard-panel {
                        padding: 16px;
                    }

                    .dashboard-menu-top {
                        flex-direction: column;
                    }
                }

                @media (max-width: 360px) {
                    .dashboard-stats {
                        grid-template-columns: 1fr;
                    }
                }
            `}</style>

            <div className="dashboard-heading">
                <div>
                    <h2>Dashboard Overview</h2>
                    <p>Manage your employees, weekly menus and meal orders.</p>
                </div>

                <button
                    type="button"
                    className="dashboard-refresh"
                    onClick={loadDashboard}
                    disabled={loading}
                >
                    <i
                        className={`bi bi-arrow-clockwise ${
                            loading ? "dashboard-spinning" : ""
                        }`}
                    />
                    {loading ? "Refreshing..." : "Refresh"}
                </button>
            </div>

            {error && (
                <div className="dashboard-error">
                    <i className="bi bi-exclamation-circle me-2" />
                    {error}
                    <button type="button" onClick={loadDashboard}>
                        Try again
                    </button>
                </div>
            )}

            {loading ? (
                <div className="dashboard-loading">
                    <div className="spinner-border text-primary" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                    <span>Loading dashboard...</span>
                </div>
            ) : (
                <>
                    <div className="dashboard-stats">
                        {statistics.map(item => (
                            <div
                                className={`dashboard-stat ${item.theme}`}
                                key={item.title}
                            >
                                <div className="dashboard-stat-top">
                                    <span className="dashboard-stat-title">
                                        {item.title}
                                    </span>

                                    <div className="dashboard-stat-icon">
                                        <i className={`bi ${item.icon}`} />
                                    </div>
                                </div>

                                <h3 className="dashboard-stat-value">
                                    {item.value}
                                </h3>

                                <small className="dashboard-stat-description">
                                    {item.description}
                                </small>
                            </div>
                        ))}
                    </div>

                    <div className="dashboard-content-grid">
                        <section className="dashboard-panel">
                            <div className="dashboard-panel-heading">
                                <div>
                                    <h5>Current Weekly Menu</h5>
                                    <p>Latest published menu</p>
                                </div>

                                <span className="dashboard-panel-icon">
                                    <i className="bi bi-calendar-week" />
                                </span>
                            </div>

                            {currentMenu ? (
                                <div className="dashboard-menu-card">
                                    <div className="dashboard-menu-top">
                                        <div>
                                            <small>MENU PERIOD</small>
                                            <h4>
                                                {formatDate(currentMenu.weekStart)}
                                                {" – "}
                                                {formatDate(currentMenu.weekEnd)}
                                            </h4>
                                        </div>

                                        <span
                                            className={`dashboard-status ${menuStatus.className}`}
                                        >
                                            {menuStatus.label}
                                        </span>
                                    </div>

                                    <div className="dashboard-deadline">
                                        <i className="bi bi-clock" />
                                        <div>
                                            <small>Ordering deadline</small>
                                            <strong>
                                                {formatDateTime(
                                                    currentMenu.orderingClosesAt
                                                )}
                                            </strong>
                                        </div>
                                    </div>

                                    <Link
                                        to="/admin/menu"
                                        className="dashboard-link"
                                    >
                                        Manage weekly menu
                                        <i className="bi bi-arrow-right" />
                                    </Link>
                                </div>
                            ) : (
                                <div className="dashboard-empty">
                                    <i className="bi bi-calendar-plus" />
                                    <h6>No published menu</h6>
                                    <p>
                                        Create and publish a weekly menu to start
                                        receiving employee orders.
                                    </p>

                                    <Link
                                        to="/admin/menu"
                                        className="dashboard-primary-link"
                                    >
                                        Create weekly menu
                                    </Link>
                                </div>
                            )}
                        </section>
                    </div>

                    {/* Daily Meal Popularity */}
                    <section className="dashboard-panel meal-popularity-panel">
                        <div className="dashboard-panel-heading">
                            <div>
                                <h5>Daily Meal Popularity</h5>
                                <p>
                                    See how many employees selected each meal
                                    during the week.
                                </p>
                            </div>

                            <span className="dashboard-panel-icon">
                                <i className="bi bi-bar-chart-line" />
                            </span>
                        </div>

                        {!currentMenu ? (
                            <div className="dashboard-empty">
                                <i className="bi bi-calendar-week" />
                                <h6>No weekly menu available</h6>
                                <p>
                                    Publish a weekly menu to view daily meal
                                    selections.
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="meal-popularity-days">
                                    {dailyMealPopularity.map(day => (
                                        <div
                                            className="meal-day-card"
                                            key={day.day}
                                        >
                                            <div className="meal-day-header">
                                                <h6>{day.day}</h6>
                                                <span className="meal-day-total">
                                                    {day.totalOrders}{" "}
                                                    {day.totalOrders === 1
                                                        ? "selection"
                                                        : "selections"}
                                                </span>
                                            </div>

                                            {day.meals.length > 0 ? (
                                                <div className="meal-popularity-list">
                                                    {day.meals.map(meal => (
                                                        <div
                                                            className="meal-popularity-item"
                                                            key={meal.key}
                                                        >
                                                            <span className="meal-popularity-name">
                                                                {meal.name}
                                                            </span>

                                                            <span className="meal-popularity-count">
    {meal.count}{" "}
    {meal.count === 1 ? "order" : "orders"}
</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="meal-popularity-empty">
                                                    No submitted meal selections
                                                    for this day yet.
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                <div className="meal-popularity-footer">
                                    <i className="bi bi-info-circle" />
                                    Counts are based on submitted and locked
                                    employee orders for the current menu.
                                </div>
                            </>
                        )}
                    </section>
                </>
            )}
        </div>
    );
}
