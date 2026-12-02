
package com.workcho.backend.employee;

import java.time.LocalDateTime;

public record EmployeeResponse(
        Long id,
        String employeeId,
        String fullName,
        String email,
        String department,
        boolean active,
        LocalDateTime createdAt
) {
    public static EmployeeResponse from(Employee employee) {
        return new EmployeeResponse(
                employee.getId(),
                employee.getEmployeeId(),
                employee.getFullName(),
                employee.getEmail(),
                employee.getDepartment(),
                employee.isActive(),
                employee.getCreatedAt()
        );
    }
}
