
package com.workcho.backend.auth;

import com.workcho.backend.employee.Employee;
import com.workcho.backend.employee.EmployeeRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Service
public class PasswordResetService {

    private static final String GENERIC_MESSAGE =
            "If the details are eligible, a password reset code has been sent.";

    private final UserRepository userRepository;
    private final EmployeeRepository employeeRepository;
    private final PasswordResetVerificationRepository resetRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    private final SecureRandom secureRandom = new SecureRandom();

    public PasswordResetService(
            UserRepository userRepository,
            EmployeeRepository employeeRepository,
            PasswordResetVerificationRepository resetRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService
    ) {
        this.userRepository = userRepository;
        this.employeeRepository = employeeRepository;
        this.resetRepository = resetRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
    }

    @Transactional
    public String requestResetOtp(String employeeId, String email) {

        Employee employee = employeeRepository
                .findByEmployeeId(employeeId.trim())
                .orElse(null);

        if (employee == null
                || !employee.isActive()
                || !employee.getEmail().equalsIgnoreCase(email.trim())
                || userRepository.findByEmployee_EmployeeId(employeeId.trim()).isEmpty()) {

            return GENERIC_MESSAGE;
        }

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        PasswordResetVerification verification = resetRepository
                .findByEmployee_Id(employee.getId())
                .orElseGet(PasswordResetVerification::new);

        if (verification.getId() != null
                && verification.getLastSentAt() != null
                && verification.getLastSentAt().plusSeconds(60).isAfter(now)) {

            return GENERIC_MESSAGE;
        }

        String otp = String.format(
                "%06d",
                secureRandom.nextInt(1_000_000)
        );

        verification.setEmployee(employee);
        verification.setOtpHash(passwordEncoder.encode(otp));
        verification.setExpiresAt(now.plusMinutes(5));
        verification.setLastSentAt(now);
        verification.setAttempts(0);

        resetRepository.save(verification);

        emailService.sendPasswordResetOtp(employee.getEmail(), otp);

        return GENERIC_MESSAGE;
    }

    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public void resetPassword(
            String employeeId,
            String email,
            String otp,
            String newPassword
    ) {

        Employee employee = employeeRepository
                .findByEmployeeId(employeeId.trim())
                .orElseThrow(() ->
                        new IllegalArgumentException("Invalid or expired reset code."));

        if (!employee.isActive()
                || !employee.getEmail().equalsIgnoreCase(email.trim())) {

            throw new IllegalArgumentException("Invalid or expired reset code.");
        }

        User user = userRepository
                .findByEmployee_EmployeeId(employeeId.trim())
                .orElseThrow(() ->
                        new IllegalArgumentException("Invalid or expired reset code."));

        PasswordResetVerification verification = resetRepository
                .findByEmployee_Id(employee.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Invalid or expired reset code."));

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        if (!verification.getExpiresAt().isAfter(now)) {
            resetRepository.delete(verification);
            throw new IllegalArgumentException("Invalid or expired reset code.");
        }

        if (verification.getAttempts() >= 5) {
            resetRepository.delete(verification);
            throw new IllegalArgumentException("Invalid or expired reset code.");
        }

        if (!passwordEncoder.matches(otp, verification.getOtpHash())) {
            verification.setAttempts(verification.getAttempts() + 1);
            resetRepository.save(verification);

            throw new IllegalArgumentException("Invalid or expired reset code.");
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        resetRepository.delete(verification);
    }
}
