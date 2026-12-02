
package com.workcho.backend.menu;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Component
public class MenuClosureScheduler {

    private final WeeklyMenuRepository weeklyMenuRepository;

    public MenuClosureScheduler(
            WeeklyMenuRepository weeklyMenuRepository
    ) {
        this.weeklyMenuRepository = weeklyMenuRepository;
    }

    // Check for expired menus every five seconds.
    @Scheduled(fixedDelay = 5000)
    @Transactional
    public void closeExpiredMenus() {

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        List<WeeklyMenu> expiredMenus =
                weeklyMenuRepository
                        .findByStatusAndOrderingClosesAtLessThanEqual(
                                MenuStatus.PUBLISHED,
                                now
                        );

        if (expiredMenus.isEmpty()) {
            return;
        }

        for (WeeklyMenu menu : expiredMenus) {
            menu.setStatus(MenuStatus.CLOSED);
        }

        weeklyMenuRepository.saveAll(expiredMenus);

        System.out.println(
                "Automatically closed "
                        + expiredMenus.size()
                        + " expired weekly menu(s)."
        );
    }
}
