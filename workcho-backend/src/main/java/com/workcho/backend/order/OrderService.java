
package com.workcho.backend.order;

import com.workcho.backend.audit.AuditService;
import com.workcho.backend.employee.Employee;
import com.workcho.backend.employee.EmployeeRepository;
import com.workcho.backend.menu.FoodOption;
import com.workcho.backend.menu.FoodOptionRepository;
import com.workcho.backend.menu.MenuDay;
import com.workcho.backend.menu.MenuDayRepository;
import com.workcho.backend.menu.MenuStatus;
import com.workcho.backend.menu.WeeklyMenu;
import com.workcho.backend.menu.WeeklyMenuRepository;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class OrderService {

    private static final BigDecimal PRICE_PER_DAY =
            new BigDecimal("10.00");

    private final FoodOrderRepository foodOrderRepository;
    private final OrderSelectionRepository selectionRepository;
    private final EmployeeRepository employeeRepository;
    private final WeeklyMenuRepository weeklyMenuRepository;
    private final MenuDayRepository menuDayRepository;
    private final FoodOptionRepository foodOptionRepository;
    private final AuditService auditService;
    private final HttpServletRequest httpServletRequest;

    public OrderService(
            FoodOrderRepository foodOrderRepository,
            OrderSelectionRepository selectionRepository,
            EmployeeRepository employeeRepository,
            WeeklyMenuRepository weeklyMenuRepository,
            MenuDayRepository menuDayRepository,
            FoodOptionRepository foodOptionRepository,
            AuditService auditService,
            HttpServletRequest httpServletRequest
    ) {
        this.foodOrderRepository = foodOrderRepository;
        this.selectionRepository = selectionRepository;
        this.employeeRepository = employeeRepository;
        this.weeklyMenuRepository = weeklyMenuRepository;
        this.menuDayRepository = menuDayRepository;
        this.foodOptionRepository = foodOptionRepository;
        this.auditService = auditService;
        this.httpServletRequest = httpServletRequest;
    }

    private String getClientIpAddress() {
        return httpServletRequest.getRemoteAddr();
    }

    // EMPLOYEE: GET MY ORDER
    @Transactional(readOnly = true)
    public EmployeeOrderResponse getMyOrder(
            Long menuId,
            String employeeId
    ) {
        getEmployeeVisibleMenu(menuId);

        FoodOrder order = foodOrderRepository
                .findByEmployee_EmployeeIdAndWeeklyMenu_Id(
                        employeeId,
                        menuId
                )
                .orElse(null);

        if (order == null) {
            return new EmployeeOrderResponse(
                    null,
                    menuId,
                    OrderStatus.DRAFT,
                    null,
                    List.of()
            );
        }

        return toEmployeeResponse(order);
    }

    // EMPLOYEE: SAVE SELECTIONS
    @Transactional
    public EmployeeOrderResponse saveSelections(
            Long menuId,
            String employeeId,
            OrderRequest request
    ) {
        return updateOrder(menuId, employeeId, request, false);
    }

    // EMPLOYEE: SUBMIT ORDER
    @Transactional
    public EmployeeOrderResponse submitOrder(
            Long menuId,
            String employeeId,
            OrderRequest request
    ) {
        return updateOrder(menuId, employeeId, request, true);
    }

    // UPDATE ORDER
    private EmployeeOrderResponse updateOrder(
            Long menuId,
            String employeeId,
            OrderRequest request,
            boolean submit
    ) {

        if (request == null || request.selections() == null) {
            throw new IllegalArgumentException(
                    "Order selections are required."
            );
        }

        WeeklyMenu menu = getPublishedMenu(menuId);

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        if (now.isBefore(menu.getOrderingOpensAt())) {
            throw new IllegalStateException(
                    "The ordering window has not opened yet."
            );
        }

        if (!now.isBefore(menu.getOrderingClosesAt())) {
            throw new IllegalStateException(
                    "The ordering deadline has passed. "
                            + "You can no longer change or submit your order."
            );
        }

        Employee employee = employeeRepository
                .findByEmployeeId(employeeId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Employee not found."
                        )
                );

        FoodOrder order = foodOrderRepository
                .findByEmployee_EmployeeIdAndWeeklyMenu_Id(
                        employeeId,
                        menuId
                )
                .orElseGet(() -> {
                    FoodOrder newOrder = new FoodOrder();
                    newOrder.setEmployee(employee);
                    newOrder.setWeeklyMenu(menu);
                    newOrder.setStatus(OrderStatus.DRAFT);
                    newOrder.setTotalDebit(BigDecimal.ZERO);
                    return newOrder;
                });

        if (order.getStatus() == OrderStatus.LOCKED) {
            throw new IllegalStateException(
                    "This order has already been locked."
            );
        }

        Set<Long> selectedDays = new HashSet<>();
        List<OrderSelection> newSelections = new ArrayList<>();

        for (OrderRequest.SelectionRequest selectionRequest
                : request.selections()) {

            if (selectionRequest == null
                    || selectionRequest.menuDayId() == null
                    || selectionRequest.foodOptionId() == null) {

                throw new IllegalArgumentException(
                        "Every selection must contain a day and meal."
                );
            }

            Long dayId = selectionRequest.menuDayId();
            Long optionId = selectionRequest.foodOptionId();

            if (!selectedDays.add(dayId)) {
                throw new IllegalArgumentException(
                        "Only one meal can be selected per day."
                );
            }

            MenuDay menuDay = menuDayRepository.findById(dayId)
                    .orElseThrow(() ->
                            new IllegalArgumentException(
                                    "Menu day not found."
                            )
                    );

            if (!menuDay.getWeeklyMenu().getId().equals(menuId)) {
                throw new IllegalArgumentException(
                        "This day does not belong to the selected menu."
                );
            }

            DayOfWeek dayOfWeek = menuDay.getDayOfWeek();

            if (dayOfWeek == null || dayOfWeek.getValue() > 5) {
                throw new IllegalArgumentException(
                        "Orders are only available Monday to Friday."
                );
            }

            FoodOption foodOption = foodOptionRepository
                    .findById(optionId)
                    .orElseThrow(() ->
                            new IllegalArgumentException(
                                    "Selected meal not found."
                            )
                    );

            if (!foodOption.getMenuDay().getId().equals(dayId)) {
                throw new IllegalArgumentException(
                        "The selected meal does not belong to this day."
                );
            }

            OrderSelection orderSelection = new OrderSelection();
            orderSelection.setFoodOrder(order);
            orderSelection.setMenuDay(menuDay);
            orderSelection.setFoodOption(foodOption);

            newSelections.add(orderSelection);
        }

        // Calculate debit internally.
        // Employees never receive this value in their response.
        BigDecimal totalDebit = PRICE_PER_DAY.multiply(
                BigDecimal.valueOf(newSelections.size())
        );

        // Replace previous selections.
        if (order.getId() != null) {
            selectionRepository.deleteByFoodOrderId(order.getId());
            selectionRepository.flush();
        }

        order.setTotalDebit(totalDebit);

        if (submit) {
            order.setStatus(OrderStatus.SUBMITTED);
            order.setSubmittedAt(now);
        } else if (order.getStatus() != OrderStatus.SUBMITTED) {
            order.setStatus(OrderStatus.DRAFT);
        }

        FoodOrder savedOrder =
                foodOrderRepository.saveAndFlush(order);

        for (OrderSelection selection : newSelections) {
            selection.setFoodOrder(savedOrder);
        }

        selectionRepository.saveAll(newSelections);

        // Record successful order activity with client IP.
        auditService.record(
                employeeId,
                submit ? "ORDER_SUBMITTED" : "ORDER_SAVED",
                (submit ? "Submitted" : "Saved or updated")
                        + " order ID " + savedOrder.getId()
                        + " for menu ID " + menu.getId()
                        + " (" + menu.getWeekStart()
                        + " to " + menu.getWeekEnd() + ")"
                        + ". Selected meals: " + newSelections.size(),
                getClientIpAddress()
        );

        return toEmployeeResponse(savedOrder);
    }

    // ADMIN: GET ALL SUBMITTED AND LOCKED ORDERS
    @Transactional(readOnly = true)
    public List<AdminOrderResponse> getAllOrdersForAdmin() {

        List<FoodOrder> orders =
                foodOrderRepository.findAllByStatusInOrderBySubmittedAtDesc(
                        List.of(
                                OrderStatus.SUBMITTED,
                                OrderStatus.LOCKED
                        )
                );

        List<AdminOrderResponse> response = new ArrayList<>();

        for (FoodOrder order : orders) {

            Employee employee = order.getEmployee();

            List<AdminOrderResponse.SelectedMeal> selections =
                    selectionRepository.findByFoodOrderId(order.getId())
                            .stream()
                            .map(selection ->
                                    new AdminOrderResponse.SelectedMeal(
                                            selection.getMenuDay()
                                                    .getDayOfWeek()
                                                    .name(),
                                            selection.getFoodOption()
                                                    .getMealName()
                                    )
                            )
                            .toList();

            AdminOrderResponse adminOrder =
                    new AdminOrderResponse(
                            order.getId(),
                            employee.getEmployeeId(),
                            employee.getFullName(),
                            employee.getEmail(),
                            employee.getDepartment(),
                            order.getWeeklyMenu().getWeekStart(),
                            order.getStatus(),
                            selections.size(),
                            order.getTotalDebit(),
                            order.getSubmittedAt(),
                            selections
                    );

            response.add(adminOrder);
        }

        return response;
    }

    // HELPER: GET PUBLISHED MENU FOR ORDERING
    private WeeklyMenu getPublishedMenu(Long menuId) {

        WeeklyMenu menu = weeklyMenuRepository.findById(menuId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Weekly menu not found."
                        )
                );

        if (menu.getStatus() != MenuStatus.PUBLISHED) {
            throw new IllegalStateException(
                    "This weekly menu is closed or not published. "
                            + "Orders can no longer be changed."
            );
        }

        return menu;
    }

    // HELPER: GET MENU FOR EMPLOYEE VIEWING
    private WeeklyMenu getEmployeeVisibleMenu(Long menuId) {

        WeeklyMenu menu = weeklyMenuRepository.findById(menuId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Weekly menu not found."
                        )
                );

        if (menu.getStatus() != MenuStatus.PUBLISHED
                && menu.getStatus() != MenuStatus.CLOSED) {

            throw new IllegalStateException(
                    "This weekly menu is not available."
            );
        }

        return menu;
    }

    // HELPER: EMPLOYEE RESPONSE
    private EmployeeOrderResponse toEmployeeResponse(
            FoodOrder order
    ) {

        List<EmployeeOrderResponse.SelectedMeal> selections =
                selectionRepository.findByFoodOrderId(order.getId())
                        .stream()
                        .map(selection ->
                                new EmployeeOrderResponse.SelectedMeal(
                                        selection.getMenuDay().getId(),
                                        selection.getMenuDay()
                                                .getDayOfWeek(),
                                        selection.getFoodOption().getId(),
                                        selection.getFoodOption()
                                                .getMealName()
                                )
                        )
                        .toList();

        return new EmployeeOrderResponse(
                order.getId(),
                order.getWeeklyMenu().getId(),
                order.getStatus(),
                order.getSubmittedAt(),
                selections
        );
    }
}
