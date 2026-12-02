package com.workcho.backend.order;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.util.List;

public record OrderResponse(
        Long orderId,
        Long menuId,
        OrderStatus status,
        BigDecimal totalDebit,
        LocalDateTime submittedAt,
        List<SelectedMeal> selections
) {
    public record SelectedMeal(
            Long menuDayId,
            DayOfWeek day,
            Long foodOptionId,
            String mealName
    ) {}
}