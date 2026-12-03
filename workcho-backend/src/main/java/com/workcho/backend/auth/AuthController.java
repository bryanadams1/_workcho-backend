
package com.workcho.backend.auth;

import com.workcho.backend.audit.AuditService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final PasswordResetService passwordResetService;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository;
    private final AuditService auditService;

    public AuthController(
            AuthService authService,
            PasswordResetService passwordResetService,
            AuthenticationManager authenticationManager,
            SecurityContextRepository securityContextRepository,
            AuditService auditService
    ) {
        this.authService = authService;
        this.passwordResetService = passwordResetService;
        this.authenticationManager = authenticationManager;
        this.securityContextRepository = securityContextRepository;
        this.auditService = auditService;
    }

    // REQUEST RECORDS

    public record OtpRequest(
            @NotBlank String employeeId,
            @NotBlank @Email String email
    ) {}

    public record VerifyOtpRequest(
            @NotBlank String employeeId,
            @NotBlank @Email String email,
            @NotBlank @Pattern(regexp = "\\d{6}") String otp,
            @NotBlank @Size(min = 12, max = 72) String password
    ) {}

    public record LoginRequest(
            @NotBlank String identifier,
            @NotBlank String password
    ) {}

    public record PasswordResetRequest(
            @NotBlank String employeeId,
            @NotBlank @Email String email
    ) {}

    public record PasswordResetVerifyRequest(
            @NotBlank String employeeId,
            @NotBlank @Email String email,
            @NotBlank @Pattern(regexp = "\\d{6}") String otp,
            @NotBlank @Size(min = 12, max = 72) String newPassword
    ) {}

    // RESPONSE RECORDS

    public record LoginResponse(
            String employeeId,
            String role,
            String message
    ) {}

    public record CurrentUserResponse(
            String employeeId,
            String role
    ) {}

    // CSRF TOKEN

    @GetMapping("/csrf")
    public ResponseEntity<?> csrf(CsrfToken csrfToken) {
        return ResponseEntity.ok(
                java.util.Map.of("token", csrfToken.getToken())
        );
    }

    // EMPLOYEE REGISTRATION

    @PostMapping("/registration/request-otp")
    public ResponseEntity<String> requestRegistrationOtp(
            @Valid @RequestBody OtpRequest request
    ) {
        authService.requestOtp(
                request.employeeId(),
                request.email()
        );

        return ResponseEntity.ok(
                "If the employee details are valid, a verification code has been sent."
        );
    }

    @PostMapping("/registration/verify-otp")
    public ResponseEntity<String> verifyRegistrationOtp(
            @Valid @RequestBody VerifyOtpRequest request
    ) {
        authService.verifyOtp(
                request.employeeId(),
                request.email(),
                request.otp(),
                request.password()
        );

        return ResponseEntity.ok(
                "Account created successfully. You can now sign in."
        );
    }

    // LOGIN

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {

        String identifier = request.identifier().trim();

        // Capture request IP address
        String ipAddress = httpRequest.getRemoteAddr();

        Authentication authentication;

        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            identifier,
                            request.password()
                    )
            );

        } catch (AuthenticationException exception) {

            // Record failed login with IP address
            auditService.record(
                    identifier,
                    "LOGIN_FAILED",
                    "Unsuccessful login attempt.",
                    ipAddress
            );

            throw exception;
        }

        // Create authenticated security context
        SecurityContext context =
                SecurityContextHolder.createEmptyContext();

        context.setAuthentication(authentication);

        SecurityContextHolder.setContext(context);

        securityContextRepository.saveContext(
                context,
                httpRequest,
                httpResponse
        );

        // Determine user role
        String role = authentication.getAuthorities()
                .stream()
                .findFirst()
                .map(authority -> authority.getAuthority())
                .orElse("")
                .replace("ROLE_", "");

        // Record successful login with IP address
        auditService.record(
                authentication.getName(),
                "LOGIN",
                "User successfully logged in with role: " + role,
                ipAddress
        );

        return ResponseEntity.ok(
                new LoginResponse(
                        authentication.getName(),
                        role,
                        "Login successful."
                )
        );
    }

    // CURRENT LOGGED-IN USER

    @GetMapping("/me")
    public ResponseEntity<CurrentUserResponse> currentUser(
            Authentication authentication
    ) {
        String role = authentication.getAuthorities()
                .stream()
                .findFirst()
                .map(authority -> authority.getAuthority())
                .orElse("")
                .replace("ROLE_", "");

        return ResponseEntity.ok(
                new CurrentUserResponse(
                        authentication.getName(),
                        role
                )
        );
    }

    // FORGOT PASSWORD - REQUEST OTP

    @PostMapping("/password-reset/request-otp")
    public ResponseEntity<String> requestPasswordReset(
            @Valid @RequestBody PasswordResetRequest request
    ) {
        String message = passwordResetService.requestResetOtp(
                request.employeeId(),
                request.email()
        );

        return ResponseEntity.ok(message);
    }

    // FORGOT PASSWORD - VERIFY OTP AND RESET PASSWORD

    @PostMapping("/password-reset/verify-otp")
    public ResponseEntity<String> verifyPasswordReset(
            @Valid @RequestBody PasswordResetVerifyRequest request
    ) {
        passwordResetService.resetPassword(
                request.employeeId(),
                request.email(),
                request.otp(),
                request.newPassword()
        );

        return ResponseEntity.ok(
                "Password reset successfully. You can now sign in."
        );
    }
}
