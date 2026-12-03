
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest, downloadFile } from "../services/api";

function formatCurrency(amount) {
    return new Intl.NumberFormat("en-GH", {
        style: "currency",
        currency: "GHS",
        minimumFractionDigits: 2,
    }).format(Number(amount || 0));
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(`${String(value).substring(0, 10)}T00:00:00Z`);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}

function getStatusClass(status) {
    if (status === "LOCKED") return "secondary";
    if (status === "SUBMITTED") return "success";
    return "warning";
}

export default function Reports() {
    const [menus, setMenus] = useState([]);
    const [selectedMenuId, setSelectedMenuId] = useState("");
    const [report, setReport] = useState(null);

    const [loadingMenus, setLoadingMenus] = useState(true);
    const [loadingReport, setLoadingReport] = useState(false);
    const [downloading, setDownloading] = useState("");
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");

    const selectedMenu = useMemo(
        () => menus.find(menu => String(menu.id) === selectedMenuId),
        [menus, selectedMenuId]
    );

    const loadMenus = useCallback(async () => {
        try {
            setLoadingMenus(true);
            setError("");

            const data = await apiRequest("/menus");
            const availableMenus = (Array.isArray(data) ? data : [])
                .filter(menu =>
                    menu.status === "PUBLISHED" ||
                    menu.status === "CLOSED"
                )
                .sort((a, b) =>
                    new Date(b.weekStart) - new Date(a.weekStart)
                );

            setMenus(availableMenus);

            setSelectedMenuId(current =>
                availableMenus.some(menu => String(menu.id) === current)
                    ? current
                    : availableMenus.length
                        ? String(availableMenus[0].id)
                        : ""
            );
        } catch (err) {
            setError(err.message || "Failed to load weekly menus.");
        } finally {
            setLoadingMenus(false);
        }
    }, []);

    const loadReport = useCallback(async menuId => {
        if (!menuId) {
            setReport(null);
            return;
        }

        try {
            setLoadingReport(true);
            setError("");
            setReport(null);

            const data = await apiRequest(`/reports/weekly/${menuId}`);
            setReport(data);
        } catch (err) {
            setError(err.message || "Failed to load report.");
        } finally {
            setLoadingReport(false);
        }
    }, []);

    useEffect(() => {
        loadMenus();
    }, [loadMenus]);

    useEffect(() => {
        if (selectedMenuId) {
            loadReport(selectedMenuId);
        } else {
            setReport(null);
        }
    }, [selectedMenuId, loadReport]);

    async function handleDownload(type) {
        if (!selectedMenuId || downloading) return;

        try {
            setDownloading(type);
            setError("");

            const extension = type === "excel" ? "xlsx" : "pdf";

            await downloadFile(
                `/reports/weekly/${selectedMenuId}/${type}`,
                `WorkCho-Weekly-Report-${selectedMenuId}.${extension}`
            );
        } catch (err) {
            setError(
                err.message ||
                `Failed to download ${type.toUpperCase()} report.`
            );
        } finally {
            setDownloading("");
        }
    }

    const employeeOrders = report?.employeeOrders || [];
    const dailyMealCounts = report?.dailyMealCounts || [];
    const weeklySummary = report?.weeklySummary || [];

    const filteredOrders = useMemo(() => {
        const query = search.trim().toLowerCase();

        if (!query) return employeeOrders;

        return employeeOrders.filter(order =>
            [
                order.employeeName,
                order.employeeId,
                order.email,
                order.status,
            ].some(value =>
                String(value || "").toLowerCase().includes(query)
            )
        );
    }, [employeeOrders, search]);

    const totalDays = employeeOrders.reduce(
        (total, order) => total + Number(order.daysOrdered || 0),
        0
    );

    if (loadingMenus) {
        return (
            <div className="content-card text-center py-5">
                <div className="spinner-border text-primary" />
                <p className="text-muted mt-3 mb-0">
                    Loading reports...
                </p>
            </div>
        );
    }

    return (
        <div className="reports-page">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
                <div>
                    <span className="text-primary fw-semibold small">
                        SHARED SERVICES
                    </span>
                    <h2 className="fw-bold mb-1">Reports & Payroll</h2>
                    <p className="text-muted mb-0">
                        Review employee orders, meal counts and salary deductions.
                    </p>
                </div>

                <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() => loadReport(selectedMenuId)}
                    disabled={!selectedMenuId || loadingReport || downloading !== ""}
                >
                    <i className="bi bi-arrow-clockwise me-2" />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="alert alert-danger d-flex align-items-center justify-content-between gap-2">
                    <span>
                        <i className="bi bi-exclamation-circle me-2" />
                        {error}
                    </span>
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => setError("")}
                    >
                        Dismiss
                    </button>
                </div>
            )}

            <section className="content-card mb-4">
                <div className="d-flex align-items-center gap-3 mb-3">
                    <div className="report-stat-icon primary">
                        <i className="bi bi-calendar-week" />
                    </div>
                    <div>
                        <h5 className="fw-bold mb-1">Reporting Period</h5>
                        <p className="text-muted small mb-0">
                            Select a published or closed weekly menu.
                        </p>
                    </div>
                </div>

                <div className="row align-items-end g-3">
                    <div className="col-md-8">
                        <label htmlFor="reportMenu" className="form-label fw-semibold">
                            Weekly Menu
                        </label>
                        <select
                            id="reportMenu"
                            className="form-select"
                            value={selectedMenuId}
                            onChange={event => {
                                setSearch("");
                                setSelectedMenuId(event.target.value);
                            }}
                        >
                            <option value="">Select a week</option>
                            {menus.map(menu => (
                                <option key={menu.id} value={menu.id}>
                                    {formatDate(menu.weekStart)} – {formatDate(menu.weekEnd)}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="col-md-4">
                        {selectedMenu && (
                            <div className="d-flex justify-content-md-end align-items-center gap-2">
                                <span className="small text-muted">Menu status</span>
                                <span className={`badge ${
                                    selectedMenu.status === "CLOSED"
                                        ? "bg-secondary-subtle text-secondary"
                                        : "bg-success-subtle text-success"
                                }`}>
                                    {selectedMenu.status}
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {menus.length === 0 && (
                <div className="content-card text-center py-5">
                    <i className="bi bi-file-earmark-bar-graph display-5 text-muted" />
                    <h5 className="mt-3">No reports available</h5>
                    <p className="text-muted mb-0">
                        Published or closed weekly menus will appear here.
                    </p>
                </div>
            )}

            {loadingReport && (
                <div className="content-card text-center py-5">
                    <div className="spinner-border text-primary" />
                    <p className="text-muted mt-3 mb-0">
                        Preparing weekly report...
                    </p>
                </div>
            )}

            {!loadingReport && report && (
                <>
                    <section className="content-card mb-4">
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
                            <div>
                                <span className="text-primary small fw-semibold">
                                    WORKCHO REPORT
                                </span>
                                <h5 className="fw-bold mb-1">Weekly Report</h5>
                                <p className="text-muted mb-0">
                                    {formatDate(report.weekStart)} – {formatDate(report.weekEnd)}
                                </p>
                            </div>

                            <div className="d-flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    className="btn btn-outline-success"
                                    onClick={() => handleDownload("excel")}
                                    disabled={downloading !== ""}
                                >
                                    {downloading === "excel" ? (
                                        <>
                                            <span className="spinner-border spinner-border-sm me-2" />
                                            Preparing...
                                        </>
                                    ) : (
                                        <>
                                            <i className="bi bi-file-earmark-excel me-2" />
                                            Export Excel
                                        </>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    className="btn btn-outline-danger"
                                    onClick={() => handleDownload("pdf")}
                                    disabled={downloading !== ""}
                                >
                                    {downloading === "pdf" ? (
                                        <>
                                            <span className="spinner-border spinner-border-sm me-2" />
                                            Preparing...
                                        </>
                                    ) : (
                                        <>
                                            <i className="bi bi-file-earmark-pdf me-2" />
                                            Export PDF
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </section>

                    <div className="row g-3 mb-4">
                        <div className="col-6 col-xl-3">
                            <div className="card border-0 report-stat-card h-100">
                                <div className="card-body">
                                    <div className="report-stat-icon primary">
                                        <i className="bi bi-receipt" />
                                    </div>
                                    <p className="text-muted small mt-3 mb-1">
                                        Total Orders
                                    </p>
                                    <h3 className="fw-bold mb-0">
                                        {report.totalOrders ?? 0}
                                    </h3>
                                </div>
                            </div>
                        </div>

                        <div className="col-6 col-xl-3">
                            <div className="card border-0 report-stat-card h-100">
                                <div className="card-body">
                                    <div className="report-stat-icon success">
                                        <i className="bi bi-egg-fried" />
                                    </div>
                                    <p className="text-muted small mt-3 mb-1">
                                        Total Meals
                                    </p>
                                    <h3 className="fw-bold mb-0">
                                        {report.totalMeals ?? 0}
                                    </h3>
                                </div>
                            </div>
                        </div>

                        <div className="col-6 col-xl-3">
                            <div className="card border-0 report-stat-card h-100">
                                <div className="card-body">
                                    <div className="report-stat-icon warning">
                                        <i className="bi bi-calendar-check" />
                                    </div>
                                    <p className="text-muted small mt-3 mb-1">
                                        Days Ordered
                                    </p>
                                    <h3 className="fw-bold mb-0">{totalDays}</h3>
                                </div>
                            </div>
                        </div>

                        <div className="col-6 col-xl-3">
                            <div className="card border-0 report-stat-card h-100">
                                <div className="card-body">
                                    <div className="report-stat-icon purple">
                                        <i className="bi bi-cash-stack" />
                                    </div>
                                    <p className="text-muted small mt-3 mb-1">
                                        Total Employee Debit
                                    </p>
                                    <h4 className="fw-bold text-success mb-0 text-nowrap">
                                        {formatCurrency(report.totalDebit)}
                                    </h4>
                                </div>
                            </div>
                        </div>
                    </div>

                    <section className="content-card mb-4">
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
                            <div>
                                <h5 className="fw-bold mb-1">
                                    Employee Order Summary
                                </h5>
                                <p className="text-muted small mb-0">
                                    Individual employee orders and payroll deductions.
                                </p>
                            </div>

                            <div className="text-muted small">
                                {filteredOrders.length} of {employeeOrders.length} employees
                            </div>
                        </div>

                        <div className="mb-3">
                            <div className="input-group">
                                <span className="input-group-text bg-white">
                                    <i className="bi bi-search" />
                                </span>
                                <input
                                    type="search"
                                    className="form-control"
                                    placeholder="Search employee, ID, email or status..."
                                    value={search}
                                    onChange={event => setSearch(event.target.value)}
                                />
                                {search && (
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary"
                                        onClick={() => setSearch("")}
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="table-responsive">
                            <table className="table table-hover align-middle">
                                <thead className="table-light">
                                    <tr>
                                        <th>Employee</th>
                                        <th>Employee ID</th>
                                        <th>Days Ordered</th>
                                        <th>Total Debit</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredOrders.length > 0 ? (
                                        filteredOrders.map(order => (
                                            <tr key={order.orderId}>
                                                <td>
                                                    <div className="fw-semibold">
                                                        {order.employeeName}
                                                    </div>
                                                    <small className="text-muted">
                                                        {order.email}
                                                    </small>
                                                </td>
                                                <td>{order.employeeId}</td>
                                                <td>{order.daysOrdered}</td>
                                                <td className="fw-semibold text-nowrap">
                                                    {formatCurrency(order.totalDebit)}
                                                </td>
                                                <td>
                                                    <span className={`badge bg-${getStatusClass(order.status)}-subtle text-${getStatusClass(order.status)}`}>
                                                        {order.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="5" className="text-center text-muted py-4">
                                                {search
                                                    ? "No employees match your search."
                                                    : "No employee orders found."}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                                <tfoot className="table-light">
                                    <tr>
                                        <th colSpan="3">Organisation Total</th>
                                        <th className="text-nowrap">
                                            {formatCurrency(report.totalDebit)}
                                        </th>
                                        <th />
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </section>

                    <section className="content-card mb-4">
                        <div className="mb-3">
                            <h5 className="fw-bold mb-1">Daily Meal Counts</h5>
                            <p className="text-muted small mb-0">
                                Quantity of each meal ordered per weekday.
                            </p>
                        </div>

                        <div className="table-responsive">
                            <table className="table table-hover align-middle">
                                <thead className="table-light">
                                    <tr>
                                        <th>Date</th>
                                        <th>Day</th>
                                        <th>Meal</th>
                                        <th>Quantity</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {dailyMealCounts.length > 0 ? (
                                        dailyMealCounts.map((meal, index) => (
                                            <tr key={`${meal.menuDate}-${meal.mealName}-${index}`}>
                                                <td>{formatDate(meal.menuDate)}</td>
                                                <td>{meal.day}</td>
                                                <td className="fw-medium">
                                                    {meal.mealName}
                                                </td>
                                                <td>
                                                    <span className="badge bg-primary-subtle text-primary">
                                                        {meal.quantity}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="4" className="text-center text-muted py-4">
                                                No meal counts available.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className="content-card">
                        <div className="mb-3">
                            <h5 className="fw-bold mb-1">Weekly Payroll Summary</h5>
                            <p className="text-muted small mb-0">
                                Employee deductions for the selected week.
                            </p>
                        </div>

                        <div className="table-responsive">
                            <table className="table table-hover align-middle">
                                <thead className="table-light">
                                    <tr>
                                        <th>Employee ID</th>
                                        <th>Employee</th>
                                        <th>Days Ordered</th>
                                        <th>Total Debit</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {weeklySummary.length > 0 ? (
                                        weeklySummary.map((employee, index) => (
                                            <tr key={`${employee.employeeId}-${index}`}>
                                                <td>{employee.employeeId}</td>
                                                <td>{employee.employeeName}</td>
                                                <td>{employee.daysOrdered}</td>
                                                <td className="fw-semibold text-nowrap">
                                                    {formatCurrency(employee.totalDebit)}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="4" className="text-center text-muted py-4">
                                                No weekly summary available.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
