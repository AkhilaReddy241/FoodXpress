
package com.example.FoodXpress_backend.service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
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
    private final JavaMailSender mailSender;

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
            JavaMailSender mailSender) {

        this.adminRepository = adminRepository;
        this.passwordEncoder = passwordEncoder;
        this.mailSender = mailSender;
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

            SimpleMailMessage message = new SimpleMailMessage();

            message.setTo(email);
            message.setSubject(
                    "Food Xpress Admin - Login Verification OTP");

            message.setText(
                    "Hello " + admin.getName() + ",\n\n"
                    + "Your Food Xpress Admin login OTP is: "
                    + otp + "\n\n"
                    + "This OTP is valid for 5 minutes.\n"
                    + "You have a maximum of 5 verification attempts.\n\n"
                    + "If you did not request this OTP, please ignore this email.");

            mailSender.send(message);

        } catch (Exception exception) {

            otpStore.remove(email, data);
            lastSent.remove(email);

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to send OTP email. Please try again later.");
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

        // Remove OTP so it cannot be verified a second time.
        otpStore.remove(email);

        // OTP verification is valid for 5 minutes.
        verifiedStore.put(
                email,
                new VerifiedData(now + OTP_EXPIRY_SECONDS));

        return "OTP verified successfully. You can now log in.";
    }

    // =========================================
    // CHECK AND CONSUME VERIFIED OTP
    // Called by AdminService before JWT creation.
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
