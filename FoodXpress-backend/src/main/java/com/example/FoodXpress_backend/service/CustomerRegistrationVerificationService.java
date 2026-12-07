
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.dto.CustomerRegisterRequest;
import com.example.FoodXpress_backend.entity.CustomerRegistrationVerification;
import com.example.FoodXpress_backend.repository.CustomerRegistrationVerificationRepository;
import com.example.FoodXpress_backend.repository.CustomerRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;

@Service
public class CustomerRegistrationVerificationService {

    private final CustomerRegistrationVerificationRepository verificationRepository;
    private final CustomerRepository customerRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    private final SecureRandom random = new SecureRandom();

    public CustomerRegistrationVerificationService(
            CustomerRegistrationVerificationRepository verificationRepository,
            CustomerRepository customerRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService) {

        this.verificationRepository = verificationRepository;
        this.customerRepository = customerRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
    }

    @Transactional
    public String sendEmailOtp(CustomerRegisterRequest request) {

        if (!request.password().equals(request.confirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match.");
        }

        if (customerRepository.existsByEmailIgnoreCase(request.email())) {
            throw new IllegalArgumentException(
                    "An account already exists with this email."
            );
        }

        CustomerRegistrationVerification verification =
                verificationRepository
                        .findByEmailIgnoreCase(request.email())
                        .orElseGet(CustomerRegistrationVerification::new);

        if (verification.getEmailOtpSentAt() != null
                && verification.getEmailOtpSentAt()
                .isAfter(LocalDateTime.now().minusSeconds(60))) {

            throw new IllegalArgumentException(
                    "Please wait 60 seconds before requesting another OTP."
            );
        }

        String otp = String.format("%06d", random.nextInt(1_000_000));

        verification.setName(request.name());
        verification.setEmail(request.email());
        verification.setPhone(request.phone());
        verification.setPasswordHash(
                passwordEncoder.encode(request.password())
        );

        verification.setEmailOtpHash(passwordEncoder.encode(otp));
        verification.setEmailOtpExpiry(
                LocalDateTime.now().plusMinutes(5)
        );
        verification.setEmailOtpSentAt(LocalDateTime.now());
        verification.setEmailOtpAttempts(0);
        verification.setEmailVerified(false);

        verificationRepository.save(verification);

        String html = """
                <!DOCTYPE html>
                <html>
                <body style="margin:0;padding:25px;background:#f5f0ff;font-family:Arial,sans-serif;">
                  <div style="max-width:520px;margin:auto;background:#ffffff;padding:30px;border-radius:12px;">
                    <h2 style="color:#641bc2;">♨ Food Xpress</h2>
                    <h3>Email Verification</h3>
                    <p>Hello %s,</p>
                    <p>Your Food Xpress registration OTP is:</p>
                    <div style="background:#f1e8ff;padding:18px;text-align:center;border-radius:8px;">
                      <strong style="font-size:30px;letter-spacing:8px;color:#641bc2;">%s</strong>
                    </div>
                    <p>This OTP expires in 5 minutes.</p>
                    <p>Do not share this OTP with anyone.</p>
                    <p>Thank you,<br>Food Xpress Team</p>
                  </div>
                </body>
                </html>
                """.formatted(escapeHtml(request.name()), otp);

        try {
            emailService.sendHtmlEmail(
                    request.email(),
                    "Food Xpress - Email Verification OTP",
                    html
            );
        } catch (Exception ex) {
            throw new IllegalStateException(
                    "Unable to send OTP email. Please try again later.",
                    ex
            );
        }

        return "Email OTP sent successfully. Please check your inbox.";
    }

    @Transactional
    public String verifyEmailOtp(String email, String otp) {

        CustomerRegistrationVerification verification =
                verificationRepository
                        .findByEmailIgnoreCase(email)
                        .orElseThrow(() -> new IllegalArgumentException(
                                "Please request an email OTP first."
                        ));

        if (verification.isEmailVerified()) {
            return "Email is already verified.";
        }

        if (verification.getEmailOtpExpiry() == null
                || verification.getEmailOtpExpiry()
                .isBefore(LocalDateTime.now())) {

            throw new IllegalArgumentException(
                    "OTP has expired. Please request a new OTP."
            );
        }

        if (verification.getEmailOtpAttempts() >= 5) {
            throw new IllegalArgumentException(
                    "Maximum OTP attempts exceeded. Please request a new OTP."
            );
        }

        verification.setEmailOtpAttempts(
                verification.getEmailOtpAttempts() + 1
        );

        if (!passwordEncoder.matches(
                otp,
                verification.getEmailOtpHash())) {

            verificationRepository.save(verification);

            throw new IllegalArgumentException("Invalid OTP.");
        }

        verification.setEmailVerified(true);
        verification.setEmailOtpHash(null);
        verification.setEmailOtpExpiry(null);

        verificationRepository.save(verification);

        return "Email verified successfully.";
    }

    private String escapeHtml(String value) {
        if (value == null) {
            return "";
        }

        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
