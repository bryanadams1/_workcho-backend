package com.workcho.backend.notification;

import com.workcho.backend.employee.Employee;
import com.workcho.backend.employee.EmployeeRepository;
import com.workcho.backend.menu.WeeklyMenu;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final EmployeeRepository employeeRepository;

    public NotificationService(
            NotificationRepository notificationRepository,
            EmployeeRepository employeeRepository) {

        this.notificationRepository = notificationRepository;
        this.employeeRepository = employeeRepository;
    }

    // Notify every active employee when a menu is published.
    @Transactional
    public void notifyMenuPublished(WeeklyMenu menu) {

        List<Employee> employees =
                employeeRepository.findByActiveTrue();

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        List<EmployeeNotification> notifications = employees.stream()
                .map(employee -> {

                    EmployeeNotification notification =
                            new EmployeeNotification();

                    notification.setEmployee(employee);
                    notification.setTitle("New weekly menu available");

                    notification.setMessage(
                            "The lunch menu for "
                                    + menu.getWeekStart()
                                    + " to "
                                    + menu.getWeekEnd()
                                    + " has been published. You can now place your order."
                    );

                    notification.setTargetUrl("/employee/menu");
                    notification.setCreatedAt(now);

                    return notification;
                })
                .toList();

        notificationRepository.saveAll(notifications);
    }

    @Transactional(readOnly = true)
    public List<EmployeeNotification> getNotifications(Long employeeId) {

        return notificationRepository
                .findByEmployee_IdOrderByCreatedAtDesc(employeeId);
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(Long employeeId) {

        return notificationRepository
                .countByEmployee_IdAndReadAtIsNull(employeeId);
    }

    @Transactional
    public void markAsRead(Long notificationId, Long employeeId) {

        EmployeeNotification notification =
                notificationRepository
                        .findByIdAndEmployee_Id(notificationId, employeeId)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Notification not found"
                                ));

        if (!notification.isRead()) {
            notification.setReadAt(
                    LocalDateTime.now(ZoneOffset.UTC)
            );

            notificationRepository.save(notification);
        }
    }

    @Transactional
    public void markAllAsRead(Long employeeId) {

        List<EmployeeNotification> notifications =
                notificationRepository
                        .findByEmployee_IdOrderByCreatedAtDesc(employeeId);

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        notifications.stream()
                .filter(notification -> !notification.isRead())
                .forEach(notification -> notification.setReadAt(now));

        notificationRepository.saveAll(notifications);
    }
}