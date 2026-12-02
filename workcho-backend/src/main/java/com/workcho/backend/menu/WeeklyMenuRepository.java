
package com.workcho.backend.menu;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface WeeklyMenuRepository
        extends JpaRepository<WeeklyMenu, Long> {

    boolean existsByWeekStart(LocalDate weekStart);

    Optional<WeeklyMenu> findByWeekStart(LocalDate weekStart);

    List<WeeklyMenu> findByStatus(MenuStatus status);

    List<WeeklyMenu> findAllByOrderByWeekStartDesc();

    // Find menus that have passed their ordering deadline.
    List<WeeklyMenu>
    findByStatusAndOrderingClosesAtLessThanEqual(
            MenuStatus status,
            LocalDateTime deadline
    );

    // Retrieve published and closed menus for employees.
    List<WeeklyMenu> findByStatusInOrderByWeekStartDesc(
            List<MenuStatus> statuses
    );
}
