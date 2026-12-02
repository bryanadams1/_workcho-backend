
package com.workcho.backend.order;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record AdminOrderResponse(
        Long orderId,
        String employeeId,
        String employeeName,
        String email,
        String department,
        LocalDate weekStart,
        OrderStatus status,
        int daysOrdered,
        BigDecimal totalDebit,
        LocalDateTime submittedAt,
        List<SelectedMeal> selections
) {
    public record SelectedMeal(
            String day,
            String mealName
    ) {}
}
