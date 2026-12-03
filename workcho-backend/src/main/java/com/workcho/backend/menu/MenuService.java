
package com.workcho.backend.menu;

import com.workcho.backend.audit.AuditService;
import com.workcho.backend.exception.ResourceNotFoundException;
import com.workcho.backend.notification.NotificationService;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
public class MenuService {

    private final WeeklyMenuRepository weeklyMenuRepository;
    private final MenuDayRepository menuDayRepository;
    private final FoodOptionRepository foodOptionRepository;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final HttpServletRequest httpServletRequest;

    public MenuService(
            WeeklyMenuRepository weeklyMenuRepository,
            MenuDayRepository menuDayRepository,
            FoodOptionRepository foodOptionRepository,
            AuditService auditService,
            NotificationService notificationService,
            HttpServletRequest httpServletRequest
    ) {
        this.weeklyMenuRepository = weeklyMenuRepository;
        this.menuDayRepository = menuDayRepository;
        this.foodOptionRepository = foodOptionRepository;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.httpServletRequest = httpServletRequest;
    }

    private String getCurrentUsername() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null
                || authentication.getName().equals("anonymousUser")) {

            return "SYSTEM";
        }

        return authentication.getName();
    }

    private String getClientIpAddress() {
        return httpServletRequest.getRemoteAddr();
    }

    // CREATE WEEKLY MENU

    @Transactional
    public WeeklyMenu createMenu(
            LocalDate monday,
            LocalDateTime orderingClosesAt
    ) {

        if (monday == null
                || monday.getDayOfWeek() != DayOfWeek.MONDAY) {

            throw new IllegalArgumentException(
                    "The menu must start on a Monday"
            );
        }

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        if (orderingClosesAt == null
                || !orderingClosesAt.isAfter(now)) {

            throw new IllegalArgumentException(
                    "The ordering closing date and time must be in the future"
            );
        }

        if (weeklyMenuRepository.existsByWeekStart(monday)) {
            throw new IllegalArgumentException(
                    "A menu already exists for this week"
            );
        }

        WeeklyMenu menu = new WeeklyMenu();

        menu.setWeekStart(monday);
        menu.setWeekEnd(monday.plusDays(4));

        // Menu availability: Monday to Friday, GMT/UTC.
        menu.setOpeningTime(monday.atStartOfDay());
        menu.setClosingTime(monday.plusDays(4).atTime(23, 59));

        // Actual ordering opening time is set when published.
        menu.setOrderingOpensAt(now);
        menu.setOrderingClosesAt(orderingClosesAt);

        menu.setStatus(MenuStatus.DRAFT);

        WeeklyMenu savedMenu = weeklyMenuRepository.save(menu);

        // Automatically create Monday to Friday.
        for (int i = 0; i < 5; i++) {

            MenuDay day = new MenuDay();

            day.setWeeklyMenu(savedMenu);
            day.setMenuDate(monday.plusDays(i));
            day.setDayOfWeek(monday.plusDays(i).getDayOfWeek());

            menuDayRepository.save(day);
        }

        auditService.record(
                getCurrentUsername(),
                "MENU_CREATED",
                "Created weekly menu ID " + savedMenu.getId()
                        + " for " + savedMenu.getWeekStart()
                        + " to " + savedMenu.getWeekEnd()
                        + ". Ordering closes at " + orderingClosesAt,
                getClientIpAddress()
        );

        return savedMenu;
    }

    // ADD MEAL TO A DAY

    @Transactional
    public FoodOption addMeal(
            Long menuDayId,
            String mealName,
            String description,
            String imageUrl
    ) {

        MenuDay day = menuDayRepository.findById(menuDayId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Menu day not found")
                );

        WeeklyMenu menu = day.getWeeklyMenu();

        if (menu.getStatus() != MenuStatus.DRAFT) {
            throw new IllegalArgumentException(
                    "Meals can only be added to draft menus"
            );
        }

        String cleanName = mealName == null ? "" : mealName.trim();

        if (cleanName.isBlank()) {
            throw new IllegalArgumentException("Meal name is required");
        }

        if (foodOptionRepository.findByMenuDayId(menuDayId).size() >= 4) {
            throw new IllegalArgumentException(
                    "A day cannot have more than four meal options"
            );
        }

        FoodOption option = new FoodOption();

        option.setMenuDay(day);
        option.setMealName(cleanName);
        option.setDescription(description);
        option.setImageUrl(imageUrl);

        FoodOption savedOption = foodOptionRepository.save(option);

        auditService.record(
                getCurrentUsername(),
                "MEAL_ADDED",
                "Added meal '" + cleanName
                        + "' to " + day.getDayOfWeek()
                        + " for menu ID " + menu.getId(),
                getClientIpAddress()
        );

        return savedOption;
    }

    // PUBLISH WEEKLY MENU AND OPEN ORDERING

    @Transactional
    public WeeklyMenu publishMenu(Long menuId) {

        WeeklyMenu menu = weeklyMenuRepository.findById(menuId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Weekly menu not found")
                );

        if (menu.getStatus() != MenuStatus.DRAFT) {
            throw new IllegalArgumentException(
                    "Only draft menus can be published"
            );
        }

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        if (menu.getOrderingClosesAt() == null
                || !menu.getOrderingClosesAt().isAfter(now)) {

            throw new IllegalArgumentException(
                    "The ordering closing date and time must be in the future"
            );
        }

        List<MenuDay> days =
                menuDayRepository.findByWeeklyMenuIdOrderByMenuDateAsc(menuId);

        if (days.size() != 5) {
            throw new IllegalArgumentException(
                    "The weekly menu must contain five weekdays"
            );
        }

        for (MenuDay day : days) {

            int count = foodOptionRepository
                    .findByMenuDayId(day.getId()).size();

            if (count < 3 || count > 4) {
                throw new IllegalArgumentException(
                        day.getDayOfWeek()
                                + " must have three or four meal options"
                );
            }
        }

        // Publishing immediately opens ordering.
        menu.setOrderingOpensAt(now);
        menu.setStatus(MenuStatus.PUBLISHED);

        WeeklyMenu savedMenu = weeklyMenuRepository.save(menu);

        // Notify all active employees.
        notificationService.notifyMenuPublished(savedMenu);

        auditService.record(
                getCurrentUsername(),
                "MENU_PUBLISHED",
                "Published weekly menu ID " + savedMenu.getId()
                        + " for " + savedMenu.getWeekStart()
                        + " to " + savedMenu.getWeekEnd()
                        + ". Ordering opened at " + now
                        + " and closes at " + savedMenu.getOrderingClosesAt(),
                getClientIpAddress()
        );

        return savedMenu;
    }

    // GET ALL MENUS

    @Transactional(readOnly = true)
    public List<WeeklyMenu> getAllMenus() {
        return weeklyMenuRepository.findAll();
    }

    // GET PUBLISHED MENUS

    @Transactional(readOnly = true)
    public List<WeeklyMenu> getPublishedMenus() {

        return weeklyMenuRepository.findAll()
                .stream()
                .filter(menu -> menu.getStatus() == MenuStatus.PUBLISHED)
                .toList();
    }

    // GET MENU DAYS

    @Transactional(readOnly = true)
    public List<MenuDay> getMenuDays(Long menuId) {

        if (!weeklyMenuRepository.existsById(menuId)) {
            throw new ResourceNotFoundException("Weekly menu not found");
        }

        return menuDayRepository
                .findByWeeklyMenuIdOrderByMenuDateAsc(menuId);
    }

    // GET MEALS FOR A DAY

    @Transactional(readOnly = true)
    public List<FoodOption> getFoodOptions(Long dayId) {

        if (!menuDayRepository.existsById(dayId)) {
            throw new ResourceNotFoundException("Menu day not found");
        }

        return foodOptionRepository.findByMenuDayId(dayId);
    }
}
