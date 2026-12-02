
package com.workcho.backend.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger logger =
            LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;

    @Value("${workcho.mail.dev-mode:false}")
    private boolean devMode;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public void sendOtp(String recipient, String otp) {
        sendCode(
                recipient,
                otp,
                "WorkCho Email Verification",
                "verification"
        );
    }

    public void sendPasswordResetOtp(String recipient, String otp) {
        sendCode(
                recipient,
                otp,
                "WorkCho Password Reset",
                "password reset"
        );
    }

    private void sendCode(
            String recipient,
            String otp,
            String subject,
            String purpose
    ) {

        if (devMode) {
            logger.info(
                    "DEMO {} OTP for {}: {}",
                    purpose,
                    recipient,
                    otp
            );
            return;
        }

        SimpleMailMessage message = new SimpleMailMessage();

        message.setTo(recipient);
        message.setSubject(subject);

        message.setText(
                "Hello,\n\n" +
                        "Your WorkCho " + purpose + " code is: " + otp + "\n\n" +
                        "This code expires in 5 minutes.\n" +
                        "If you did not request this code, you can ignore this email.\n\n" +
                        "WorkCho Team"
        );

        mailSender.send(message);
    }
}
