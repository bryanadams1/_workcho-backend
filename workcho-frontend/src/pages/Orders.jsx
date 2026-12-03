
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";

function formatCurrency(amount) {
    return new Intl.NumberFormat("en-GH", {
        style: "currency",
        currency: "GHS",
    }).format(Number(amount ?? 0));
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(`${String(value).substring(0, 10)}T00:00:00Z`);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}

function formatDateTime(value) {
    if (!value) return "—";

    const hasTimezone = /Z$|[+-]\d{2}:\d{2}$/.test(value);
    const date = new Date(hasTimezone ? value : `${value}Z`);

    if (Number.isNaN(date.getTime())) return "—";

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

function getStatusDetails(status) {
    switch (String(status || "").toUpperCase()) {
        case "SUBMITTED":
            return {
                label: "Submitted",
                className: "bg-success-subtle text-success",
            };

        case "LOCKED":
            return {
                label: "Locked",
                className: "bg-secondary-subtle text-secondary",
            };

        case "DRAFT":
            return {
                label: "Draft",
                className: "bg-warning-subtle text-warning-emphasis",
            };

        default:
            return {
                label: status || "Unknown",
                className: "bg-light text-dark",
            };
    }
}

export default function Orders() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [expandedOrderId, setExpandedOrderId] = useState(null);

    const fetchOrders = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await apiRequest("/orders/admin");

            setOrders(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || "Could not load orders.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchOrders();
    }, [fetchOrders]);

    const filteredOrders = useMemo(() => {
        const term = search.trim().toLowerCase();

        return orders.filter(order => {
            const matchesSearch =
                !term ||
                order.employeeName?.toLowerCase().includes(term) ||
                order.employeeId?.toLowerCase().includes(term) ||
                order.email?.toLowerCase().includes(term);

            const matchesStatus =
                statusFilter === "ALL" ||
                String(order.status).toUpperCase() === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [orders, search, statusFilter]);

    const submittedCount = orders.filter(order =>
        ["SUBMITTED", "LOCKED"].includes(
            String(order.status).toUpperCase()
        )
    ).length;

    const lockedCount = orders.filter(order =>
        String(order.status).toUpperCase() === "LOCKED"
    ).length;

    const draftCount = orders.filter(order =>
        String(order.status).toUpperCase() === "DRAFT"
    ).length;

    const totalDebits = orders.reduce(
        (total, order) => total + Number(order.totalDebit || 0),
        0
    );

    const filteredDebits = filteredOrders.reduce(
        (total, order) => total + Number(order.totalDebit || 0),
        0
    );

    const statistics = [
        {
            title: "Total Orders",
            value: orders.length,
            description: "All employee orders",
            icon: "bi-receipt",
            color: "primary",
        },
        {
            title: "Submitted Orders",
            value: submittedCount,
            description: "Submitted and locked",
            icon: "bi-check-circle",
            color: "success",
        },
        {
            title: "Draft Orders",
            value: draftCount,
            description: "Not yet submitted",
            icon: "bi-pencil-square",
            color: "warning",
        },
        {
            title: "Total Meal Debits",
            value: formatCurrency(totalDebits),
            description: "Across all orders",
            icon: "bi-cash-stack",
            color: "primary",
        },
    ];

    function toggleOrder(orderId) {
        setExpandedOrderId(current =>
            current === orderId ? null : orderId
        );
    }

    function clearFilters() {
        setSearch("");
        setStatusFilter("ALL");
        setExpandedOrderId(null);
    }

    return (
        <div className="admin-orders-page">

            <style>{`
                .admin-orders-page {
                    width: 100%;
                }

                .admin-orders-page .order-stat-card {
                    height: 100%;
                    min-height: 135px;
                }

                .admin-orders-page .order-stat-icon {
                    width: 42px;
                    height: 42px;
                    border-radius: 10px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 19px;
                }

                .admin-orders-page .order-stat-icon.primary {
                    background: #eff6ff;
                    color: #2563eb;
                }

                .admin-orders-page .order-stat-icon.success {
                    background: #ecfdf5;
                    color: #059669;
                }

                .admin-orders-page .order-stat-icon.warning {
                    background: #fffbeb;
                    color: #d97706;
                }

                .admin-orders-page .order-stat-icon.secondary {
                    background: #f1f5f9;
                    color: #475569;
                }

                .admin-orders-page .orders-table th {
                    font-size: 12px;
                    font-weight: 600;
                    color: #64748b;
                    white-space: nowrap;
                    padding: 14px 12px;
                }

                .admin-orders-page .orders-table td {
                    padding: 15px 12px;
                    vertical-align: middle;
                }

                .admin-orders-page .order-row {
                    cursor: pointer;
                }

                .admin-orders-page .order-row:hover {
                    background: #f8fafc;
                }

                .admin-orders-page .order-details {
                    background: #f8fafc;
                }

                .admin-orders-page .order-detail-card {
                    background: white;
                    border: 1px solid #edf0f4;
                    border-radius: 10px;
                    padding: 15px;
                    height: 100%;
                }

                .admin-orders-page .order-meal-item {
                    display: flex;
                    justify-content: space-between;
                    gap: 12px;
                    padding: 11px 0;
                    border-bottom: 1px solid #edf0f4;
                }

                .admin-orders-page .order-meal-item:last-child {
                    border-bottom: 0;
                }

                .admin-orders-page .orders-total-bar {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 15px;
                    padding: 18px;
                    border-top: 1px solid #edf0f4;
                    background: #fafbfc;
                }

                .admin-orders-page .orders-empty {
                    padding: 50px 20px;
                    text-align: center;
                }

                .admin-orders-page .orders-empty i {
                    font-size: 40px;
                    color: #94a3b8;
                }

                @media (max-width: 576px) {
                    .admin-orders-page .orders-heading {
                        align-items: flex-start !important;
                        flex-direction: column;
                    }

                    .admin-orders-page .orders-heading button {
                        width: 100%;
                    }

                    .admin-orders-page .orders-total-bar {
                        align-items: flex-start;
                        flex-direction: column;
                    }
                }
            `}</style>

            {/* Heading */}
            <div className="page-heading orders-heading">
                <div>
                    <h2>Orders</h2>
                    <p>
                        Review employee meal orders and debit amounts.
                    </p>
                </div>

                <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={fetchOrders}
                    disabled={loading}
                >
                    <i className="bi bi-arrow-clockwise me-2"></i>
                    {loading ? "Refreshing..." : "Refresh"}
                </button>
            </div>

            {/* Error */}
            {error && (
                <div className="alert alert-danger">
                    {error}
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-danger ms-3"
                        onClick={fetchOrders}
                    >
                        Try Again
                    </button>
                </div>
            )}

            {/* Statistics */}
            <div className="row g-3 mb-4">
                {statistics.map(item => (
                    <div
                        className="col-12 col-sm-6 col-xl-3"
                        key={item.title}
                    >
                        <div className="stat-card order-stat-card">
                            <div className="d-flex justify-content-between align-items-start gap-2">
                                <div>
                                    <p>{item.title}</p>

                                    <h3 className="text-nowrap">
                                        {loading ? "..." : item.value}
                                    </h3>

                                    <small>{item.description}</small>
                                </div>

                                <div className={`order-stat-icon ${item.color}`}>
                                    <i className={`bi ${item.icon}`}></i>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Orders Table */}
            <div className="content-card">

                <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
                    <div>
                        <h5 className="mb-1">Employee Orders</h5>
                        <small className="text-muted">
                            Select an order to view its complete details.
                        </small>
                    </div>

                    <span className="badge bg-light text-dark">
                        {filteredOrders.length} records
                    </span>
                </div>

                {/* Search and Filters */}
                <div className="row g-3 mb-4">

                    <div className="col-12 col-md-7">
                        <div className="input-group">
                            <span className="input-group-text bg-white">
                                <i className="bi bi-search"></i>
                            </span>

                            <input
                                type="search"
                                className="form-control"
                                placeholder="Search name, employee ID or email..."
                                value={search}
                                onChange={event => setSearch(event.target.value)}
                            />
                        </div>
                    </div>

                    <div className="col-12 col-md-3">
                        <select
                            className="form-select"
                            value={statusFilter}
                            onChange={event => {
                                setStatusFilter(event.target.value);
                                setExpandedOrderId(null);
                            }}
                        >
                            <option value="ALL">All Orders</option>
                            <option value="SUBMITTED">Submitted</option>
                            <option value="LOCKED">Locked</option>
                            <option value="DRAFT">Draft</option>
                        </select>
                    </div>

                    <div className="col-12 col-md-2">
                        <button
                            type="button"
                            className="btn btn-outline-secondary w-100"
                            onClick={clearFilters}
                        >
                            Clear Filters
                        </button>
                    </div>

                </div>

                {loading ? (
                    <div className="text-center py-5">
                        <div className="spinner-border text-primary" role="status">
                            <span className="visually-hidden">Loading...</span>
                        </div>

                        <p className="text-muted mt-3 mb-0">
                            Loading employee orders...
                        </p>
                    </div>
                ) : filteredOrders.length === 0 ? (
                    <div className="orders-empty">
                        <i className="bi bi-receipt"></i>

                        <h5 className="mt-3">No Orders Found</h5>

                        <p className="text-muted">
                            Try changing your search or status filter.
                        </p>

                        {(search || statusFilter !== "ALL") && (
                            <button
                                className="btn btn-outline-primary"
                                onClick={clearFilters}
                            >
                                Clear Filters
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="table-responsive">
                            <table className="table table-hover align-middle orders-table mb-0">

                                <thead className="table-light">
                                    <tr>
                                        <th>Employee</th>
                                        <th>Week Starting</th>
                                        <th>Meals</th>
                                        <th>Days</th>
                                        <th>Total Debit</th>
                                        <th>Submitted At (GMT)</th>
                                        <th>Status</th>
                                        <th className="text-end">Details</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {filteredOrders.map(order => {
                                        const status = getStatusDetails(order.status);
                                        const expanded = expandedOrderId === order.orderId;

                                        return (
                                            <>
                                                <tr
                                                    key={order.orderId}
                                                    className="order-row"
                                                    onClick={() => toggleOrder(order.orderId)}
                                                >
                                                    <td>
                                                        <strong>
                                                            {order.employeeName || "Unknown employee"}
                                                        </strong>

                                                        <div className="small text-muted">
                                                            {order.employeeId}
                                                        </div>

                                                        <div className="small text-muted">
                                                            {order.email}
                                                        </div>
                                                    </td>

                                                    <td className="text-nowrap">
                                                        {formatDate(order.weekStart)}
                                                    </td>

                                                    <td>
                                                        {order.selections?.length || 0}
                                                    </td>

                                                    <td>
                                                        <span className="badge bg-light text-dark">
                                                            {order.daysOrdered ?? order.selections?.length ?? 0} / 5
                                                        </span>
                                                    </td>

                                                    <td className="text-nowrap">
                                                        <strong className="text-primary">
                                                            {formatCurrency(order.totalDebit)}
                                                        </strong>
                                                    </td>

                                                    <td className="small text-nowrap">
                                                        {formatDateTime(order.submittedAt)}
                                                    </td>

                                                    <td>
                                                        <span className={`badge rounded-pill ${status.className}`}>
                                                            {status.label}
                                                        </span>
                                                    </td>

                                                    <td className="text-end">
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-outline-primary"
                                                            onClick={event => {
                                                                event.stopPropagation();
                                                                toggleOrder(order.orderId);
                                                            }}
                                                        >
                                                            {expanded ? "Hide" : "View"}
                                                            <i className={`bi ${expanded ? "bi-chevron-up" : "bi-chevron-down"} ms-2`}></i>
                                                        </button>
                                                    </td>
                                                </tr>

                                                {expanded && (
                                                    <tr
                                                        key={`${order.orderId}-details`}
                                                        className="order-details"
                                                    >
                                                        <td colSpan="8">
                                                            <div className="row g-3 p-2">

                                                                <div className="col-12 col-lg-7">
                                                                    <div className="order-detail-card">
                                                                        <h6 className="fw-bold mb-3">
                                                                            <i className="bi bi-basket me-2"></i>
                                                                            Selected Meals
                                                                        </h6>

                                                                        {order.selections?.length ? (
                                                                            order.selections.map((meal, index) => (
                                                                                <div
                                                                                    className="order-meal-item"
                                                                                    key={`${order.orderId}-${meal.menuDayId ?? index}`}
                                                                                >
                                                                                    <div>
                                                                                        <strong>{meal.day}</strong>
                                                                                        <div className="small text-muted">
                                                                                            {meal.mealName}
                                                                                        </div>
                                                                                    </div>

                                                                                    <span className="badge bg-success-subtle text-success align-self-center">
                                                                                        Selected
                                                                                    </span>
                                                                                </div>
                                                                            ))
                                                                        ) : (
                                                                            <p className="text-muted mb-0">
                                                                                No meals selected.
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                <div className="col-12 col-lg-5">
                                                                    <div className="order-detail-card">
                                                                        <h6 className="fw-bold mb-3">
                                                                            <i className="bi bi-person me-2"></i>
                                                                            Employee Information
                                                                        </h6>

                                                                        <p className="mb-2">
                                                                            <small className="text-muted d-block">
                                                                                Employee Name
                                                                            </small>
                                                                            <strong>
                                                                                {order.employeeName || "—"}
                                                                            </strong>
                                                                        </p>

                                                                        <p className="mb-2">
                                                                            <small className="text-muted d-block">
                                                                                Employee ID
                                                                            </small>
                                                                            <strong>
                                                                                {order.employeeId || "—"}
                                                                            </strong>
                                                                        </p>

                                                                        <p className="mb-2">
                                                                            <small className="text-muted d-block">
                                                                                Email
                                                                            </small>
                                                                            <strong className="text-break">
                                                                                {order.email || "—"}
                                                                            </strong>
                                                                        </p>

                                                                        <hr />

                                                                        <p className="mb-2">
                                                                            <small className="text-muted d-block">
                                                                                Submission Date (GMT)
                                                                            </small>
                                                                            <strong>
                                                                                {formatDateTime(order.submittedAt)}
                                                                            </strong>
                                                                        </p>

                                                                        <p className="mb-0">
                                                                            <small className="text-muted d-block">
                                                                                Total Debit
                                                                            </small>
                                                                            <strong className="text-primary fs-5">
                                                                                {formatCurrency(order.totalDebit)}
                                                                            </strong>
                                                                        </p>
                                                                    </div>
                                                                </div>

                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Totals */}
                        <div className="orders-total-bar">
                            <div>
                                <small className="text-muted">
                                    Total debit for displayed orders
                                </small>

                                <h5 className="mb-0 text-primary">
                                    {formatCurrency(filteredDebits)}
                                </h5>
                            </div>

                            <div>
                                <small className="text-muted">
                                    Displaying
                                </small>

                                <h5 className="mb-0">
                                    {filteredOrders.length} orders
                                </h5>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
