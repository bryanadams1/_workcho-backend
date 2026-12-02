
package com.workcho.backend.report;

import com.workcho.backend.order.FoodOrder;
import com.workcho.backend.order.FoodOrderRepository;
import com.workcho.backend.order.OrderSelection;
import com.workcho.backend.order.OrderSelectionRepository;
import com.workcho.backend.order.OrderStatus;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class ReportService {

    private final FoodOrderRepository foodOrderRepository;
    private final OrderSelectionRepository orderSelectionRepository;

    public ReportService(
            FoodOrderRepository foodOrderRepository,
            OrderSelectionRepository orderSelectionRepository
    ) {
        this.foodOrderRepository = foodOrderRepository;
        this.orderSelectionRepository = orderSelectionRepository;
    }

    @Transactional(readOnly = true)
    public ReportResponse generateWeeklyReport(Long menuId) {

        List<FoodOrder> orders =
                foodOrderRepository.findAllByStatusInOrderBySubmittedAtDesc(
                        List.of(OrderStatus.SUBMITTED, OrderStatus.LOCKED)
                );

        orders = orders.stream()
                .filter(order ->
                        order.getWeeklyMenu().getId().equals(menuId)
                )
                .toList();

        if (orders.isEmpty()) {
            throw new RuntimeException(
                    "No submitted or locked orders found for this menu."
            );
        }

        var weeklyMenu = orders.get(0).getWeeklyMenu();

        List<ReportResponse.EmployeeOrderReport> employeeReports =
                new ArrayList<>();

        List<ReportResponse.WeeklySummaryReport> weeklySummary =
                new ArrayList<>();

        Map<String, MealAccumulator> mealCounts =
                new LinkedHashMap<>();

        BigDecimal totalDebit = BigDecimal.ZERO;
        int totalMeals = 0;

        for (FoodOrder order : orders) {

            List<OrderSelection> selections =
                    orderSelectionRepository.findByFoodOrderId(order.getId());

            List<ReportResponse.SelectedMealReport> selectedMeals =
                    new ArrayList<>();

            var employee = order.getEmployee();

            for (OrderSelection selection : selections) {

                var menuDay = selection.getMenuDay();
                var foodOption = selection.getFoodOption();

                DayOfWeek day = menuDay.getDayOfWeek();
                String mealName = foodOption.getMealName();

                selectedMeals.add(
                        new ReportResponse.SelectedMealReport(
                                menuDay.getMenuDate(),
                                day,
                                mealName
                        )
                );

                String key = menuDay.getMenuDate() + "|" + mealName;

                MealAccumulator accumulator =
                        mealCounts.computeIfAbsent(
                                key,
                                ignored -> new MealAccumulator(
                                        menuDay.getMenuDate(),
                                        day,
                                        mealName
                                )
                        );

                accumulator.quantity++;
                accumulator.selectedBy.add(employee.getEmployeeId());

                totalMeals++;
            }

            BigDecimal debit = order.getTotalDebit() == null
                    ? BigDecimal.ZERO
                    : order.getTotalDebit();

            totalDebit = totalDebit.add(debit);

            int daysOrdered = selections.size();

            employeeReports.add(
                    new ReportResponse.EmployeeOrderReport(
                            order.getId(),
                            employee.getEmployeeId(),
                            employee.getFullName(),
                            employee.getEmail(),
                            employee.getDepartment(),
                            daysOrdered,
                            debit,
                            order.getSubmittedAt(),
                            order.getStatus().name(),
                            selectedMeals
                    )
            );

            weeklySummary.add(
                    new ReportResponse.WeeklySummaryReport(
                            employee.getEmployeeId(),
                            employee.getFullName(),
                            daysOrdered,
                            debit
                    )
            );
        }

        List<ReportResponse.DailyMealReport> dailyReports =
                mealCounts.values().stream()
                        .map(item ->
                                new ReportResponse.DailyMealReport(
                                        item.menuDate,
                                        item.day,
                                        item.mealName,
                                        item.quantity,
                                        new ArrayList<>(item.selectedBy)
                                )
                        )
                        .sorted(
                                Comparator.comparing(
                                        ReportResponse.DailyMealReport::menuDate
                                ).thenComparing(
                                        ReportResponse.DailyMealReport::mealName
                                )
                        )
                        .toList();

        employeeReports.sort(
                Comparator.comparing(
                        ReportResponse.EmployeeOrderReport::employeeId
                )
        );

        return new ReportResponse(
                weeklyMenu.getId(),
                weeklyMenu.getWeekStart(),
                weeklyMenu.getWeekEnd(),
                orders.size(),
                totalMeals,
                totalDebit,
                employeeReports,
                dailyReports,
                weeklySummary
        );
    }

    private static class MealAccumulator {

        private final java.time.LocalDate menuDate;
        private final DayOfWeek day;
        private final String mealName;

        private int quantity = 0;

        private final Set<String> selectedBy =
                new LinkedHashSet<>();

        private MealAccumulator(
                java.time.LocalDate menuDate,
                DayOfWeek day,
                String mealName
        ) {
            this.menuDate = menuDate;
            this.day = day;
            this.mealName = mealName;
        }
    }
}
