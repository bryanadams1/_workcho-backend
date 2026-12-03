
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";

function formatDate(value) {
    if (!value) return "—";

    const hasTimezone = /Z$|[+-]\d{2}:\d{2}$/.test(value);
    const date = new Date(hasTimezone ? value : `${value}Z`);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "UTC",
    }) + " GMT";
}

function getActionStyle(action) {
    const value = (action || "").toLowerCase();

    if (
        value.includes("delete") ||
        value.includes("deactivate") ||
        value.includes("failed")
    ) {
        return "danger";
    }

    if (
        value.includes("create") ||
        value.includes("register") ||
        value.includes("publish") ||
        value.includes("activate")
    ) {
        return "success";
    }

    if (
        value.includes("login") ||
        value.includes("logout") ||
        value.includes("otp")
    ) {
        return "info";
    }

    if (
        value.includes("update") ||
        value.includes("edit") ||
        value.includes("save")
    ) {
        return "warning";
    }

    return "secondary";
}

export default function AuditLogs() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [usernameFilter, setUsernameFilter] = useState("");
    const [actionFilter, setActionFilter] = useState("");

    const loadLogs = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await apiRequest("/audit");
            setLogs(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || "Could not load audit logs.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadLogs();
    }, [loadLogs]);

    const usernames = useMemo(
        () => [...new Set(logs.map(log => log.username).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b)),
        [logs]
    );

    const actions = useMemo(
        () => [...new Set(logs.map(log => log.action).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b)),
        [logs]
    );

    const sortedLogs = useMemo(
        () => [...logs].sort(
            (a, b) =>
                new Date(b.createdAt || 0).getTime() -
                new Date(a.createdAt || 0).getTime()
        ),
        [logs]
    );

    const filteredLogs = useMemo(() => {
        const query = search.trim().toLowerCase();

        return sortedLogs.filter(log => {
            const matchesUsername =
                !usernameFilter || log.username === usernameFilter;

            const matchesAction =
                !actionFilter || log.action === actionFilter;

            const matchesSearch =
                !query ||
                (log.username || "").toLowerCase().includes(query) ||
                (log.action || "").toLowerCase().includes(query) ||
                (log.details || "").toLowerCase().includes(query) ||
                String(log.id || "").includes(query);

            return matchesUsername && matchesAction && matchesSearch;
        });
    }, [sortedLogs, search, usernameFilter, actionFilter]);

    const latestActivity = sortedLogs.length
        ? formatDate(sortedLogs[0].createdAt)
        : "—";

    const hasFilters = Boolean(search || usernameFilter || actionFilter);

    function clearFilters() {
        setSearch("");
        setUsernameFilter("");
        setActionFilter("");
    }

    return (
        <div className="audit-page">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                <div>
                    <span className="text-primary fw-semibold small">
                        SYSTEM MONITORING
                    </span>
                    <h2 className="fw-bold mb-1">Audit Logs</h2>
                    <p className="text-muted mb-0">
                        Monitor administrative actions and system activity.
                    </p>
                </div>

                <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={loadLogs}
                    disabled={loading}
                >
                    {loading ? (
                        <>
                            <span className="spinner-border spinner-border-sm me-2" />
                            Refreshing...
                        </>
                    ) : (
                        <>
                            <i className="bi bi-arrow-clockwise me-2" />
                            Refresh Logs
                        </>
                    )}
                </button>
            </div>

            {error && (
                <div className="alert alert-danger d-flex justify-content-between align-items-center gap-2">
                    <span>
                        <i className="bi bi-exclamation-circle me-2" />
                        {error}
                    </span>
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={loadLogs}
                        disabled={loading}
                    >
                        Try Again
                    </button>
                </div>
            )}

            <div className="row g-3 mb-4">
                <div className="col-12 col-md-4">
                    <div className="card border-0 report-stat-card h-100">
                        <div className="card-body">
                            <div className="report-stat-icon primary">
                                <i className="bi bi-journal-text" />
                            </div>
                            <p className="text-muted small mt-3 mb-1">
                                Total Records
                            </p>
                            <h3 className="fw-bold mb-0">{logs.length}</h3>
                            <small className="text-muted">
                                Recorded system activities
                            </small>
                        </div>
                    </div>
                </div>

                <div className="col-12 col-md-4">
                    <div className="card border-0 report-stat-card h-100">
                        <div className="card-body">
                            <div className="report-stat-icon success">
                                <i className="bi bi-people" />
                            </div>
                            <p className="text-muted small mt-3 mb-1">
                                Users Recorded
                            </p>
                            <h3 className="fw-bold mb-0">{usernames.length}</h3>
                            <small className="text-muted">
                                Unique users in audit history
                            </small>
                        </div>
                    </div>
                </div>

                <div className="col-12 col-md-4">
                    <div className="card border-0 report-stat-card h-100">
                        <div className="card-body">
                            <div className="report-stat-icon warning">
                                <i className="bi bi-clock-history" />
                            </div>
                            <p className="text-muted small mt-3 mb-1">
                                Latest Activity
                            </p>
                            <h6 className="fw-bold mb-1">
                                {logs.length ? latestActivity : "No activity"}
                            </h6>
                            <small className="text-muted">
                                Displayed in GMT / UTC
                            </small>
                        </div>
                    </div>
                </div>
            </div>

            <section className="content-card">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                    <div>
                        <h5 className="fw-bold mb-1">Activity History</h5>
                        <p className="text-muted small mb-0">
                            Showing {filteredLogs.length} of {logs.length} records
                        </p>
                    </div>

                    {hasFilters && (
                        <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={clearFilters}
                        >
                            <i className="bi bi-x-circle me-1" />
                            Clear Filters
                        </button>
                    )}
                </div>

                <div className="row g-2 mb-4">
                    <div className="col-12 col-lg-5">
                        <div className="input-group">
                            <span className="input-group-text bg-white">
                                <i className="bi bi-search" />
                            </span>
                            <input
                                type="search"
                                className="form-control"
                                placeholder="Search user, action, details or ID..."
                                value={search}
                                onChange={event => setSearch(event.target.value)}
                            />
                        </div>
                    </div>

                    <div className="col-12 col-md-6 col-lg-3">
                        <select
                            className="form-select"
                            value={usernameFilter}
                            onChange={event => setUsernameFilter(event.target.value)}
                        >
                            <option value="">All Users</option>
                            {usernames.map(username => (
                                <option key={username} value={username}>
                                    {username}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="col-12 col-md-6 col-lg-4">
                        <select
                            className="form-select"
                            value={actionFilter}
                            onChange={event => setActionFilter(event.target.value)}
                        >
                            <option value="">All Activity Types</option>
                            {actions.map(action => (
                                <option key={action} value={action}>
                                    {action}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {loading ? (
                    <div className="text-center py-5">
                        <div className="spinner-border text-primary" />
                        <p className="text-muted mt-3 mb-0">
                            Loading audit records...
                        </p>
                    </div>
                ) : !error && filteredLogs.length === 0 ? (
                    <div className="text-center py-5">
                        <i className="bi bi-journal-x display-5 text-muted" />
                        <h6 className="fw-bold mt-3">
                            No audit records found
                        </h6>
                        <p className="text-muted mb-0">
                            {hasFilters
                                ? "Try changing your search or filters."
                                : "System activity will appear here when recorded."}
                        </p>
                    </div>
                ) : !error ? (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th className="small text-muted py-3">RECORD</th>
                                    <th className="small text-muted py-3">USER</th>
                                    <th className="small text-muted py-3">ACTION</th>
                                    <th className="small text-muted py-3">DETAILS</th>
                                    <th className="small text-muted py-3 text-nowrap">
                                        DATE & TIME (GMT)
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredLogs.map(log => {
                                    const style = getActionStyle(log.action);

                                    return (
                                        <tr key={log.id}>
                                            <td className="text-muted small">
                                                #{log.id}
                                            </td>

                                            <td>
                                                <span className="fw-semibold">
                                                    {log.username || "Unknown"}
                                                </span>
                                            </td>

                                            <td>
                                                <span className={`badge rounded-pill bg-${style}-subtle text-${style} px-3 py-2`}>
                                                    {log.action || "Unknown"}
                                                </span>
                                            </td>

                                            <td style={{ minWidth: "240px" }}>
                                                <span className="text-secondary small">
                                                    {log.details || "No additional details"}
                                                </span>
                                            </td>

                                            <td className="text-muted small text-nowrap">
                                                {formatDate(log.createdAt)}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : null}
            </section>

            <p className="text-muted small mt-3 mb-0">
                <i className="bi bi-shield-check me-1" />
                Audit records are displayed newest first. All timestamps use GMT / UTC.
            </p>
        </div>
    );
}
