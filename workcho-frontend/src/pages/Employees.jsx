import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";

const EMPTY_FORM = {
    employeeId: "",
    fullName: "",
    email: "",
    department: "",
};

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function getInitials(name) {
    return String(name || "Employee")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part.charAt(0).toUpperCase())
        .join("");
}

export default function Employees() {
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [actionLoadingId, setActionLoadingId] = useState(null);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");

    const [showModal, setShowModal] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [formError, setFormError] = useState("");

    const loadEmployees = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await apiRequest("/employees");

            setEmployees(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || "Could not load employees.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadEmployees();
    }, [loadEmployees]);

    const filteredEmployees = useMemo(() => {
        const query = search.trim().toLowerCase();

        return employees.filter(employee => {
            const matchesSearch =
                !query ||
                String(employee.employeeId || "").toLowerCase().includes(query) ||
                String(employee.fullName || "").toLowerCase().includes(query) ||
                String(employee.email || "").toLowerCase().includes(query) ||
                String(employee.department || "").toLowerCase().includes(query);

            const matchesStatus =
                statusFilter === "ALL" ||
                (statusFilter === "ACTIVE" && employee.active === true) ||
                (statusFilter === "INACTIVE" && employee.active === false);

            return matchesSearch && matchesStatus;
        });
    }, [employees, search, statusFilter]);

    const activeCount = employees.filter(
        employee => employee.active === true
    ).length;

    const inactiveCount = employees.length - activeCount;

    function openAddModal() {
        setEditingEmployee(null);
        setForm({ ...EMPTY_FORM });
        setFormError("");
        setShowModal(true);
    }

    function openEditModal(employee) {
        setEditingEmployee(employee);

        setForm({
            employeeId: employee.employeeId || "",
            fullName: employee.fullName || "",
            email: employee.email || "",
            department: employee.department || "",
        });

        setFormError("");
        setShowModal(true);
    }

    function closeModal() {
        if (saving) return;

        setShowModal(false);
        setEditingEmployee(null);
        setForm({ ...EMPTY_FORM });
        setFormError("");
    }

    function handleInputChange(event) {
        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: value,
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();

        setFormError("");
        setSuccess("");

        const employeeId = form.employeeId.trim();
        const fullName = form.fullName.trim();
        const email = form.email.trim();
        const department = form.department.trim();

        if (!employeeId || !fullName || !email) {
            setFormError(
                "Employee ID, full name and email are required."
            );
            return;
        }

        try {
            setSaving(true);

            const payload = {
                employeeId,
                fullName,
                email,
                department,
            };

            if (editingEmployee) {
                await apiRequest(`/employees/${editingEmployee.id}`, {
                    method: "PUT",
                    body: JSON.stringify(payload),
                });

                setSuccess("Employee details updated successfully.");
            } else {
                await apiRequest("/employees", {
                    method: "POST",
                    body: JSON.stringify(payload),
                });

                setSuccess(
                    "Employee added successfully. They can create their login account through OTP registration."
                );
            }

            setShowModal(false);
            setEditingEmployee(null);
            setForm({ ...EMPTY_FORM });

            await loadEmployees();
        } catch (err) {
            setFormError(err.message || "Could not save employee.");
        } finally {
            setSaving(false);
        }
    }

    async function toggleEmployeeStatus(employee) {
        if (actionLoadingId !== null) return;

        const nextStatus = !employee.active;
        const action = nextStatus ? "activate" : "deactivate";

        const confirmed = window.confirm(
            `Are you sure you want to ${action} ${employee.fullName}?`
        );

        if (!confirmed) return;

        setError("");
        setSuccess("");
        setActionLoadingId(employee.id);

        try {
            await apiRequest(`/employees/${employee.id}/status`, {
                method: "PATCH",
                body: JSON.stringify({ active: nextStatus }),
            });

            setSuccess(
                `${employee.fullName} has been ${
                    nextStatus ? "activated" : "deactivated"
                } successfully.`
            );

            await loadEmployees();
        } catch (err) {
            setError(err.message || `Could not ${action} employee.`);
        } finally {
            setActionLoadingId(null);
        }
    }

    return (
        <div className="employees-page">

            <style>{`
                .employees-page {
                    width: 100%;
                    color: #1e293b;
                }

                .employees-page-heading {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 20px;
                    margin-bottom: 27px;
                }

                .employees-eyebrow {
                    display: block;
                    color: #64748b;
                    font-size: 10px;
                    font-weight: 700;
                    letter-spacing: 1.2px;
                    margin-bottom: 7px;
                }

                .employees-page-heading h2 {
                    color: #172033;
                    font-size: 25px;
                    font-weight: 750;
                    letter-spacing: -.6px;
                    margin-bottom: 6px;
                }

                .employees-page-heading p {
                    color: #64748b;
                    font-size: 13px;
                    margin: 0;
                }

                .employees-primary-button {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 9px;
                    padding: 11px 16px;
                    border: 1px solid #2563eb;
                    border-radius: 8px;
                    background: #2563eb;
                    color: white;
                    font-size: 12px;
                    font-weight: 650;
                    transition: .2s;
                }

                .employees-primary-button:hover:not(:disabled) {
                    background: #1d4ed8;
                    border-color: #1d4ed8;
                }

                .employees-primary-button:disabled {
                    opacity: .65;
                    cursor: not-allowed;
                }

                .employees-message {
                    display: flex;
                    align-items: center;
                    gap: 11px;
                    padding: 12px 15px;
                    margin-bottom: 17px;
                    border-radius: 8px;
                    font-size: 12px;
                }

                .employees-message.error {
                    border: 1px solid #fecaca;
                    background: #fef2f2;
                    color: #991b1b;
                }

                .employees-message.success {
                    border: 1px solid #bbf7d0;
                    background: #f0fdf4;
                    color: #166534;
                }

                .employees-message button {
                    margin-left: auto;
                    border: 0;
                    background: transparent;
                    color: inherit;
                }

                .employees-stat-grid {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 16px;
                    margin-bottom: 22px;
                }

                .employees-stat-card {
                    display: flex;
                    align-items: center;
                    gap: 15px;
                    min-width: 0;
                    padding: 19px;
                    background: white;
                    border: 1px solid #e8edf3;
                    border-radius: 11px;
                }

                .employees-stat-icon {
                    width: 45px;
                    height: 45px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    border-radius: 11px;
                    font-size: 19px;
                }

                .employees-stat-icon.blue {
                    background: #eff6ff;
                    color: #2563eb;
                }

                .employees-stat-icon.green {
                    background: #ecfdf5;
                    color: #059669;
                }

                .employees-stat-icon.orange {
                    background: #fff7ed;
                    color: #ea580c;
                }

                .employees-stat-card span,
                .employees-stat-card strong,
                .employees-stat-card small {
                    display: block;
                }

                .employees-stat-card span {
                    color: #64748b;
                    font-size: 11px;
                    font-weight: 600;
                }

                .employees-stat-card strong {
                    margin: 5px 0 3px;
                    color: #172033;
                    font-size: 24px;
                    font-weight: 750;
                }

                .employees-stat-card small {
                    color: #94a3b8;
                    font-size: 10px;
                }

                .employees-content-panel {
                    overflow: hidden;
                    background: white;
                    border: 1px solid #e8edf3;
                    border-radius: 11px;
                }

                .employees-panel-heading {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 15px;
                    padding: 20px 21px;
                    border-bottom: 1px solid #edf0f4;
                }

                .employees-panel-heading h5 {
                    margin: 0 0 5px;
                    color: #172033;
                    font-size: 14px;
                    font-weight: 700;
                }

                .employees-panel-heading p {
                    margin: 0;
                    color: #94a3b8;
                    font-size: 11px;
                }

                .employees-record-count {
                    padding: 6px 10px;
                    border-radius: 20px;
                    background: #f1f5f9;
                    color: #475569;
                    font-size: 10px;
                    font-weight: 650;
                    white-space: nowrap;
                }

                .employees-toolbar {
                    display: flex;
                    align-items: center;
                    gap: 11px;
                    padding: 17px 21px;
                    border-bottom: 1px solid #edf0f4;
                }

                .employees-search {
                    position: relative;
                    display: flex;
                    align-items: center;
                    flex: 1;
                    min-width: 180px;
                }

                .employees-search > i {
                    position: absolute;
                    left: 13px;
                    color: #94a3b8;
                    font-size: 13px;
                    pointer-events: none;
                }

                .employees-search input {
                    width: 100%;
                    height: 40px;
                    padding: 0 36px;
                    border: 1px solid #dce3eb;
                    border-radius: 7px;
                    outline: none;
                    color: #334155;
                    background: white;
                    font-size: 11px;
                }

                .employees-search input:focus,
                .employees-filter:focus {
                    border-color: #93c5fd;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, .09);
                }

                .employees-search input::placeholder {
                    color: #94a3b8;
                }

                .employees-search button {
                    position: absolute;
                    right: 10px;
                    border: 0;
                    background: transparent;
                    color: #94a3b8;
                    font-size: 11px;
                }

                .employees-filter {
                    height: 40px;
                    min-width: 135px;
                    padding: 0 11px;
                    border: 1px solid #dce3eb;
                    border-radius: 7px;
                    outline: none;
                    background: white;
                    color: #475569;
                    font-size: 11px;
                }

                .employees-refresh-button {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    height: 40px;
                    padding: 0 13px;
                    border: 1px solid #dce3eb;
                    border-radius: 7px;
                    background: white;
                    color: #475569;
                    font-size: 11px;
                    font-weight: 600;
                }

                .employees-refresh-button:hover:not(:disabled) {
                    background: #f8fafc;
                }

                .employees-refresh-button:disabled {
                    opacity: .6;
                }

                .employees-spin {
                    animation: employees-spin 1s linear infinite;
                }

                @keyframes employees-spin {
                    to { transform: rotate(360deg); }
                }

                .employees-table-wrapper {
                    width: 100%;
                    overflow-x: auto;
                }

                .employees-table {
                    width: 100%;
                    min-width: 850px;
                    margin: 0;
                    border-collapse: collapse;
                }

                .employees-table th {
                    padding: 14px 15px;
                    background: #f8fafc;
                    color: #64748b;
                    font-size: 10px;
                    font-weight: 700;
                    letter-spacing: .4px;
                    text-align: left;
                    text-transform: uppercase;
                    white-space: nowrap;
                }

                .employees-table td {
                    padding: 14px 15px;
                    border-top: 1px solid #f1f5f9;
                    color: #475569;
                    font-size: 11px;
                    vertical-align: middle;
                }

                .employees-table tbody tr:hover {
                    background: #fbfdff;
                }

                .employees-person {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    min-width: 160px;
                }

                .employees-avatar {
                    width: 34px;
                    height: 34px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    border-radius: 9px;
                    background: #eff6ff;
                    color: #2563eb;
                    font-size: 10px;
                    font-weight: 750;
                }

                .employees-person strong {
                    color: #334155;
                    font-size: 11px;
                    font-weight: 650;
                }

                .employees-id {
                    display: inline-flex;
                    padding: 5px 8px;
                    border-radius: 5px;
                    background: #f1f5f9;
                    color: #475569;
                    font-size: 10px;
                    font-weight: 650;
                }

                .employees-email {
                    color: #64748b !important;
                }

                .employees-date {
                    white-space: nowrap;
                }

                .employees-status {
                    display: inline-flex;
                    align-items: center;
                    gap: 7px;
                    padding: 6px 9px;
                    border-radius: 20px;
                    font-size: 10px;
                    font-weight: 650;
                    white-space: nowrap;
                }

                .employees-status > span {
                    width: 6px;
                    height: 6px;
                    border-radius: 50%;
                }

                .employees-status.active {
                    background: #dcfce7;
                    color: #166534;
                }

                .employees-status.active > span {
                    background: #16a34a;
                }

                .employees-status.inactive {
                    background: #f1f5f9;
                    color: #64748b;
                }

                .employees-status.inactive > span {
                    background: #94a3b8;
                }

                .employees-row-actions {
                    display: flex;
                    align-items: center;
                    gap: 7px;
                    white-space: nowrap;
                }

                .employees-edit-button,
                .employees-status-button {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 5px;
                    min-height: 29px;
                    padding: 5px 8px;
                    border: 1px solid #dce3eb;
                    border-radius: 6px;
                    background: white;
                    font-size: 10px;
                    font-weight: 600;
                }

                .employees-edit-button {
                    color: #2563eb;
                }

                .employees-edit-button:hover {
                    background: #eff6ff;
                    border-color: #bfdbfe;
                }

                .employees-status-button.deactivate {
                    color: #b91c1c;
                    border-color: #fecaca;
                }

                .employees-status-button.deactivate:hover {
                    background: #fef2f2;
                }

                .employees-status-button.activate {
                    color: #15803d;
                    border-color: #bbf7d0;
                }

                .employees-status-button.activate:hover {
                    background: #f0fdf4;
                }

                .employees-status-button:disabled {
                    opacity: .5;
                    cursor: not-allowed;
                }

                .employees-table-footer {
                    padding: 13px 21px;
                    border-top: 1px solid #edf0f4;
                    color: #94a3b8;
                    font-size: 10px;
                }

                .employees-loading,
                .employees-empty {
                    min-height: 240px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    padding: 30px;
                    text-align: center;
                }

                .employees-loading p {
                    margin-top: 13px;
                    color: #64748b;
                    font-size: 12px;
                }

                .employees-empty-icon {
                    width: 54px;
                    height: 54px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    margin-bottom: 15px;
                    border-radius: 15px;
                    background: #f1f5f9;
                    color: #64748b;
                    font-size: 24px;
                }

                .employees-empty h6 {
                    color: #334155;
                    font-size: 14px;
                    font-weight: 700;
                }

                .employees-empty p {
                    max-width: 310px;
                    margin: 5px 0 17px;
                    color: #94a3b8;
                    font-size: 11px;
                }

                .employees-modal-backdrop {
                    position: fixed;
                    inset: 0;
                    z-index: 1200;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 20px;
                    overflow-y: auto;
                    background: rgba(15, 23, 42, .52);
                    backdrop-filter: blur(3px);
                }

                .employees-modal {
                    width: 100%;
                    max-width: 490px;
                    max-height: calc(100vh - 40px);
                    overflow-y: auto;
                    padding: 25px;
                    border: 1px solid #e8edf3;
                    border-radius: 13px;
                    background: white;
                    box-shadow: 0 20px 60px rgba(15, 23, 42, .18);
                }

                .employees-modal-heading {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 15px;
                    margin-bottom: 22px;
                }

                .employees-modal-heading h4 {
                    margin: 0 0 6px;
                    color: #172033;
                    font-size: 19px;
                    font-weight: 750;
                }

                .employees-modal-heading p {
                    margin: 0;
                    color: #64748b;
                    font-size: 11px;
                }

                .employees-modal-close {
                    width: 32px;
                    height: 32px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    border: 1px solid #e2e8f0;
                    border-radius: 7px;
                    background: white;
                    color: #64748b;
                    font-size: 12px;
                }

                .employees-modal-close:hover {
                    background: #f8fafc;
                }

                .employees-form-group {
                    margin-bottom: 17px;
                }

                .employees-form-group label {
                    display: block;
                    margin-bottom: 7px;
                    color: #334155;
                    font-size: 11px;
                    font-weight: 650;
                }

                .employees-form-group .form-control {
                    min-height: 42px;
                    border-color: #dce3eb;
                    border-radius: 7px;
                    color: #334155;
                    font-size: 12px;
                }

                .employees-form-group .form-control:focus {
                    border-color: #93c5fd;
                    box-shadow: 0 0 0 3px rgba(37, 99, 235, .09);
                }

                .employees-form-group .form-control::placeholder {
                    color: #a0aec0;
                }

                .employees-modal-actions {
                    display: flex;
                    justify-content: flex-end;
                    gap: 10px;
                    margin-top: 24px;
                    padding-top: 18px;
                    border-top: 1px solid #edf0f4;
                }

                .employees-cancel-button {
                    padding: 10px 15px;
                    border: 1px solid #dce3eb;
                    border-radius: 7px;
                    background: white;
                    color: #475569;
                    font-size: 11px;
                    font-weight: 600;
                }

                .employees-cancel-button:hover {
                    background: #f8fafc;
                }

                @media (max-width: 900px) {
                    .employees-stat-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                    }

                    .employees-stat-card:last-child {
                        grid-column: span 2;
                    }
                }

                @media (max-width: 650px) {
                    .employees-page-heading {
                        align-items: flex-start;
                        flex-direction: column;
                    }

                    .employees-primary-button {
                        width: 100%;
                    }

                    .employees-stat-grid {
                        grid-template-columns: 1fr;
                    }

                    .employees-stat-card:last-child {
                        grid-column: auto;
                    }

                    .employees-toolbar {
                        align-items: stretch;
                        flex-direction: column;
                    }

                    .employees-search,
                    .employees-filter,
                    .employees-refresh-button {
                        width: 100%;
                    }

                    .employees-panel-heading {
                        align-items: flex-start;
                    }

                    .employees-modal {
                        padding: 19px;
                    }
                }
            `}</style>

            {/* Header */}
            <div className="employees-page-heading">
                <div>
                    <span className="employees-eyebrow">
                        WORKFORCE MANAGEMENT
                    </span>

                    <h2>Employees</h2>

                    <p>
                        Manage employee records, departments and account access.
                    </p>
                </div>

                <button
                    type="button"
                    className="employees-primary-button"
                    onClick={openAddModal}
                >
                    <i className="bi bi-plus-lg" />
                    Add Employee
                </button>
            </div>

            {/* Messages */}
            {error && (
                <div className="employees-message error">
                    <i className="bi bi-exclamation-circle" />
                    <span>{error}</span>

                    <button
                        type="button"
                        onClick={() => setError("")}
                        aria-label="Dismiss error"
                    >
                        <i className="bi bi-x-lg" />
                    </button>
                </div>
            )}

            {success && (
                <div className="employees-message success">
                    <i className="bi bi-check-circle" />
                    <span>{success}</span>

                    <button
                        type="button"
                        onClick={() => setSuccess("")}
                        aria-label="Dismiss success message"
                    >
                        <i className="bi bi-x-lg" />
                    </button>
                </div>
            )}

            {/* Statistics */}
            <div className="employees-stat-grid">

                <div className="employees-stat-card">
                    <div className="employees-stat-icon blue">
                        <i className="bi bi-people" />
                    </div>

                    <div>
                        <span>Total Employees</span>
                        <strong>{employees.length}</strong>
                        <small>Registered employee records</small>
                    </div>
                </div>

                <div className="employees-stat-card">
                    <div className="employees-stat-icon green">
                        <i className="bi bi-person-check" />
                    </div>

                    <div>
                        <span>Active Employees</span>
                        <strong>{activeCount}</strong>
                        <small>Accounts with active access</small>
                    </div>
                </div>

                <div className="employees-stat-card">
                    <div className="employees-stat-icon orange">
                        <i className="bi bi-person-dash" />
                    </div>

                    <div>
                        <span>Inactive Employees</span>
                        <strong>{inactiveCount}</strong>
                        <small>Accounts currently disabled</small>
                    </div>
                </div>

            </div>

            {/* Directory */}
            <section className="employees-content-panel">

                <div className="employees-panel-heading">
                    <div>
                        <h5>Employee Directory</h5>
                        <p>Search and manage registered employees.</p>
                    </div>

                    <span className="employees-record-count">
                        {filteredEmployees.length} records
                    </span>
                </div>

                {/* Toolbar */}
                <div className="employees-toolbar">

                    <div className="employees-search">
                        <i className="bi bi-search" />

                        <input
                            type="search"
                            placeholder="Search name, ID, email or department..."
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                        />

                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch("")}
                                aria-label="Clear search"
                            >
                                <i className="bi bi-x-lg" />
                            </button>
                        )}
                    </div>

                    <select
                        className="employees-filter"
                        value={statusFilter}
                        onChange={event => setStatusFilter(event.target.value)}
                        aria-label="Filter employees by status"
                    >
                        <option value="ALL">All employees</option>
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                    </select>

                    <button
                        type="button"
                        className="employees-refresh-button"
                        onClick={loadEmployees}
                        disabled={loading}
                    >
                        <i className={`bi bi-arrow-clockwise ${loading ? "employees-spin" : ""}`} />
                        Refresh
                    </button>

                </div>

                {/* Loading */}
                {loading ? (
                    <div className="employees-loading">
                        <div className="spinner-border text-primary" role="status">
                            <span className="visually-hidden">Loading...</span>
                        </div>

                        <p>Loading employee records...</p>
                    </div>
                ) : filteredEmployees.length === 0 ? (
                    <div className="employees-empty">
                        <div className="employees-empty-icon">
                            <i className="bi bi-people" />
                        </div>

                        <h6>
                            {employees.length === 0
                                ? "No employees registered"
                                : "No matching employees"}
                        </h6>

                        <p>
                            {employees.length === 0
                                ? "Add your first employee to get started."
                                : "Try changing your search or status filter."}
                        </p>

                        {employees.length === 0 && (
                            <button
                                type="button"
                                className="employees-primary-button"
                                onClick={openAddModal}
                            >
                                <i className="bi bi-plus-lg" />
                                Add Employee
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="employees-table-wrapper">
                        <table className="employees-table">
                            <thead>
                                <tr>
                                    <th>Employee</th>
                                    <th>Employee ID</th>
                                    <th>Email</th>
                                    <th>Department</th>
                                    <th>Date Added</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredEmployees.map(employee => (
                                    <tr key={employee.id}>

                                        <td>
                                            <div className="employees-person">
                                                <div className="employees-avatar">
                                                    {getInitials(employee.fullName)}
                                                </div>

                                                <strong>
                                                    {employee.fullName || "Unnamed employee"}
                                                </strong>
                                            </div>
                                        </td>

                                        <td>
                                            <span className="employees-id">
                                                {employee.employeeId || "—"}
                                            </span>
                                        </td>

                                        <td className="employees-email">
                                            {employee.email || "—"}
                                        </td>

                                        <td>
                                            {employee.department || "—"}
                                        </td>

                                        <td className="employees-date">
                                            {formatDate(employee.createdAt)}
                                        </td>

                                        <td>
                                            <span className={`employees-status ${
                                                employee.active ? "active" : "inactive"
                                            }`}>
                                                <span />
                                                {employee.active ? "Active" : "Inactive"}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="employees-row-actions">

                                                <button
                                                    type="button"
                                                    className="employees-edit-button"
                                                    onClick={() => openEditModal(employee)}
                                                    title="Edit employee"
                                                >
                                                    <i className="bi bi-pencil" />
                                                    Edit
                                                </button>

                                                <button
                                                    type="button"
                                                    className={`employees-status-button ${
                                                        employee.active ? "deactivate" : "activate"
                                                    }`}
                                                    onClick={() => toggleEmployeeStatus(employee)}
                                                    disabled={actionLoadingId !== null}
                                                    title={employee.active
                                                        ? "Deactivate employee"
                                                        : "Activate employee"}
                                                >
                                                    {actionLoadingId === employee.id
                                                        ? "Please wait..."
                                                        : employee.active
                                                            ? "Deactivate"
                                                            : "Activate"}
                                                </button>

                                            </div>
                                        </td>

                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {!loading && filteredEmployees.length > 0 && (
                    <div className="employees-table-footer">
                        Showing {filteredEmployees.length} of {employees.length} employees
                    </div>
                )}

            </section>

            {/* Add / Edit Modal */}
            {showModal && (
                <div
                    className="employees-modal-backdrop"
                    onMouseDown={event => {
                        if (event.target === event.currentTarget) {
                            closeModal();
                        }
                    }}
                >
                    <section
                        className="employees-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="employee-modal-title"
                    >
                        <div className="employees-modal-heading">
                            <div>
                                <span className="employees-eyebrow">
                                    EMPLOYEE RECORD
                                </span>

                                <h4 id="employee-modal-title">
                                    {editingEmployee ? "Edit Employee" : "Add Employee"}
                                </h4>

                                <p>
                                    {editingEmployee
                                        ? "Update the employee's information below."
                                        : "Enter the details to register a new employee."}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="employees-modal-close"
                                onClick={closeModal}
                                disabled={saving}
                                aria-label="Close dialog"
                            >
                                <i className="bi bi-x-lg" />
                            </button>
                        </div>

                        {formError && (
                            <div className="employees-message error">
                                <i className="bi bi-exclamation-circle" />
                                <span>{formError}</span>
                            </div>
                        )}

                        <form onSubmit={handleSubmit}>

                            <div className="employees-form-group">
                                <label htmlFor="employeeId">
                                    Employee ID *
                                </label>

                                <input
                                    id="employeeId"
                                    name="employeeId"
                                    className="form-control"
                                    value={form.employeeId}
                                    onChange={handleInputChange}
                                    placeholder="e.g. EMP002"
                                    maxLength={50}
                                    required
                                    disabled={saving}
                                />
                            </div>

                            <div className="employees-form-group">
                                <label htmlFor="fullName">
                                    Full Name *
                                </label>

                                <input
                                    id="fullName"
                                    name="fullName"
                                    className="form-control"
                                    value={form.fullName}
                                    onChange={handleInputChange}
                                    placeholder="Enter employee's full name"
                                    maxLength={150}
                                    required
                                    disabled={saving}
                                />
                            </div>

                            <div className="employees-form-group">
                                <label htmlFor="email">
                                    Company Email *
                                </label>

                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    className="form-control"
                                    value={form.email}
                                    onChange={handleInputChange}
                                    placeholder="employee@company.com"
                                    maxLength={150}
                                    required
                                    disabled={saving}
                                />
                            </div>

                            <div className="employees-form-group">
                                <label htmlFor="department">
                                    Department
                                </label>

                                <input
                                    id="department"
                                    name="department"
                                    className="form-control"
                                    value={form.department}
                                    onChange={handleInputChange}
                                    placeholder="e.g. Finance"
                                    maxLength={100}
                                    disabled={saving}
                                />
                            </div>

                            <div className="employees-modal-actions">
                                <button
                                    type="button"
                                    className="employees-cancel-button"
                                    onClick={closeModal}
                                    disabled={saving}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="employees-primary-button"
                                    disabled={saving}
                                >
                                    {saving ? (
                                        <>
                                            <span className="spinner-border spinner-border-sm" />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            <i className="bi bi-check-lg" />
                                            {editingEmployee
                                                ? "Save Changes"
                                                : "Add Employee"}
                                        </>
                                    )}
                                </button>
                            </div>

                        </form>
                    </section>
                </div>
            )}

        </div>
    );
}