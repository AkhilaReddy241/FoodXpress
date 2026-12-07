
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.entity.Admin;
import com.example.FoodXpress_backend.repository.AdminRepository;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AdminPasswordResetService {

    private static final long OTP_EXPIRY_SECONDS = 300;
    private static final long RESEND_WAIT_SECONDS = 60;
    private static final int MAX_ATTEMPTS = 5;

    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    private final SecureRandom secureRandom = new SecureRandom();

    private final ConcurrentHashMap<String, OtpData> otpStore =
            new ConcurrentHashMap<>();

    private final ConcurrentHashMap<String, Long> lastSent =
            new ConcurrentHashMap<>();

    public AdminPasswordResetService(
            AdminRepository adminRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService) {

        this.adminRepository = adminRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
    }

    // =========================
    // SEND ADMIN RESET OTP
    // =========================

    public synchronized String sendOtp(String rawEmail) {

        String email = normalizeEmail(rawEmail);

        Admin admin = adminRepository.findByEmail(email)
                .orElse(null);

        if (admin == null || !admin.isActive()) {
            return "If this email is registered, an OTP will be sent.";
        }

        long now = Instant.now().getEpochSecond();

        Long previous = lastSent.get(email);

        if (previous != null &&
                now - previous < RESEND_WAIT_SECONDS) {

            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Please wait before requesting another OTP."
            );
        }

        String otp = String.format(
                "%06d",
                secureRandom.nextInt(1_000_000)
        );

        OtpData data = new OtpData(
                email,
                passwordEncoder.encode(otp),
                now + OTP_EXPIRY_SECONDS
        );

        otpStore.put(email, data);
        lastSent.put(email, now);

        String html = """
                <!DOCTYPE html>
                <html>
                <body style="margin:0;padding:25px;background:#f5f0ff;font-family:Arial,sans-serif;">
                  <div style="max-width:520px;margin:auto;background:#ffffff;padding:30px;border-radius:12px;">
                    <h2 style="color:#641bc2;">♨ Food Xpress</h2>
                    <h3>Admin Password Reset</h3>
                    <p>Your Food Xpress Admin password reset OTP is:</p>
                    <div style="background:#f1e8ff;padding:18px;text-align:center;border-radius:8px;">
                      <strong style="font-size:30px;letter-spacing:8px;color:#641bc2;">%s</strong>
                    </div>
                    <p>This OTP expires in 5 minutes.</p>
                    <p>If you did not request this, please ignore this email.</p>
                    <p>Regards,<br>Food Xpress Team</p>
                  </div>
                </body>
                </html>
                """.formatted(otp);

        try {

            emailService.sendHtmlEmail(
                    email,
                    "Food Xpress Admin - Password Reset OTP",
                    html
            );

        } catch (Exception ex) {

            otpStore.remove(email, data);
            lastSent.remove(email, now);

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to send OTP email. Please try again later."
            );
        }

        return "If this email is registered, an OTP will be sent.";
    }

    // =========================
    // VERIFY ADMIN OTP
    // =========================

    public synchronized String verifyOtp(
            String rawEmail,
            String otp) {

        String email = normalizeEmail(rawEmail);

        OtpData data = otpStore.get(email);

        if (!isValidOtp(data, otp)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid or expired OTP."
            );
        }

        return "OTP verified successfully.";
    }

    // =========================
    // RESET ADMIN PASSWORD
    // =========================

    @Transactional
    public synchronized String resetPassword(
            String rawEmail,
            String otp,
            String newPassword) {

        String email = normalizeEmail(rawEmail);

        OtpData data = otpStore.get(email);

        if (!isValidOtp(data, otp)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid or expired OTP."
            );
        }

        Admin admin = adminRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid or expired OTP."
                ));

        if (!admin.isActive()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This admin account is inactive."
            );
        }

        if (newPassword == null || newPassword.length() < 8) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Password must contain at least 8 characters."
            );
        }

        admin.setPassword(
                passwordEncoder.encode(newPassword)
        );

        adminRepository.save(admin);

        otpStore.remove(email);
        lastSent.remove(email);

        return "Admin password reset successfully. Please log in with your new password.";
    }

    // =========================
    // VALIDATE OTP
    // =========================

    private boolean isValidOtp(OtpData data, String otp) {

        if (data == null
                || otp == null
                || !otp.matches("\\d{6}")) {

            return false;
        }

        long now = Instant.now().getEpochSecond();

        if (now > data.expiresAt) {

            otpStore.remove(data.email, data);
            lastSent.remove(data.email);

            return false;
        }

        if (data.attempts >= MAX_ATTEMPTS) {

            otpStore.remove(data.email, data);
            lastSent.remove(data.email);

            return false;
        }

        if (!passwordEncoder.matches(otp, data.encodedOtp)) {

            data.attempts++;

            if (data.attempts >= MAX_ATTEMPTS) {
                otpStore.remove(data.email, data);
                lastSent.remove(data.email);
            }

            return false;
        }

        return true;
    }

    // =========================
    // NORMALIZE EMAIL
    // =========================

    private String normalizeEmail(String email) {

        if (email == null || email.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Email is required."
            );
        }

        return email.trim().toLowerCase(Locale.ROOT);
    }

    // =========================
    // OTP DATA
    // =========================

    private static class OtpData {

        private final String email;
        private final String encodedOtp;
        private final long expiresAt;

        private int attempts;

        private OtpData(
                String email,
                String encodedOtp,
                long expiresAt) {

            this.email = email;
            this.encodedOtp = encodedOtp;
            this.expiresAt = expiresAt;
            this.attempts = 0;
        }
    }
}
