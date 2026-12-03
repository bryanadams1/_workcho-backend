
package com.workcho.backend.menu;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/menus")
public class MenuController {

    private final MenuService menuService;
    private final ImageStorageService imageStorageService;
    private final WeeklyMenuRepository weeklyMenuRepository;

    public MenuController(
            MenuService menuService,
            ImageStorageService imageStorageService,
            WeeklyMenuRepository weeklyMenuRepository
    ) {
        this.menuService = menuService;
        this.imageStorageService = imageStorageService;
        this.weeklyMenuRepository = weeklyMenuRepository;
    }

    public record CreateMenuRequest(
            @NotNull LocalDate weekStart,
            @NotNull LocalDateTime orderingClosesAt
    ) {
    }

    public record AddMealRequest(
            @NotBlank @Size(max = 150) String mealName,
            @Size(max = 500) String description,
            @Size(max = 500) String imageUrl
    ) {
    }

    // GET MENUS
    @GetMapping
    public List<WeeklyMenu> getMenus(Authentication authentication) {

        boolean isAdmin = authentication.getAuthorities()
                .stream()
                .anyMatch(authority ->
                        authority.getAuthority().equals("ROLE_ADMIN"));

        if (isAdmin) {
            return menuService.getAllMenus();
        }

        // Employees can view published and closed menus.
        // Draft menus remain hidden.
        return weeklyMenuRepository
                .findByStatusInOrderByWeekStartDesc(
                        List.of(
                                MenuStatus.PUBLISHED,
                                MenuStatus.CLOSED
                        )
                );
    }

    // CREATE WEEKLY MENU
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<WeeklyMenu> createMenu(
            @Valid @RequestBody CreateMenuRequest request
    ) {

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(menuService.createMenu(
                        request.weekStart(),
                        request.orderingClosesAt()
                ));
    }

    // ADD MEAL USING JSON
    @PostMapping(
            value = "/{dayId}/meals",
            consumes = MediaType.APPLICATION_JSON_VALUE
    )
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<FoodOption> addMeal(
            @PathVariable Long dayId,
            @Valid @RequestBody AddMealRequest request
    ) {

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(menuService.addMeal(
                        dayId,
                        request.mealName(),
                        request.description(),
                        request.imageUrl()
                ));
    }

    // ADD MEAL WITH IMAGE UPLOAD
    @PostMapping(
            value = "/{dayId}/meals",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<FoodOption> addMealWithImage(
            @PathVariable Long dayId,
            @RequestParam("mealName") String mealName,
            @RequestParam(value = "description", required = false)
            String description,
            @RequestParam(value = "image", required = false)
            MultipartFile image
    ) {

        if (mealName == null || mealName.isBlank()) {
            throw new IllegalArgumentException(
                    "Meal name is required."
            );
        }

        if (mealName.length() > 150) {
            throw new IllegalArgumentException(
                    "Meal name cannot exceed 150 characters."
            );
        }

        if (description != null && description.length() > 500) {
            throw new IllegalArgumentException(
                    "Description cannot exceed 500 characters."
            );
        }

        String filename = null;
        String imageUrl = null;

        if (image != null && !image.isEmpty()) {
            filename = imageStorageService.store(image);

            imageUrl = ServletUriComponentsBuilder
                    .fromCurrentContextPath()
                    .path("/uploads/")
                    .path(filename)
                    .toUriString();
        }

        try {
            FoodOption savedMeal = menuService.addMeal(
                    dayId,
                    mealName,
                    description,
                    imageUrl
            );

            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(savedMeal);

        } catch (RuntimeException exception) {

            if (filename != null) {
                imageStorageService.delete(filename);
            }

            throw exception;
        }
    }

    // PUBLISH WEEKLY MENU
    @PostMapping("/{menuId}/publish")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<WeeklyMenu> publishMenu(
            @PathVariable Long menuId
    ) {

        return ResponseEntity.ok(
                menuService.publishMenu(menuId)
        );
    }

    // GET WEEKDAYS
    @GetMapping("/{menuId}/days")
    public List<MenuDay> getMenuDays(
            @PathVariable Long menuId
    ) {
        return menuService.getMenuDays(menuId);
    }

    // GET MEALS FOR A WEEKDAY
    @GetMapping("/days/{dayId}/meals")
    public List<FoodOption> getFoodOptions(
            @PathVariable Long dayId
    ) {
        return menuService.getFoodOptions(dayId);
    }
}
