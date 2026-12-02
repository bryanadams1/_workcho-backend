
package com.workcho.backend.order;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.util.List;

public record EmployeeOrderResponse(
        Long orderId,
        Long menuId,
        OrderStatus status,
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
