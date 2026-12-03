
package com.workcho.backend.employee;

import com.workcho.backend.audit.AuditService;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final AuditService auditService;
    private final HttpServletRequest httpServletRequest;

    public EmployeeService(
            EmployeeRepository employeeRepository,
            AuditService auditService,
            HttpServletRequest httpServletRequest
    ) {
        this.employeeRepository = employeeRepository;
        this.auditService = auditService;
        this.httpServletRequest = httpServletRequest;
    }

    @Transactional(readOnly = true)
    public List<EmployeeResponse> getAllEmployees() {
        return employeeRepository.findAll()
                .stream()
                .map(EmployeeResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getEmployeeById(Long id) {
        return EmployeeResponse.from(findEmployee(id));
    }

    @Transactional
    public EmployeeResponse createEmployee(EmployeeRequest request) {

        String employeeId = request.employeeId().trim();
        String email = request.email().trim().toLowerCase(Locale.ROOT);

        if (employeeRepository.existsByEmployeeId(employeeId)) {
            throw new IllegalArgumentException(
                    "An employee with this Employee ID already exists"
            );
        }

        if (employeeRepository.existsByEmail(email)) {
            throw new IllegalArgumentException(
                    "An employee with this email already exists"
            );
        }

        Employee employee = new Employee();

        employee.setEmployeeId(employeeId);
        employee.setFullName(request.fullName().trim());
        employee.setEmail(email);
        employee.setDepartment(cleanDepartment(request.department()));
        employee.setActive(true);

        Employee savedEmployee = employeeRepository.save(employee);

        auditService.record(
                getCurrentUsername(),
                "EMPLOYEE_CREATED",
                "Created employee: " + savedEmployee.getEmployeeId()
                        + " - " + savedEmployee.getFullName(),
                getClientIpAddress()
        );

        return EmployeeResponse.from(savedEmployee);
    }

    @Transactional
    public EmployeeResponse updateEmployee(Long id, EmployeeRequest request) {

        Employee employee = findEmployee(id);

        String employeeId = request.employeeId().trim();
        String email = request.email().trim().toLowerCase(Locale.ROOT);

        if (employeeRepository.existsByEmployeeIdAndIdNot(employeeId, id)) {
            throw new IllegalArgumentException(
                    "Another employee already uses this Employee ID"
            );
        }

        if (employeeRepository.existsByEmailAndIdNot(email, id)) {
            throw new IllegalArgumentException(
                    "Another employee already uses this email"
            );
        }

        String previousEmployeeId = employee.getEmployeeId();

        employee.setEmployeeId(employeeId);
        employee.setFullName(request.fullName().trim());
        employee.setEmail(email);
        employee.setDepartment(cleanDepartment(request.department()));

        Employee savedEmployee = employeeRepository.save(employee);

        auditService.record(
                getCurrentUsername(),
                "EMPLOYEE_UPDATED",
                "Updated employee: " + previousEmployeeId
                        + " to " + savedEmployee.getEmployeeId()
                        + " - " + savedEmployee.getFullName(),
                getClientIpAddress()
        );

        return EmployeeResponse.from(savedEmployee);
    }

    @Transactional
    public EmployeeResponse updateEmployeeStatus(Long id, boolean active) {

        Employee employee = findEmployee(id);

        if (employee.isActive() == active) {
            return EmployeeResponse.from(employee);
        }

        employee.setActive(active);

        Employee savedEmployee = employeeRepository.save(employee);

        auditService.record(
                getCurrentUsername(),
                active ? "EMPLOYEE_ACTIVATED" : "EMPLOYEE_DEACTIVATED",
                (active ? "Activated employee: " : "Deactivated employee: ")
                        + savedEmployee.getEmployeeId()
                        + " - " + savedEmployee.getFullName(),
                getClientIpAddress()
        );

        return EmployeeResponse.from(savedEmployee);
    }

    private Employee findEmployee(Long id) {
        return employeeRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException("Employee not found")
                );
    }

    private String cleanDepartment(String department) {
        if (department == null || department.isBlank()) {
            return null;
        }

        return department.trim();
    }

    private String getCurrentUsername() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()) {
            return "SYSTEM";
        }

        return authentication.getName();
    }

    private String getClientIpAddress() {
        return httpServletRequest.getRemoteAddr();
    }
}
