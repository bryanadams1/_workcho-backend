package com.workcho.backend.notification;

import com.workcho.backend.employee.Employee;
import com.workcho.backend.employee.EmployeeRepository;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final EmployeeRepository employeeRepository;

    public NotificationController(
            NotificationService notificationService,
            EmployeeRepository employeeRepository) {

        this.notificationService = notificationService;
        this.employeeRepository = employeeRepository;
    }

    public record NotificationResponse(
            Long id,
            String title,
            String message,
            String targetUrl,
            java.time.LocalDateTime createdAt,
            boolean read
    ) {
    }

    private Employee getEmployee(Authentication authentication) {

        if (authentication == null) {
            throw new IllegalArgumentException(
                    "You must be logged in to view notifications"
            );
        }

        String username = authentication.getName();

        return employeeRepository.findByEmployeeId(username)
                .or(() -> employeeRepository.findByEmail(username))
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Employee account not found"
                        ));
    }

    @GetMapping
    public List<NotificationResponse> getNotifications(
            Authentication authentication) {

        Employee employee = getEmployee(authentication);

        return notificationService
                .getNotifications(employee.getId())
                .stream()
                .map(notification -> new NotificationResponse(
                        notification.getId(),
                        notification.getTitle(),
                        notification.getMessage(),
                        notification.getTargetUrl(),
                        notification.getCreatedAt(),
                        notification.isRead()
                ))
                .toList();
    }

    @GetMapping("/unread-count")
    public ResponseEntity<Long> getUnreadCount(
            Authentication authentication) {

        Employee employee = getEmployee(authentication);

        return ResponseEntity.ok(
                notificationService.getUnreadCount(employee.getId())
        );
    }

    @PutMapping("/{notificationId}/read")
    public ResponseEntity<Void> markAsRead(
            @PathVariable Long notificationId,
            Authentication authentication) {

        Employee employee = getEmployee(authentication);

        notificationService.markAsRead(
                notificationId,
                employee.getId()
        );

        return ResponseEntity.noContent().build();
    }

    @PutMapping("/read-all")
    public ResponseEntity<Void> markAllAsRead(
            Authentication authentication) {

        Employee employee = getEmployee(authentication);

        notificationService.markAllAsRead(employee.getId());

        return ResponseEntity.noContent().build();
    }
}