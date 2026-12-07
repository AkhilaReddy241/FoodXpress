
package com.example.FoodXpress_backend.service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.example.FoodXpress_backend.entity.Admin;
import com.example.FoodXpress_backend.repository.AdminRepository;

@Service
public class AdminLoginOtpService {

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

    private final ConcurrentHashMap<String, VerifiedData> verifiedStore =
            new ConcurrentHashMap<>();

    public AdminLoginOtpService(
            AdminRepository adminRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService) {

        this.adminRepository = adminRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
    }

    // =========================================
    // SEND ADMIN LOGIN OTP
    // =========================================

    public synchronized String sendLoginOtp(String rawEmail) {

        String email = normalizeEmail(rawEmail);

        Admin admin = adminRepository.findByEmail(email)
                .orElse(null);

        // Do not reveal whether an email is registered.
        if (admin == null || !admin.isActive()) {
            return "If this email is registered, an OTP will be sent.";
        }

        long now = Instant.now().getEpochSecond();

        Long previous = lastSent.get(email);

        if (previous != null
                && now - previous < RESEND_WAIT_SECONDS) {

            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Please wait 60 seconds before requesting another OTP.");
        }

        String otp = String.format(
                "%06d",
                secureRandom.nextInt(1_000_000));

        OtpData data = new OtpData(
                passwordEncoder.encode(otp),
                now + OTP_EXPIRY_SECONDS);

        // Invalidate previous verification whenever a new OTP is sent.
        verifiedStore.remove(email);

        otpStore.put(email, data);
        lastSent.put(email, now);

        try {

            String subject =
                    "Food Xpress Admin - Login Verification OTP";

            String html = """
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <meta charset="UTF-8">
                        <style>
                            body {
                                margin: 0;
                                padding: 0;
                                background: #f5f1fa;
                                font-family: Arial, sans-serif;
                            }
                            .container {
                                max-width: 600px;
                                margin: 30px auto;
                                background: white;
                                border-radius: 12px;
                                overflow: hidden;
                            }
                            .header {
                                background: #351078;
                                color: white;
                                padding: 25px;
                                text-align: center;
                            }
                            .brand {
                                font-size: 28px;
                                font-weight: bold;
                            }
                            .content {
                                padding: 30px;
                                color: #333;
                                line-height: 1.6;
                            }
                            h2 {
                                color: #351078;
                            }
                            .otp {
                                background: #f3eaff;
                                padding: 20px;
                                text-align: center;
                                border-radius: 8px;
                                margin: 20px 0;
                            }
                            .otp strong {
                                font-size: 32px;
                                letter-spacing: 8px;
                                color: #641bc2;
                            }
                            .notice {
                                color: #a33;
                                font-size: 14px;
                            }
                            .footer {
                                padding: 20px;
                                text-align: center;
                                color: #777;
                                font-size: 13px;
                                background: #fafafa;
                            }
                        </style>
                    </head>
                    <body>
                        <div class="container">
                            <div class="header">
                                <div class="brand">♨ Food Xpress</div>
                            </div>

                            <div class="content">
                                <h2>Admin Login Verification</h2>

                                <p>Hello %s,</p>

                                <p>
                                    We received a request to log in
                                    to your Food Xpress Admin account.
                                </p>

                                <p>Your login verification OTP is:</p>

                                <div class="otp">
                                    <strong>%s</strong>
                                </div>

                                <p>
                                    This OTP is valid for 5 minutes.
                                </p>

                                <p>
                                    You have a maximum of 5 verification
                                    attempts.
                                </p>

                                <p class="notice">
                                    Never share this OTP with anyone.
                                    Food Xpress will never ask you to
                                    share your OTP.
                                </p>

                                <p>
                                    If you did not request this OTP,
                                    please ignore this email.
                                </p>
                            </div>

                            <div class="footer">
                                ♨ Food Xpress<br>
                                Secure Admin Login
                            </div>
                        </div>
                    </body>
                    </html>
                    """.formatted(
                    escapeHtml(admin.getName()),
                    otp
            );

                        // Send using Gmail API through EmailService.
            emailService.sendHtmlEmail(
                    email,
                    subject,
                    html
            );

        } catch (Exception exception) {

            System.err.println("========== ADMIN OTP EMAIL FAILED ==========");
            System.err.println("Recipient: " + email);
            System.err.println("Error: " + exception.getMessage());
            exception.printStackTrace();
            System.err.println("=============================================");

            otpStore.remove(email, data);
            lastSent.remove(email);

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to send OTP email. Please try again later.",
                    exception
            );
        }

        return "Login OTP sent successfully to your registered email.";

      
    }

    // =========================================
    // VERIFY ADMIN LOGIN OTP
    // =========================================

    public synchronized String verifyLoginOtp(
            String rawEmail,
            String otp) {

        String email = normalizeEmail(rawEmail);

        OtpData data = otpStore.get(email);

        if (data == null
                || otp == null
                || !otp.matches("\\d{6}")) {

            throw invalidOtp();
        }

        long now = Instant.now().getEpochSecond();

        if (now > data.expiresAt
                || data.attempts >= MAX_ATTEMPTS) {

            otpStore.remove(email);
            verifiedStore.remove(email);

            throw invalidOtp();
        }

        if (!passwordEncoder.matches(otp, data.encodedOtp)) {

            data.attempts++;

            if (data.attempts >= MAX_ATTEMPTS) {
                otpStore.remove(email);
                verifiedStore.remove(email);
            }

            throw invalidOtp();
        }

        Admin admin = adminRepository.findByEmail(email)
                .orElseThrow(AdminLoginOtpService::invalidOtp);

        if (!admin.isActive()) {
            otpStore.remove(email);
            throw invalidOtp();
        }

        // Remove OTP so it cannot be verified again.
        otpStore.remove(email);

        // OTP verification is valid for 5 minutes.
        verifiedStore.put(
                email,
                new VerifiedData(now + OTP_EXPIRY_SECONDS));

        return "OTP verified successfully. You can now log in.";
    }

    // =========================================
    // CHECK AND CONSUME VERIFIED OTP
    // =========================================

    public synchronized void consumeVerifiedOtp(String rawEmail) {

        String email = normalizeEmail(rawEmail);

        VerifiedData data = verifiedStore.get(email);

        if (data == null
                || Instant.now().getEpochSecond() > data.expiresAt) {

            verifiedStore.remove(email);

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please verify your email OTP before logging in.");
        }

        // One-time consumption prevents OTP reuse.
        verifiedStore.remove(email);
    }

    // =========================================
    // NORMALIZE EMAIL
    // =========================================

    private String normalizeEmail(String email) {

        if (email == null || email.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Email is required.");
        }

        return email.trim().toLowerCase(Locale.ROOT);
    }

    // =========================================
    // HTML ESCAPING
    // =========================================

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

    // =========================================
    // INVALID OTP RESPONSE
    // =========================================

    private static ResponseStatusException invalidOtp() {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid or expired OTP.");
    }

    // =========================================
    // OTP DATA
    // =========================================

    private static class OtpData {

        private final String encodedOtp;
        private final long expiresAt;
        private int attempts;

        private OtpData(
                String encodedOtp,
                long expiresAt) {

            this.encodedOtp = encodedOtp;
            this.expiresAt = expiresAt;
            this.attempts = 0;
        }
    }

    // =========================================
    // VERIFIED OTP DATA
    // =========================================

    private static class VerifiedData {

        private final long expiresAt;

        private VerifiedData(long expiresAt) {
            this.expiresAt = expiresAt;
        }
    }
}
