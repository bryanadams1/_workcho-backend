package com.workcho.backend.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class AdminSetupRunner implements ApplicationRunner {

    private final AdminSetupService adminSetupService;

    @Value("${workcho.bootstrap-admin.enabled:false}")
    private boolean enabled;

    @Value("${workcho.bootstrap-admin.employee-id:}")
    private String employeeId;

    @Value("${workcho.bootstrap-admin.email:}")
    private String email;

    @Value("${workcho.bootstrap-admin.password:}")
    private String password;

    public AdminSetupRunner(AdminSetupService adminSetupService) {
        this.adminSetupService = adminSetupService;
    }

    @Override
    public void run(ApplicationArguments args) {

        if (!enabled) {
            return;
        }

        if (employeeId.isBlank()
                || email.isBlank()
                || password.length() < 12) {
            throw new IllegalStateException(
                    "Initial ADMIN configuration is incomplete.");
        }

        AdminSetupRequest request = new AdminSetupRequest(
                employeeId,
                email,
                password
        );

        adminSetupService.createInitialAdmin(request);

        System.out.println("Initial WorkCho ADMIN account created.");
    }
}