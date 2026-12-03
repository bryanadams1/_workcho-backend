
package com.workcho.backend.auth;

import com.workcho.backend.audit.AuditService;
import com.workcho.backend.employee.Employee;
import com.workcho.backend.employee.EmployeeRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final EmployeeRepository employeeRepository;
    private final EmailVerificationRepository verificationRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final AuditService auditService;

    private final SecureRandom secureRandom = new SecureRandom();

    public AuthService(
            UserRepository userRepository,
            EmployeeRepository employeeRepository,
            EmailVerificationRepository verificationRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService,
            AuditService auditService) {

        this.userRepository = userRepository;
        this.employeeRepository = employeeRepository;
        this.verificationRepository = verificationRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
        this.auditService = auditService;
    }

    @Transactional
    public void requestOtp(String employeeId, String email) {

        Employee employee = employeeRepository
                .findByEmployeeId(employeeId.trim())
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Registration details could not be verified"));

        if (!employee.isActive()
                || !employee.getEmail().equalsIgnoreCase(email.trim())) {
            throw new IllegalArgumentException(
                    "Registration details could not be verified");
        }

        if (userRepository.findByEmployee_EmployeeId(employeeId.trim()).isPresent()) {
            throw new IllegalArgumentException("Account already exists");
        }

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        EmailVerification verification = verificationRepository
                .findByEmployee_Id(employee.getId())
                .orElseGet(EmailVerification::new);

        if (verification.getId() != null
                && verification.getLastSentAt() != null
                && verification.getLastSentAt().plusSeconds(60).isAfter(now)) {

            throw new IllegalArgumentException(
                    "Please wait before requesting another code");
        }

        String otp = String.format("%06d",
                secureRandom.nextInt(1_000_000));

        verification.setEmployee(employee);
        verification.setOtpHash(passwordEncoder.encode(otp));
        verification.setExpiresAt(now.plusMinutes(5));
        verification.setLastSentAt(now);
        verification.setAttempts(0);

        verificationRepository.save(verification);

        emailService.sendOtp(employee.getEmail(), otp);

        auditService.record(
                employee.getEmployeeId(),
                "OTP_REQUESTED",
                "Registration verification code successfully sent"
        );
    }

    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public void verifyOtp(
            String employeeId,
            String email,
            String otp,
            String password) {

        Employee employee = employeeRepository
                .findByEmployeeId(employeeId.trim())
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Invalid verification details"));

        if (!employee.isActive()
                || !employee.getEmail().equalsIgnoreCase(email.trim())) {
            throw new IllegalArgumentException(
                    "Invalid verification details");
        }

        if (userRepository.findByEmployee_EmployeeId(employeeId.trim()).isPresent()) {
            throw new IllegalArgumentException("Account already exists");
        }

        EmailVerification verification = verificationRepository
                .findByEmployee_Id(employee.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Request a verification code first"));

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        if (!verification.getExpiresAt().isAfter(now)) {
            verificationRepository.delete(verification);
            throw new IllegalArgumentException(
                    "Verification code has expired");
        }

        if (verification.getAttempts() >= 5) {
            verificationRepository.delete(verification);
            throw new IllegalArgumentException(
                    "Too many attempts. Request a new verification code");
        }

        if (!passwordEncoder.matches(otp, verification.getOtpHash())) {
            verification.setAttempts(verification.getAttempts() + 1);
            verificationRepository.save(verification);

            throw new IllegalArgumentException(
                    "Invalid verification code");
        }

        User user = new User();
        user.setEmployee(employee);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(UserRole.EMPLOYEE);

        userRepository.save(user);
        verificationRepository.delete(verification);

        auditService.record(
                employee.getEmployeeId(),
                "ACCOUNT_REGISTERED",
                "Employee account successfully created"
        );
    }
}
