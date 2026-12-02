
package com.workcho.backend.report;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record ReportResponse(
        Long menuId,
        LocalDate weekStart,
        LocalDate weekEnd,
        int totalOrders,
        int totalMeals,
        BigDecimal totalDebit,
        List<EmployeeOrderReport> employeeOrders,
        List<DailyMealReport> dailyMealCounts,
        List<WeeklySummaryReport> weeklySummary
) {

    public record EmployeeOrderReport(
            Long orderId,
            String employeeId,
            String employeeName,
            String email,
            String department,
            int daysOrdered,
            BigDecimal totalDebit,
            LocalDateTime submittedAt,
            String status,
            List<SelectedMealReport> selections
    ) {}

    public record SelectedMealReport(
            LocalDate menuDate,
            DayOfWeek day,
            String mealName
    ) {}

    public record DailyMealReport(
            LocalDate menuDate,
            DayOfWeek day,
            String mealName,
            int quantity,
            List<String> selectedBy
    ) {}

    public record WeeklySummaryReport(
            String employeeId,
            String employeeName,
            int daysOrdered,
            BigDecimal totalDebit
    ) {}
}
