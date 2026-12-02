package com.workcho.backend.auth;

import com.workcho.backend.employee.Employee;
import com.workcho.backend.employee.EmployeeRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminSetupService {

    private final EmployeeRepository employeeRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminSetupService(
            EmployeeRepository employeeRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {

        this.employeeRepository = employeeRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public void createInitialAdmin(AdminSetupRequest request) {

        boolean adminExists = userRepository.findAll()
                .stream()
                .anyMatch(user -> user.getRole() == UserRole.ADMIN);

        if (adminExists) {
            throw new IllegalStateException(
                    "An ADMIN account already exists.");
        }

        Employee employee = employeeRepository
                .findByEmployeeId(request.employeeId())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Administrator employee record not found."));

        if (!employee.isActive()
                || !employee.getEmail().equalsIgnoreCase(request.email())) {
            throw new IllegalArgumentException(
                    "Administrator employee details do not match.");
        }

        if (userRepository.findByEmployee_EmployeeId(
                request.employeeId()).isPresent()) {
            throw new IllegalStateException(
                    "This employee already has an account.");
        }

        User admin = new User();

        admin.setEmployee(employee);
        admin.setPassword(passwordEncoder.encode(request.password()));
        admin.setRole(UserRole.ADMIN);

        userRepository.save(admin);
    }
}