
package com.workcho.backend.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PasswordResetVerificationRepository
        extends JpaRepository<PasswordResetVerification, Long> {

    Optional<PasswordResetVerification> findByEmployee_Id(Long employeeId);

    void deleteByEmployee_Id(Long employeeId);
}
