package com.workcho.backend.notification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface NotificationRepository
        extends JpaRepository<EmployeeNotification, Long> {

    List<EmployeeNotification> findByEmployee_IdOrderByCreatedAtDesc(
            Long employeeId
    );

    Optional<EmployeeNotification> findByIdAndEmployee_Id(
            Long notificationId,
            Long employeeId
    );

    long countByEmployee_IdAndReadAtIsNull(Long employeeId);
}