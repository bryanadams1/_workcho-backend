
package com.workcho.backend.order;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface FoodOrderRepository
        extends JpaRepository<FoodOrder, Long> {

    Optional<FoodOrder> findByEmployee_EmployeeIdAndWeeklyMenu_Id(
            String employeeId,
            Long weeklyMenuId
    );

    List<FoodOrder>
    findAllByStatusAndWeeklyMenu_OrderingClosesAtLessThanEqual(
            OrderStatus status,
            LocalDateTime deadline
    );

    List<FoodOrder> findAllByStatusInOrderBySubmittedAtDesc(
            List<OrderStatus> statuses
    );
}
