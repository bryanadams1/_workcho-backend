package com.workcho.backend.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface EmailVerificationRepository
        extends JpaRepository<EmailVerification, Long> {

    Optional<EmailVerification> findByEmployee_Id(Long employeeId);

    void deleteByEmployee_Id(Long employeeId);
}