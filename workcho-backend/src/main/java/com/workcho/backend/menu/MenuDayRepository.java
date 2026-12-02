package com.workcho.backend.menu;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MenuDayRepository
        extends JpaRepository<MenuDay, Long> {

    List<MenuDay> findByWeeklyMenuIdOrderByMenuDateAsc(Long weeklyMenuId);
}