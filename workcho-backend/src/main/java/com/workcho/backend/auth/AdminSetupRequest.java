package com.workcho.backend.auth;

public record AdminSetupRequest(
        String employeeId,
        String email,
        String password
) {}