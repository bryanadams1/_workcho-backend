
package com.workcho.backend.menu;

import com.workcho.backend.audit.AuditService;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Component
public class MenuClosureScheduler {

    private final WeeklyMenuRepository weeklyMenuRepository;
    private final AuditService auditService;

    public MenuClosureScheduler(
            WeeklyMenuRepository weeklyMenuRepository,
            AuditService auditService
    ) {
        this.weeklyMenuRepository = weeklyMenuRepository;
        this.auditService = auditService;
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

            auditService.record(
                    "SYSTEM",
                    "MENU_CLOSED",
                    "Automatically closed weekly menu ID "
                            + menu.getId()
                            + " for "
                            + menu.getWeekStart()
                            + " to "
                            + menu.getWeekEnd()
                            + ". Ordering deadline: "
                            + menu.getOrderingClosesAt()
            );
        }

        weeklyMenuRepository.saveAll(expiredMenus);

        System.out.println(
                "Automatically closed "
                        + expiredMenus.size()
                        + " expired weekly menu(s)."
        );
    }
}
