
import { useEffect, useState, useCallback } from "react";
import { apiRequest } from "../services/api";

function getUtcDate(value) {
    if (!value) return null;

    const hasTimezone = /Z$|[+-]\d{2}:\d{2}$/.test(value);
    const date = new Date(hasTimezone ? value : `${value}Z`);

    return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(`${String(value).substring(0, 10)}T00:00:00Z`);

    if (Number.isNaN(date.getTime())) return "Date unavailable";

    return date.toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "UTC",
    });
}

function formatGMT(value) {
    const date = getUtcDate(value);

    if (!date) return "Not available";

    return (
        date.toLocaleString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "UTC",
        }) + " GMT"
    );
}

function getSavedSelections(order) {
    const selections = {};

    order?.selections?.forEach(selection => {
        selections[selection.menuDayId] = selection.foodOptionId;
    });

    return selections;
}

export default function EmployeeMenu() {
    const [menu, setMenu] = useState(null);
    const [days, setDays] = useState([]);
    const [selectedMeals, setSelectedMeals] = useState({});
    const [order, setOrder] = useState(null);
    const [openDayId, setOpenDayId] = useState(null);

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const [currentTime, setCurrentTime] = useState(Date.now());

    const loadMenu = useCallback(async (showLoader = true) => {
        try {
            if (showLoader) setLoading(true);

            setError("");
            setMessage("");

            const menuData = await apiRequest("/menus");
            const menuList = Array.isArray(menuData) ? menuData : [];

            const availableMenus = menuList
                .filter(item =>
                    item.status === "PUBLISHED" ||
                    item.status === "CLOSED"
                )
                .sort((a, b) =>
                    String(b.weekStart).localeCompare(String(a.weekStart))
                );

            const currentMenu = availableMenus[0] || null;

            if (!currentMenu) {
                setMenu(null);
                setDays([]);
                setOrder(null);
                setSelectedMeals({});
                setOpenDayId(null);
                return;
            }

            setMenu(currentMenu);

            const dayData = await apiRequest(
                `/menus/${currentMenu.id}/days`
            );

            const dayList = Array.isArray(dayData) ? dayData : [];

            const daysWithMeals = await Promise.all(
                dayList.map(async day => {
                    const mealData = await apiRequest(
                        `/menus/days/${day.id}/meals`
                    );

                    return {
                        ...day,
                        meals: Array.isArray(mealData) ? mealData : [],
                    };
                })
            );

            setDays(daysWithMeals);

            const orderData = await apiRequest(
                `/orders/${currentMenu.id}/mine`
            );

            setOrder(orderData);
            setSelectedMeals(getSavedSelections(orderData));
            setCurrentTime(Date.now());
        } catch (err) {
            setError(err.message || "Could not load the weekly menu.");
        } finally {
            if (showLoader) setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadMenu();
    }, [loadMenu]);

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentTime(Date.now());
        }, 1000);

        return () => clearInterval(interval);
    }, []);

    function getOrderingStatus() {
        if (!menu) return "UNAVAILABLE";
        if (menu.status === "CLOSED") return "CLOSED";

        const opens = getUtcDate(menu.orderingOpensAt)?.getTime();
        const closes = getUtcDate(menu.orderingClosesAt)?.getTime();

        if (opens == null || closes == null) return "UNAVAILABLE";
        if (currentTime < opens) return "NOT_OPEN";
        if (currentTime >= closes) return "CLOSED";

        return "OPEN";
    }

    const orderingStatus = getOrderingStatus();

    const isLocked = order?.status === "LOCKED";
    const selectedCount = Object.keys(selectedMeals).length;

    const canEdit =
        orderingStatus === "OPEN" &&
        menu?.status === "PUBLISHED" &&
        !isLocked &&
        !submitting;

    const selectedMealDetails = days
        .map(day => {
            const selectedId = selectedMeals[day.id];

            const meal = day.meals.find(
                item => Number(item.id) === Number(selectedId)
            );

            return meal ? { day, meal } : null;
        })
        .filter(Boolean);

    function toggleDay(dayId) {
        setOpenDayId(previous =>
            Number(previous) === Number(dayId) ? null : dayId
        );
    }

    function createOrderRequest() {
        return {
            selections: Object.entries(selectedMeals).map(
                ([menuDayId, foodOptionId]) => ({
                    menuDayId: Number(menuDayId),
                    foodOptionId: Number(foodOptionId),
                })
            ),
        };
    }

    function checkDeadline() {
        const closesAt = getUtcDate(menu?.orderingClosesAt);

        if (
            !closesAt ||
            Date.now() >= closesAt.getTime() ||
            menu?.status !== "PUBLISHED"
        ) {
            setCurrentTime(Date.now());
            return false;
        }

        return true;
    }

    function selectMeal(dayId, mealId) {
        if (!canEdit || !checkDeadline()) {
            setError(
                "The ordering deadline has passed. Your selections are now locked."
            );
            return;
        }

        setSelectedMeals(previous => ({
            ...previous,
            [dayId]: mealId,
        }));

        setError("");
        setMessage("");
    }

    function removeMeal(dayId) {
        if (!canEdit || !checkDeadline()) {
            setError(
                "The ordering deadline has passed. Your selections are now locked."
            );
            return;
        }

        setSelectedMeals(previous => {
            const updated = { ...previous };
            delete updated[dayId];
            return updated;
        });

        setError("");
        setMessage("");
    }

    async function submitOrder() {
        if (!menu || !checkDeadline()) {
            setError(
                "The ordering deadline has passed. Your order can no longer be changed or submitted."
            );
            return;
        }

        if (isLocked) {
            setError("This order has already been locked.");
            return;
        }

        if (selectedCount === 0) {
            setError("Please select at least one meal before submitting.");
            return;
        }

        const confirmed = window.confirm(
            `You have selected meals for ${selectedCount} day(s). Submit your final order?`
        );

        if (!confirmed) return;

        if (!checkDeadline()) {
            setError(
                "The ordering deadline has passed. Your order was not submitted."
            );
            return;
        }

        try {
            setSubmitting(true);
            setError("");
            setMessage("");

            const response = await apiRequest(
                `/orders/${menu.id}/submit`,
                {
                    method: "POST",
                    body: JSON.stringify(createOrderRequest()),
                }
            );

            setOrder(response);

            if (response?.selections) {
                setSelectedMeals(getSavedSelections(response));
            }

            setMessage(
                "Your weekly meal order has been submitted successfully."
            );
        } catch (err) {
            setError(err.message || "Could not submit your order.");
            setCurrentTime(Date.now());

            const closesAt = getUtcDate(menu.orderingClosesAt);

            if (closesAt && Date.now() >= closesAt.getTime()) {
                try {
                    const latestOrder = await apiRequest(
                        `/orders/${menu.id}/mine`
                    );

                    setOrder(latestOrder);
                    setSelectedMeals(getSavedSelections(latestOrder));
                } catch {
                    // Keep the original submission error visible.
                }
            }
        } finally {
            setSubmitting(false);
        }
    }

    const statusInformation = {
        OPEN: {
            title: "Ordering is open",
            description: `Choose your meals and submit before ${formatGMT(menu?.orderingClosesAt)}.`,
            className: "employee-status-open",
            icon: "bi-check-circle-fill",
        },
        NOT_OPEN: {
            title: "Ordering has not opened yet",
            description: `You can preview the menu. Ordering opens ${formatGMT(menu?.orderingOpensAt)}.`,
            className: "employee-status-waiting",
            icon: "bi-clock-fill",
        },
        CLOSED: {
            title: "Ordering has closed",
            description:
                "The deadline has passed. Your selections can no longer be changed.",
            className: "employee-status-closed",
            icon: "bi-lock-fill",
        },
        UNAVAILABLE: {
            title: "Ordering information unavailable",
            description:
                "Please contact Shared Services if this continues.",
            className: "employee-status-waiting",
            icon: "bi-info-circle-fill",
        },
    }[orderingStatus];

    if (loading) {
        return (
            <div className="employee-menu-loading">
                <div className="spinner-border text-primary" />
                <p>Preparing your weekly menu...</p>
            </div>
        );
    }

    if (error && !menu) {
        return (
            <div className="employee-menu-page">
                <div className="employee-menu-empty">
                    <i className="bi bi-exclamation-circle" />
                    <h4>Unable to load the menu</h4>
                    <p>{error}</p>
                    <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => loadMenu()}
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    if (!menu) {
        return (
            <div className="employee-menu-page">
                <div className="employee-menu-empty">
                    <i className="bi bi-calendar2-week" />
                    <h4>No weekly menu available</h4>
                    <p>
                        Shared Services has not published a menu yet.
                        Please check again later.
                    </p>

                    <button
                        type="button"
                        className="btn btn-outline-primary mt-3"
                        onClick={() => loadMenu()}
                    >
                        <i className="bi bi-arrow-clockwise me-2" />
                        Refresh
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="employee-menu-page">
            <style>{`
                .employee-menu-page {
                    max-width: 1250px;
                    margin: 0 auto;
                    padding: 12px 0 35px;
                    color: #172033;
                }

                .employee-menu-hero {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 15px;
                    margin-bottom: 20px;
                }

                .employee-menu-hero .eyebrow {
                    color: #647084;
                    font-size: 11px;
                    font-weight: 750;
                    letter-spacing: 1px;
                    display: block;
                    margin-bottom: 7px;
                }

                .employee-menu-date {
                    color: #2563eb;
                    font-size: 13px;
                    font-weight: 650;
                }

                .employee-menu-refresh {
                    border: 1px solid #dce3ec;
                    background: white;
                    color: #34445b;
                    border-radius: 8px;
                    padding: 9px 13px;
                    font-size: 13px;
                    font-weight: 650;
                }

                .employee-menu-refresh:hover {
                    background: #f5f8fc;
                }

                .employee-status {
                    display: flex;
                    align-items: flex-start;
                    gap: 13px;
                    border-radius: 11px;
                    padding: 14px 17px;
                    margin-bottom: 25px;
                }

                .employee-status i {
                    font-size: 20px;
                    margin-top: 2px;
                }

                .employee-status-open {
                    background: #e9f8ef;
                    color: #17683b;
                }

                .employee-status-waiting {
                    background: #fff7e5;
                    color: #805b0b;
                }

                .employee-status-closed {
                    background: #f0f1f3;
                    color: #555e6c;
                }

                .employee-menu-section-heading {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 14px;
                }

                .employee-menu-section-heading h5 {
                    font-weight: 800;
                    margin: 0 0 4px;
                }

                .employee-day-section {
                    background: white;
                    border: 1px solid #e8ebf0;
                    border-radius: 13px;
                    margin-bottom: 11px;
                    box-shadow: 0 3px 12px rgba(20,35,60,.035);
                    overflow: hidden;
                }

                .employee-day-toggle {
                    width: 100%;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 14px;
                    padding: 17px 20px;
                    border: 0;
                    background: white;
                    text-align: left;
                    cursor: pointer;
                    transition: background .18s ease;
                }

                .employee-day-toggle:hover {
                    background: #f7f9fc;
                }

                .employee-day-toggle.is-open {
                    background: #f3f7fd;
                    border-bottom: 1px solid #e8ebf0;
                }

                .employee-day-toggle:focus-visible {
                    outline: 3px solid rgba(49, 91, 145, .25);
                    outline-offset: -3px;
                }

                .employee-day-toggle-main {
                    display: flex;
                    align-items: center;
                    gap: 13px;
                    min-width: 0;
                }

                .employee-day-icon {
                    width: 40px;
                    height: 40px;
                    flex-shrink: 0;
                    display: grid;
                    place-items: center;
                    border-radius: 10px;
                    background: #172b4d;
                    color: #ffffff;
                    font-size: 18px;
                    font-weight: 850;
                    letter-spacing: 0;
                }

                .employee-day-toggle h5 {
                    color: #172b4d;
                    font-size: 15px;
                    font-weight: 800;
                    margin: 0 0 4px;
                }

                .employee-day-toggle small {
                    color: #7b8797;
                    font-size: 12px;
                }

                .employee-day-toggle-right {
                    display: flex;
                    align-items: center;
                    gap: 13px;
                    flex-shrink: 0;
                }

                .employee-day-chevron {
                    color: #64748b;
                    font-size: 15px;
                    transition: transform .2s ease;
                }

                .employee-day-chevron.is-open {
                    transform: rotate(180deg);
                }

                .employee-day-content {
                    padding: 18px 20px 20px;
                }

                .employee-meal-card {
                    height: 100%;
                    border: 1px solid #e7eaf0;
                    border-radius: 12px;
                    overflow: hidden;
                    transition: border-color .18s, box-shadow .18s, transform .18s;
                    background: white;
                }

                .employee-meal-card:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 7px 18px rgba(20,35,60,.08);
                }

                .employee-meal-card.selected {
                    border: 2px solid #2563eb;
                    box-shadow: 0 0 0 3px rgba(37,99,235,.09);
                }

                .employee-meal-image,
                .employee-meal-placeholder {
                    width: 100%;
                    height: 165px;
                }

                .employee-meal-image {
                    object-fit: cover;
                    display: block;
                    background: #f0f2f5;
                }

                .employee-meal-placeholder {
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    background: #f1f4f8;
                    color: #9aa5b5;
                    font-size: 42px;
                }

                .employee-meal-content {
                    padding: 15px;
                    display: flex;
                    flex-direction: column;
                    min-height: 145px;
                }

                .employee-meal-content h6 {
                    font-weight: 750;
                    line-height: 1.4;
                    margin-bottom: 7px;
                }

                .employee-meal-description {
                    font-size: 13px;
                    line-height: 1.5;
                    color: #6b7280;
                    flex: 1;
                }

                .employee-meal-select {
                    width: 100%;
                    border-radius: 8px;
                    font-weight: 650;
                    margin-top: 12px;
                }

                .employee-day-selected-meal {
                    margin-top: 12px;
                    padding: 10px 12px;
                    background: #f0f7ff;
                    border: 1px solid #dceafe;
                    border-radius: 9px;
                    color: #315b91;
                    font-size: 12px;
                }

                .employee-order-panel {
                    background: white;
                    border: 1px solid #e3e8ef;
                    border-radius: 12px;
                    padding: 14px 16px;
                    box-shadow: 0 2px 8px rgba(20,35,60,.035);
                    margin-top: 18px;
                }

                .employee-order-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 6px;
                }

                .employee-order-header h5 {
                    font-size: 15px;
                    font-weight: 750;
                    margin: 0 0 2px;
                }

                .employee-order-count {
                    font-size: 19px;
                    line-height: 1.2;
                    font-weight: 800;
                    color: #2563eb;
                }

                .employee-order-items {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
                    gap: 6px 12px;
                    margin: 10px 0 12px;
                }

                .employee-order-item {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 10px;
                    padding: 8px 10px;
                    background: #f7f9fc;
                    border-radius: 7px;
                    font-size: 12px;
                    min-width: 0;
                }

                .employee-order-item span:last-child {
                    overflow-wrap: anywhere;
                }

                .employee-order-empty {
                    color: #7b8493;
                    font-size: 13px;
                    padding: 8px 0 12px;
                }

                .employee-order-submit {
                    min-height: 42px;
                    padding: 9px 16px;
                    font-size: 14px;
                    font-weight: 700;
                    border-radius: 8px;
                }

                .employee-order-footer {
                    text-align: center;
                    margin-top: 9px;
                }

                .employee-menu-empty,
                .employee-menu-loading {
                    min-height: 350px;
                    display: flex;
                    flex-direction: column;
                    justify-content: center;
                    align-items: center;
                    text-align: center;
                    color: #647084;
                    padding: 30px;
                }

                .employee-menu-empty > i {
                    font-size: 48px;
                    margin-bottom: 15px;
                    color: #8b98aa;
                }

                .employee-menu-empty h4 {
                    color: #172033;
                    font-weight: 750;
                }

                .employee-menu-loading p {
                    margin-top: 14px;
                }

                @media (max-width: 576px) {
                    .employee-menu-page {
                        padding: 5px 0 25px;
                    }

                    .employee-day-toggle {
                        padding: 14px;
                    }

                    .employee-day-content {
                        padding: 14px;
                    }

                    .employee-day-icon {
                        width: 36px;
                        height: 36px;
                    }

                    .employee-day-toggle-right {
                        gap: 8px;
                    }

                    .employee-meal-image,
                    .employee-meal-placeholder {
                        height: 145px;
                    }

                    .employee-order-panel {
                        padding: 13px;
                    }

                    .employee-order-items {
                        grid-template-columns: 1fr;
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    .employee-day-chevron,
                    .employee-meal-card,
                    .employee-day-toggle {
                        transition: none;
                    }
                }
            `}</style>

            <div className="employee-menu-hero">
                <div>
                    <span className="eyebrow">
                        WORKCHO · WEEKLY MENU
                    </span>

                    <div className="employee-menu-date">
                        <i className="bi bi-calendar3 me-2" />
                        {formatDate(menu.weekStart)} – {formatDate(menu.weekEnd)}
                    </div>
                </div>

                <button
                    type="button"
                    className="employee-menu-refresh"
                    onClick={() => loadMenu()}
                    disabled={loading || submitting}
                >
                    <i className="bi bi-arrow-clockwise me-2" />
                    Refresh menu
                </button>
            </div>

            {error && (
                <div className="alert alert-danger d-flex justify-content-between align-items-center gap-3">
                    <span>{error}</span>
                    <button
                        type="button"
                        className="btn-close"
                        aria-label="Dismiss error"
                        onClick={() => setError("")}
                    />
                </div>
            )}

            {message && (
                <div className="alert alert-success d-flex justify-content-between align-items-center gap-3">
                    <span>
                        <i className="bi bi-check-circle-fill me-2" />
                        {message}
                    </span>

                    <button
                        type="button"
                        className="btn-close"
                        aria-label="Dismiss message"
                        onClick={() => setMessage("")}
                    />
                </div>
            )}

            <div className={`employee-status ${statusInformation.className}`}>
                <i className={`bi ${statusInformation.icon}`} />

                <div>
                    <strong>{statusInformation.title}</strong>
                    <div className="small mt-1">
                        {statusInformation.description}
                    </div>
                </div>
            </div>

            {order?.status === "SUBMITTED" && (
                <div className="alert alert-success">
                    <strong>
                        <i className="bi bi-check-circle-fill me-2" />
                        Your order has been submitted.
                    </strong>

                    {order.submittedAt && (
                        <div className="small mt-1">
                            Submitted on {formatGMT(order.submittedAt)}
                        </div>
                    )}

                    {canEdit && (
                        <div className="small mt-1">
                            You can still make changes before the deadline.
                        </div>
                    )}
                </div>
            )}

            {isLocked && (
                <div className="alert alert-warning">
                    <i className="bi bi-lock-fill me-2" />
                    Your order is locked and can no longer be changed.
                </div>
            )}

            <div className="employee-menu-section-heading">
                <div>
                    <h5>Choose your meals</h5>
                    <small className="text-muted">
                        Tap a day to view its meals. Select one meal for each weekday.
                    </small>
                </div>

                <span className="badge text-bg-light border">
                    {selectedCount} of 5 selected
                </span>
            </div>

            {days.map(day => {
                const selectedId = selectedMeals[day.id];
                const isOpen = Number(openDayId) === Number(day.id);

                const selectedMeal = day.meals.find(
                    meal => Number(meal.id) === Number(selectedId)
                );

                const dayInitial = String(day.dayOfWeek || "?")
                    .trim()
                    .charAt(0)
                    .toUpperCase();

                return (
                    <section className="employee-day-section" key={day.id}>
                        <button
                            type="button"
                            className={`employee-day-toggle ${
                                isOpen ? "is-open" : ""
                            }`}
                            onClick={() => toggleDay(day.id)}
                            aria-expanded={isOpen}
                            aria-controls={`employee-day-content-${day.id}`}
                        >
                            <div className="employee-day-toggle-main">
                                <div className="employee-day-icon">
                                    {dayInitial}
                                </div>

                                <div>
                                    <h5>{day.dayOfWeek}</h5>
                                    <small>{formatDate(day.menuDate)}</small>
                                </div>
                            </div>

                            <div className="employee-day-toggle-right">
                                {selectedId ? (
                                    <span className="badge bg-success">
                                        <i className="bi bi-check2 me-1" />
                                        Selected
                                    </span>
                                ) : (
                                    <span className="badge bg-light text-secondary border">
                                        Not selected
                                    </span>
                                )}

                                <i
                                    className={`bi bi-chevron-down employee-day-chevron ${
                                        isOpen ? "is-open" : ""
                                    }`}
                                />
                            </div>
                        </button>

                        {isOpen && (
                            <div
                                className="employee-day-content"
                                id={`employee-day-content-${day.id}`}
                            >
                                <div className="row g-3">
                                    {day.meals.map(meal => {
                                        const isSelected =
                                            Number(selectedId) === Number(meal.id);

                                        return (
                                            <div
                                                className="col-12 col-sm-6 col-xl-4"
                                                key={meal.id}
                                            >
                                                <div
                                                    className={`employee-meal-card ${
                                                        isSelected ? "selected" : ""
                                                    }`}
                                                >
                                                    {meal.imageUrl ? (
                                                        <img
                                                            src={meal.imageUrl}
                                                            alt={meal.mealName}
                                                            className="employee-meal-image"
                                                            loading="lazy"
                                                        />
                                                    ) : (
                                                        <div className="employee-meal-placeholder">
                                                            <i className="bi bi-egg-fried" />
                                                        </div>
                                                    )}

                                                    <div className="employee-meal-content">
                                                        <h6>{meal.mealName}</h6>

                                                        <p className="employee-meal-description mb-0">
                                                            {meal.description ||
                                                                "A delicious meal prepared for you."}
                                                        </p>

                                                        <button
                                                            type="button"
                                                            className={`btn employee-meal-select ${
                                                                isSelected
                                                                    ? "btn-primary"
                                                                    : "btn-outline-primary"
                                                            }`}
                                                            disabled={!canEdit}
                                                            onClick={() =>
                                                                selectMeal(day.id, meal.id)
                                                            }
                                                        >
                                                            {isSelected ? (
                                                                <>
                                                                    <i className="bi bi-check-circle-fill me-2" />
                                                                    Selected
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <i className="bi bi-plus-circle me-2" />
                                                                    Select this meal
                                                                </>
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}

                                    {day.meals.length === 0 && (
                                        <div className="col-12">
                                            <div className="text-center text-muted py-4">
                                                No meal options are available for this day.
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {selectedMeal && (
                                    <div className="employee-day-selected-meal">
                                        <i className="bi bi-check-circle-fill me-2" />
                                        Your selection: <strong>{selectedMeal.mealName}</strong>
                                    </div>
                                )}

                                {selectedId && canEdit && (
                                    <button
                                        type="button"
                                        className="btn btn-link text-danger btn-sm mt-3 px-0"
                                        onClick={() => removeMeal(day.id)}
                                    >
                                        <i className="bi bi-x-circle me-1" />
                                        Remove selection
                                    </button>
                                )}
                            </div>
                        )}
                    </section>
                );
            })}

            <div className="employee-order-panel">
                <div className="employee-order-header">
                    <div>
                        <h5>Your order summary</h5>
                        <small className="text-muted">
                            Review your choices before submitting.
                        </small>
                    </div>

                    <div className="text-end">
                        <div className="employee-order-count">
                            {selectedCount}/5
                        </div>
                        <small className="text-muted">Days selected</small>
                    </div>
                </div>

                {selectedMealDetails.length > 0 ? (
                    <div className="employee-order-items">
                        {selectedMealDetails.map(({ day, meal }) => (
                            <div
                                className="employee-order-item"
                                key={day.id}
                            >
                                <span className="fw-semibold">
                                    {day.dayOfWeek}
                                </span>

                                <span className="text-muted text-end">
                                    {meal.mealName}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="employee-order-empty">
                        No meals selected yet. Your choices will appear here.
                    </div>
                )}

                {canEdit ? (
                    <button
                        type="button"
                        className="btn btn-primary employee-order-submit w-100"
                        onClick={submitOrder}
                        disabled={submitting || selectedCount === 0}
                    >
                        {submitting ? (
                            <>
                                <span className="spinner-border spinner-border-sm me-2" />
                                Submitting your order...
                            </>
                        ) : (
                            <>
                                <i className="bi bi-check2-circle me-2" />
                                {order?.status === "SUBMITTED"
                                    ? "Update & Resubmit Order"
                                    : "Submit Final Order"}
                            </>
                        )}
                    </button>
                ) : (
                    <div className="text-center text-muted small py-2">
                        Your selections cannot currently be changed or submitted.
                    </div>
                )}

                <div className="employee-order-footer">
                    <small className="text-muted">
                        <i className="bi bi-shield-check me-1" />
                        Your order is processed securely by WorkCho.
                    </small>
                </div>
            </div>
        </div>
    );
}
