
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../services/api";
import "./WeeklyMenu.css";

const TARGET_MEALS_PER_DAY = 3;
const STORAGE_PREFIX = "workcho_weekly_menu_draft";

const EMPTY_MEAL = {
    mealName: "",
    description: "",
    image: null,
    preview: "",
};

function createEmptyMeals(count = 3) {
    return Array.from({ length: count }, () => ({ ...EMPTY_MEAL }));
}

function getDraftKey(menuId, dayId) {
    return `${STORAGE_PREFIX}_${menuId}_${dayId}`;
}

function getActiveDayKey(menuId) {
    return `${STORAGE_PREFIX}_active_${menuId}`;
}

function readSavedDraft(menuId, dayId, slots) {
    try {
        const saved = localStorage.getItem(getDraftKey(menuId, dayId));

        if (!saved) return createEmptyMeals(slots);

        const parsed = JSON.parse(saved);
        const count = Math.max(slots, parsed.length);

        return Array.from({ length: count }, (_, index) => ({
            mealName: parsed[index]?.mealName || "",
            description: parsed[index]?.description || "",
            image: null,
            preview: "",
        }));
    } catch {
        return createEmptyMeals(slots);
    }
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(`${String(value).substring(0, 10)}T00:00:00`);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function formatDateTime(value) {
    if (!value) return "Not set";
    return `${String(value).replace("T", " ").substring(0, 16)} GMT`;
}

function getMenuBadge(status) {
    if (status === "PUBLISHED") return "published";
    if (status === "CLOSED") return "closed";
    return "draft";
}

export default function WeeklyMenu() {
    const [menus, setMenus] = useState([]);
    const [selectedMenuId, setSelectedMenuId] = useState("");
    const [days, setDays] = useState([]);
    const [meals, setMeals] = useState({});

    const [loading, setLoading] = useState(true);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const [weekStart, setWeekStart] = useState("");
    const [orderingClosesAt, setOrderingClosesAt] = useState("");

    const [selectedDayId, setSelectedDayId] = useState("");
    const [mealForms, setMealForms] = useState([]);

    const previewUrls = useRef(new Set());

    const selectedMenu = menus.find(
        menu => String(menu.id) === String(selectedMenuId)
    );

    const selectedDay = days.find(
        day => String(day.id) === String(selectedDayId)
    );

    const existingMeals = selectedDayId
        ? meals[selectedDayId] || []
        : [];

    const availableSlots = selectedMenu?.status === "DRAFT"
        ? Math.max(1, TARGET_MEALS_PER_DAY - existingMeals.length)
        : 0;

    const totalMeals = Object.values(meals).reduce(
        (total, dayMeals) => total + dayMeals.length,
        0
    );

    const completeDays = days.filter(
        day => (meals[day.id] || []).length >= TARGET_MEALS_PER_DAY
    ).length;

    const canPublish = days.length === 5;

    useEffect(() => {
        loadMenus();

        return () => {
            previewUrls.current.forEach(url => URL.revokeObjectURL(url));
            previewUrls.current.clear();
        };
    }, []);

    // Preserve unfinished meal names and descriptions.
    useEffect(() => {
        if (!selectedMenuId || !selectedDayId) return;

        try {
            const draft = mealForms.map(meal => ({
                mealName: meal.mealName,
                description: meal.description,
            }));

            localStorage.setItem(
                getDraftKey(selectedMenuId, selectedDayId),
                JSON.stringify(draft)
            );
        } catch (err) {
            console.warn("Could not preserve the meal draft.", err);
        }
    }, [mealForms, selectedMenuId, selectedDayId]);

    async function loadMenus() {
        try {
            setLoading(true);
            setError("");

            const data = await apiRequest("/menus");
            const menuList = Array.isArray(data) ? data : [];

            setMenus(menuList);

            if (menuList.length > 0) {
                const currentMenu = menuList.find(
                    menu => String(menu.id) === String(selectedMenuId)
                );

                const menuToSelect = currentMenu || menuList[0];

                setSelectedMenuId(String(menuToSelect.id));
                await loadMenuDetails(menuToSelect.id);
            } else {
                setSelectedMenuId("");
                setDays([]);
                setMeals({});
                setSelectedDayId("");
                setMealForms([]);
            }
        } catch (err) {
            setError(err.message || "Could not load weekly menus.");
        } finally {
            setLoading(false);
        }
    }

    async function loadMenuDetails(menuId) {
        try {
            setDetailsLoading(true);
            setError("");

            const dayData = await apiRequest(`/menus/${menuId}/days`);
            const dayList = Array.isArray(dayData) ? dayData : [];

            const mealResults = await Promise.all(
                dayList.map(async day => {
                    const data = await apiRequest(`/menus/days/${day.id}/meals`);
                    return [day.id, Array.isArray(data) ? data : []];
                })
            );

            const mealMap = Object.fromEntries(mealResults);

            setDays(dayList);
            setMeals(mealMap);

            // Restore the weekday that was open before refresh.
            try {
                const savedDayId = localStorage.getItem(
                    getActiveDayKey(menuId)
                );

                const savedDay = dayList.find(
                    day => String(day.id) === String(savedDayId)
                );

                if (savedDay) {
                    const existingCount = (mealMap[savedDay.id] || []).length;
                    const remainingSlots = Math.max(
                        1,
                        TARGET_MEALS_PER_DAY - existingCount
                    );

                    if (existingCount >= TARGET_MEALS_PER_DAY) {
                        setSelectedDayId(String(savedDay.id));
                        setMealForms(
                            readSavedDraft(menuId, savedDay.id, 1)
                        );
                    } else {
                        setSelectedDayId(String(savedDay.id));
                        setMealForms(
                            readSavedDraft(menuId, savedDay.id, remainingSlots)
                        );
                    }
                }
            } catch (err) {
                console.warn("Could not restore the selected weekday.", err);
            }
        } catch (err) {
            setError(err.message || "Could not load menu details.");
        } finally {
            setDetailsLoading(false);
        }
    }

    async function refreshMenuData() {
        if (!selectedMenuId) return;

        try {
            setRefreshing(true);
            setError("");
            setMessage("");

            const data = await apiRequest("/menus");
            const menuList = Array.isArray(data) ? data : [];

            const currentMenu = menuList.find(
                menu => String(menu.id) === String(selectedMenuId)
            );

            if (!currentMenu) {
                setError("The selected menu could not be found.");
                return;
            }

            setMenus(menuList);
            await loadMenuDetails(selectedMenuId);

            setMessage("Menu refreshed successfully.");
        } catch (err) {
            setError(err.message || "Could not refresh the weekly menu.");
        } finally {
            setRefreshing(false);
        }
    }

    function revokePreview(url) {
        if (!url) return;

        URL.revokeObjectURL(url);
        previewUrls.current.delete(url);
    }

    function closeMealModal() {
        if (saving) return;

        mealForms.forEach(meal => revokePreview(meal.preview));

        if (selectedMenuId) {
            localStorage.removeItem(getActiveDayKey(selectedMenuId));
        }

        setMealForms([]);
        setSelectedDayId("");
    }

    useEffect(() => {
        if (!selectedDayId) return;

        function handleEscape(event) {
            if (event.key === "Escape") {
                closeMealModal();
            }
        }

        window.addEventListener("keydown", handleEscape);

        return () => {
            window.removeEventListener("keydown", handleEscape);
        };
    }, [selectedDayId, saving, mealForms]);

    async function handleMenuChange(menuId) {
        closeMealModal();

        setSelectedMenuId(menuId);
        setDays([]);
        setMeals({});
        setMessage("");
        setError("");

        if (menuId) {
            await loadMenuDetails(menuId);
        }
    }

    async function handleCreateMenu(event) {
        event.preventDefault();

        setError("");
        setMessage("");

        if (!weekStart) {
            setError("Please select the Monday starting date.");
            return;
        }

        const date = new Date(`${weekStart}T00:00:00`);

        if (date.getDay() !== 1) {
            setError("The weekly menu must start on a Monday.");
            return;
        }

        if (!orderingClosesAt) {
            setError("Please select the ordering closing date and time.");
            return;
        }

        try {
            setSaving(true);

            const created = await apiRequest("/menus", {
                method: "POST",
                body: JSON.stringify({
                    weekStart,
                    orderingClosesAt,
                }),
            });

            const updatedMenus = await apiRequest("/menus");
            const menuList = Array.isArray(updatedMenus) ? updatedMenus : [];

            setMenus(menuList);

            const newMenu = created?.id
                ? created
                : menuList.find(menu => menu.weekStart === weekStart);

            if (newMenu?.id) {
                setSelectedMenuId(String(newMenu.id));
                await loadMenuDetails(newMenu.id);
            }

            setWeekStart("");
            setOrderingClosesAt("");
            setMessage("Weekly menu created successfully.");
        } catch (err) {
            setError(err.message || "Could not create weekly menu.");
        } finally {
            setSaving(false);
        }
    }

    function openMealModal(dayId) {
        if (saving) return;

        const currentMeals = meals[dayId] || [];

        const slots = selectedMenu?.status === "DRAFT"
            ? Math.max(1, TARGET_MEALS_PER_DAY - currentMeals.length)
            : 0;

        setSelectedDayId(String(dayId));

        if (slots > 0) {
            setMealForms(
                readSavedDraft(selectedMenuId, dayId, slots)
            );
        } else {
            setMealForms([]);
        }

        try {
            localStorage.setItem(
                getActiveDayKey(selectedMenuId),
                String(dayId)
            );
        } catch (err) {
            console.warn("Could not remember the selected weekday.", err);
        }

        setError("");
        setMessage("");
    }

    function updateMeal(index, field, value) {
        setMealForms(current =>
            current.map((meal, i) =>
                i === index ? { ...meal, [field]: value } : meal
            )
        );
    }

    function addMealForm() {
        setMealForms(current => [
            ...current,
            { ...EMPTY_MEAL },
        ]);
    }

    function handleImageChange(index, file) {
        if (!file) return;

        if (!["image/jpeg", "image/png", "image/gif"].includes(file.type)) {
            setError("Please select a JPG, PNG, or GIF image.");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setError("Each image must be 5 MB or smaller.");
            return;
        }

        setError("");

        const preview = URL.createObjectURL(file);
        previewUrls.current.add(preview);

        setMealForms(current =>
            current.map((meal, i) => {
                if (i !== index) return meal;

                revokePreview(meal.preview);

                return {
                    ...meal,
                    image: file,
                    preview,
                };
            })
        );
    }

    function removeImage(index) {
        setMealForms(current =>
            current.map((meal, i) => {
                if (i !== index) return meal;

                revokePreview(meal.preview);

                return {
                    ...meal,
                    image: null,
                    preview: "",
                };
            })
        );
    }

    async function handleSaveMeals(event) {
        event.preventDefault();

        if (selectedMenu?.status !== "DRAFT") {
            setError("Only draft menus can be changed.");
            return;
        }

        if (!selectedDayId || !selectedMenuId) {
            setError("Please select a weekday.");
            return;
        }

        const completedMeals = mealForms.filter(
            meal => meal.mealName.trim()
        );

        if (completedMeals.length === 0) {
            setError("Please enter at least one meal name.");
            return;
        }

        try {
            setSaving(true);
            setError("");
            setMessage("");

            for (const meal of completedMeals) {
                const formData = new FormData();

                formData.append("mealName", meal.mealName.trim());
                formData.append("description", meal.description.trim());

                if (meal.image) {
                    formData.append("image", meal.image);
                }

                await apiRequest(`/menus/${selectedDayId}/meals`, {
                    method: "POST",
                    body: formData,
                });
            }

            const dayName = selectedDay?.dayOfWeek || "weekday";

            localStorage.removeItem(
                getDraftKey(selectedMenuId, selectedDayId)
            );

            setSaving(false);
            closeMealModal();

            await loadMenuDetails(selectedMenuId);

            setMessage(
                `${completedMeals.length} meal option(s) added to ${dayName} successfully.`
            );
        } catch (err) {
            await loadMenuDetails(selectedMenuId);
            setError(err.message || "Could not save all meal options.");
        } finally {
            setSaving(false);
        }
    }

    async function handlePublish() {
        if (!selectedMenuId) return;

        if (!canPublish) {
            setError("The weekly menu weekdays could not be loaded.");
            return;
        }

        const confirmed = window.confirm(
            "Publishing will immediately open ordering for employees and send them an in-app notification. Continue?"
        );

        if (!confirmed) return;

        try {
            setSaving(true);
            setError("");
            setMessage("");

            await apiRequest(`/menus/${selectedMenuId}/publish`, {
                method: "POST",
            });

            closeMealModal();

            await loadMenus();

            setMessage(
                "Weekly menu published! Ordering is now open and active employees have been notified."
            );
        } catch (err) {
            setError(err.message || "Could not publish menu.");
        } finally {
            setSaving(false);
        }
    }

    function getDayStatus(dayMeals) {
        if (dayMeals.length >= TARGET_MEALS_PER_DAY) return "complete";
        if (dayMeals.length > 0) return "in-progress";
        return "empty";
    }

    return (
        <div className="weekly-menu-page">
            <div className="weekly-menu-heading">
                <div>
                    <span className="weekly-menu-eyebrow">SHARED SERVICES</span>
                    <h2>Weekly Menu</h2>
                    <p>Create and manage meal options for the working week.</p>
                </div>

                <button
                    type="button"
                    className="weekly-refresh-button"
                    onClick={refreshMenuData}
                    disabled={refreshing || detailsLoading || saving || !selectedMenuId}
                >
                    <i className={`bi bi-arrow-clockwise ${refreshing ? "weekly-spin" : ""}`} />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="weekly-message error">
                    <i className="bi bi-exclamation-circle" />
                    <span>{error}</span>
                    <button type="button" onClick={() => setError("")}>
                        <i className="bi bi-x-lg" />
                    </button>
                </div>
            )}

            {message && (
                <div className="weekly-message success">
                    <i className="bi bi-check-circle" />
                    <span>{message}</span>
                    <button type="button" onClick={() => setMessage("")}>
                        <i className="bi bi-x-lg" />
                    </button>
                </div>
            )}

            <section className="weekly-create-card">
                <div className="weekly-section-heading">
                    <div className="weekly-section-icon">
                        <i className="bi bi-calendar-plus" />
                    </div>
                    <div>
                        <h5>Create Weekly Menu</h5>
                        <p>Set the week and employee ordering deadline.</p>
                    </div>
                </div>

                <form onSubmit={handleCreateMenu}>
                    <div className="weekly-create-grid">
                        <div>
                            <label htmlFor="weekStart">Week Starting (Monday)</label>
                            <input
                                id="weekStart"
                                type="date"
                                className="form-control"
                                value={weekStart}
                                onChange={event => setWeekStart(event.target.value)}
                                required
                            />
                        </div>

                        <div>
                            <label htmlFor="orderingClosesAt">
                                Ordering Closes At (GMT / UTC)
                            </label>
                            <input
                                id="orderingClosesAt"
                                type="datetime-local"
                                className="form-control"
                                value={orderingClosesAt}
                                onChange={event => setOrderingClosesAt(event.target.value)}
                                required
                            />
                        </div>

                        <div className="weekly-create-action">
                            <button
                                type="submit"
                                className="weekly-primary-button"
                                disabled={saving}
                            >
                                <i className="bi bi-plus-lg" />
                                {saving ? "Creating..." : "Create Menu"}
                            </button>
                        </div>
                    </div>

                    <div className="weekly-create-note">
                        <i className="bi bi-info-circle" />
                        Ordering opens automatically when the menu is published.
                        Employees can edit their orders until the closing deadline.
                    </div>
                </form>
            </section>

            <section className="weekly-menu-card">
                <div className="weekly-menu-card-heading">
                    <div>
                        <h5>Manage Weekly Menu</h5>
                        <p>Select a weekday to manage its meal options.</p>
                    </div>
                </div>

                {loading ? (
                    <div className="weekly-loading">
                        <div className="spinner-border text-primary" />
                        <p>Loading weekly menus...</p>
                    </div>
                ) : menus.length === 0 ? (
                    <div className="weekly-empty">
                        <i className="bi bi-calendar-week" />
                        <h6>No weekly menus yet</h6>
                        <p>Create your first weekly menu above.</p>
                    </div>
                ) : (
                    <>
                        <div className="weekly-menu-selector">
                            <label htmlFor="weeklyMenuSelect">Select Weekly Menu</label>
                            <select
                                id="weeklyMenuSelect"
                                className="form-select"
                                value={selectedMenuId}
                                onChange={event => handleMenuChange(event.target.value)}
                            >
                                {menus.map(menu => (
                                    <option key={menu.id} value={menu.id}>
                                        Week of {formatDate(menu.weekStart)} — {menu.status}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {selectedMenu && (
                            <>
                                <div className="weekly-overview">
                                    <div className="weekly-overview-item">
                                        <span>Total Meals</span>
                                        <strong>{detailsLoading ? "..." : totalMeals}</strong>
                                    </div>
                                    <div className="weekly-overview-item">
                                        <span>Weekdays</span>
                                        <strong>{days.length}/5</strong>
                                    </div>
                                    <div className="weekly-overview-item">
                                        <span>Complete Days</span>
                                        <strong>{completeDays}/5</strong>
                                    </div>
                                    <div className="weekly-overview-item">
                                        <span>Menu Status</span>
                                        <strong>
                                            <span className={`weekly-status-badge ${getMenuBadge(selectedMenu.status)}`}>
                                                {selectedMenu.status}
                                            </span>
                                        </strong>
                                    </div>
                                </div>

                                <div className="weekly-schedule">
                                    <div className="weekly-schedule-title">
                                        <i className="bi bi-clock-history" />
                                        Ordering Schedule
                                        <span>GMT / UTC</span>
                                    </div>

                                    <div className="weekly-schedule-grid">
                                        <div>
                                            <small>Orders Open</small>
                                            <strong>
                                                {selectedMenu.status === "DRAFT"
                                                    ? "Immediately when published"
                                                    : formatDateTime(selectedMenu.orderingOpensAt)}
                                            </strong>
                                        </div>
                                        <div>
                                            <small>Orders Close</small>
                                            <strong>{formatDateTime(selectedMenu.orderingClosesAt)}</strong>
                                        </div>
                                    </div>
                                </div>

                                <div className="weekly-days-heading">
                                    <div>
                                        <h6>Weekday Meal Options</h6>
                                        <p>
                                            {formatDate(selectedMenu.weekStart)} – {formatDate(selectedMenu.weekEnd)}
                                        </p>
                                    </div>

                                    {selectedMenu.status === "DRAFT" && (
                                        <span className="weekly-days-hint">
                                            Select a day to add meals
                                        </span>
                                    )}
                                </div>

                                {detailsLoading ? (
                                    <div className="weekly-loading compact">
                                        <div className="spinner-border spinner-border-sm text-primary" />
                                        <p>Loading weekday details...</p>
                                    </div>
                                ) : (
                                    <div className="weekly-days-grid">
                                        {days.map(day => {
                                            const dayMeals = meals[day.id] || [];
                                            const status = getDayStatus(dayMeals);
                                            const isDraft = selectedMenu.status === "DRAFT";
                                            const mealCount = dayMeals.length;
                                            const progressCount = Math.min(
                                                mealCount,
                                                TARGET_MEALS_PER_DAY
                                            );

                                            return (
                                                <button
                                                    type="button"
                                                    key={day.id}
                                                    className={`weekly-day-card ${status}`}
                                                    onClick={() => openMealModal(day.id)}
                                                    disabled={saving}
                                                >
                                                    <div className="weekly-day-top">
                                                        <span className="weekly-day-name">{day.dayOfWeek}</span>
                                                        <span className={`weekly-day-indicator ${status}`}>
                                                            <i className={`bi ${
                                                                status === "complete"
                                                                    ? "bi-check-circle-fill"
                                                                    : status === "in-progress"
                                                                        ? "bi-circle-half"
                                                                        : "bi-plus-circle"
                                                            }`} />
                                                        </span>
                                                    </div>

                                                    <span className="weekly-day-date">
                                                        {formatDate(day.menuDate)}
                                                    </span>

                                                    <div className="weekly-day-bottom">
                                                        <strong>{mealCount}/3</strong>
                                                        <span>meal options</span>
                                                    </div>

                                                    <div className="weekly-day-progress">
                                                        <span style={{
                                                            width: `${(progressCount / TARGET_MEALS_PER_DAY) * 100}%`
                                                        }} />
                                                    </div>

                                                    <span className="weekly-day-action">
                                                        {isDraft
                                                            ? "Manage meals"
                                                            : "View meals"}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {selectedMenu.status === "DRAFT" && (
                                    <div className="weekly-publish-area">
                                        <div className="weekly-publish-info">
                                            <strong>
                                                {completeDays === 5
                                                    ? "All five weekdays have reached their meal targets."
                                                    : `${completeDays}/5 weekdays have reached their meal targets.`}
                                            </strong>
                                            <span>
                                                Target: 3 meal options per weekday. You can publish before reaching the targets.
                                            </span>
                                        </div>

                                        <button
                                            type="button"
                                            className="weekly-publish-button"
                                            onClick={handlePublish}
                                            disabled={saving || detailsLoading || !canPublish}
                                        >
                                            <i className="bi bi-send" />
                                            {saving ? "Publishing..." : "Publish Weekly Menu"}
                                        </button>
                                    </div>
                                )}

                                {selectedMenu.status === "PUBLISHED" && (
                                    <div className="weekly-published-note">
                                        <i className="bi bi-check-circle-fill" />
                                        This menu is published. Employees can place orders until the closing deadline.
                                    </div>
                                )}

                                {selectedMenu.status === "CLOSED" && (
                                    <div className="weekly-closed-note">
                                        <i className="bi bi-lock-fill" />
                                        This menu is closed. Its weekday meals are available for viewing only.
                                    </div>
                                )}
                            </>
                        )}
                    </>
                )}
            </section>

            {selectedDay && (
                <div
                    className="weekly-modal-backdrop"
                    onMouseDown={event => {
                        if (
                            event.target === event.currentTarget &&
                            !saving
                        ) {
                            closeMealModal();
                        }
                    }}
                >
                    <section
                        className="weekly-meal-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="weekly-meal-modal-title"
                    >
                        <div className="weekly-modal-header">
                            <div>
                                <span className="weekly-modal-eyebrow">WEEKDAY MENU</span>
                                <h4 id="weekly-meal-modal-title">{selectedDay.dayOfWeek}</h4>
                                <p>{formatDate(selectedDay.menuDate)}</p>
                            </div>

                            <button
                                type="button"
                                className="weekly-modal-close"
                                onClick={closeMealModal}
                                disabled={saving}
                                aria-label="Close weekday meal options"
                                title="Close"
                            >
                                <i className="bi bi-x-lg" />
                            </button>
                        </div>

                        <div className="weekly-modal-body">
                            <div className="weekly-modal-summary">
                                <div>
                                    <strong>{existingMeals.length}/3</strong>
                                    <span>Meal options added</span>
                                </div>
                                <div className="weekly-modal-progress">
                                    <span style={{
                                        width: `${Math.min(
                                            existingMeals.length / TARGET_MEALS_PER_DAY * 100,
                                            100
                                        )}%`
                                    }} />
                                </div>
                            </div>

                            <div className="weekly-existing-meals">
                                <h6>Current Meal Options</h6>

                                {existingMeals.length === 0 ? (
                                    <div className="weekly-no-meals">
                                        <i className="bi bi-card-list" />
                                        No meal options have been added to this day yet.
                                    </div>
                                ) : (
                                    existingMeals.map((meal, index) => (
                                        <div className="weekly-existing-meal" key={meal.id}>
                                            {meal.imageUrl ? (
                                                <img src={meal.imageUrl} alt={meal.mealName} />
                                            ) : (
                                                <div className="weekly-existing-meal-placeholder">
                                                    <i className="bi bi-egg-fried" />
                                                </div>
                                            )}

                                            <div>
                                                <span>OPTION {index + 1}</span>
                                                <strong>{meal.mealName}</strong>
                                                {meal.description && <p>{meal.description}</p>}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            {selectedMenu?.status === "DRAFT" ? (
                                <form onSubmit={handleSaveMeals}>
                                    <div className="weekly-add-meals-heading">
                                        <div>
                                            <h6>Add Meal Options</h6>
                                            <p>
                                                Add as many meal options as needed for this day.
                                            </p>
                                        </div>
                                    </div>

                                    {mealForms.map((meal, index) => (
                                        <div className="weekly-meal-form-card" key={index}>
                                            <h6>New Option {existingMeals.length + index + 1}</h6>

                                            <div className="weekly-form-group">
                                                <label>Meal Name</label>
                                                <input
                                                    className="form-control"
                                                    value={meal.mealName}
                                                    onChange={event => updateMeal(index, "mealName", event.target.value)}
                                                    placeholder="e.g. Jollof Rice with Chicken"
                                                    maxLength={150}
                                                />
                                            </div>

                                            <div className="weekly-form-group">
                                                <label>
                                                    Description <span>· Optional</span>
                                                </label>
                                                <textarea
                                                    className="form-control"
                                                    rows="2"
                                                    value={meal.description}
                                                    onChange={event => updateMeal(index, "description", event.target.value)}
                                                    placeholder="Add a short description (optional)..."
                                                    maxLength={500}
                                                />
                                            </div>

                                            <div className="weekly-form-group">
                                                <label>
                                                    Meal Image
                                                    <span> · Optional · Max 5 MB</span>
                                                </label>

                                                {meal.preview ? (
                                                    <div className="weekly-image-preview">
                                                        <img
                                                            src={meal.preview}
                                                            alt={`Preview of ${meal.mealName || "meal"}`}
                                                        />

                                                        <div className="weekly-image-actions">
                                                            <label className="weekly-image-change">
                                                                <i className="bi bi-arrow-repeat" />
                                                                Change image
                                                                <input
                                                                    type="file"
                                                                    accept="image/jpeg,image/png,image/gif"
                                                                    hidden
                                                                    onChange={event => {
                                                                        handleImageChange(index, event.target.files[0]);
                                                                        event.target.value = "";
                                                                    }}
                                                                />
                                                            </label>

                                                            <button
                                                                type="button"
                                                                className="weekly-image-remove"
                                                                onClick={() => removeImage(index)}
                                                            >
                                                                <i className="bi bi-trash" />
                                                                Remove
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <label className="weekly-upload-area">
                                                        <i className="bi bi-cloud-arrow-up" />
                                                        <strong>Choose a meal image</strong>
                                                        <span>JPG, PNG or GIF · Maximum 5 MB</span>
                                                        <input
                                                            type="file"
                                                            accept="image/jpeg,image/png,image/gif"
                                                            hidden
                                                            onChange={event => {
                                                                handleImageChange(index, event.target.files[0]);
                                                                event.target.value = "";
                                                            }}
                                                        />
                                                    </label>
                                                )}
                                            </div>
                                        </div>
                                    ))}

                                    <button
                                        type="button"
                                        className="weekly-cancel-button"
                                        onClick={addMealForm}
                                        disabled={saving}
                                        style={{ width: "100%", marginBottom: "18px" }}
                                    >
                                        <i className="bi bi-plus-lg me-2" />
                                        Add Another Meal Option
                                    </button>

                                    <div className="weekly-modal-footer">
                                        <button
                                            type="button"
                                            className="weekly-cancel-button"
                                            onClick={closeMealModal}
                                            disabled={saving}
                                        >
                                            Cancel
                                        </button>

                                        <button
                                            type="submit"
                                            className="weekly-primary-button"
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
                                                    Save Meal Options
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div className="weekly-max-meals">
                                    <i className="bi bi-lock-fill" />
                                    This menu is read-only. Meal options cannot be changed.
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
