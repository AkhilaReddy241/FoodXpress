
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.entity.DeliveryPartner;
import com.example.FoodXpress_backend.repository.DeliveryPartnerRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class DeliveryPartnerForgotPasswordOtpService {

    private static final long OTP_EXPIRY_MS = 5 * 60 * 1000L;
    private static final long RESEND_COOLDOWN_MS = 60 * 1000L;
    private static final long VERIFIED_EXPIRY_MS = 5 * 60 * 1000L;

    private static final int MAX_ATTEMPTS = 5;

    private final DeliveryPartnerRepository deliveryPartnerRepository;
    private final EmailService emailService;
    private final PasswordEncoder passwordEncoder;

    private final SecureRandom secureRandom = new SecureRandom();

    private final ConcurrentHashMap<String, OtpEntry> otpStore =
            new ConcurrentHashMap<>();

    private final ConcurrentHashMap<String, Long> resendStore =
            new ConcurrentHashMap<>();

    private final ConcurrentHashMap<String, Long> verifiedStore =
            new ConcurrentHashMap<>();

    public DeliveryPartnerForgotPasswordOtpService(
            DeliveryPartnerRepository deliveryPartnerRepository,
            EmailService emailService,
            PasswordEncoder passwordEncoder) {

        this.deliveryPartnerRepository = deliveryPartnerRepository;
        this.emailService = emailService;
        this.passwordEncoder = passwordEncoder;
    }

    // =====================================================
    // SEND FORGOT PASSWORD OTP
    // =====================================================

    public synchronized void sendOtp(String email) {

        String normalizedEmail = normalizeEmail(email);

        if (!deliveryPartnerRepository.existsByEmailIgnoreCase(
                normalizedEmail)) {

            throw new IllegalArgumentException(
                    "No delivery partner account found with this email."
            );
        }

        long now = System.currentTimeMillis();

        Long lastSent = resendStore.get(normalizedEmail);

        if (lastSent != null
                && now - lastSent < RESEND_COOLDOWN_MS) {

            throw new IllegalArgumentException(
                    "Please wait 60 seconds before requesting another OTP."
            );
        }

        int otpNumber = 100000 + secureRandom.nextInt(900000);

        String otp = String.valueOf(otpNumber);

        String hashedOtp = passwordEncoder.encode(otp);

        otpStore.put(
                normalizedEmail,
                new OtpEntry(hashedOtp, now + OTP_EXPIRY_MS)
        );

        verifiedStore.remove(normalizedEmail);
        resendStore.put(normalizedEmail, now);

        try {

            String html = """
                    <div style="font-family:Arial,sans-serif;
                                max-width:600px;margin:auto;
                                padding:25px;color:#333;">

                        <h2 style="color:#641bc2;">
                            ♨ Food Xpress
                        </h2>

                        <h3>Password Reset Verification</h3>

                        <p>
                            We received a request to reset your
                            Delivery Partner account password.
                        </p>

                        <p>Your verification OTP is:</p>

                        <h1 style="color:#641bc2;
                                   letter-spacing:8px;">
                            %s
                        </h1>

                        <p>
                            This OTP is valid for 5 minutes.
                        </p>

                        <p>
                            Do not share this OTP with anyone.
                        </p>

                        <p>
                            If you did not request a password reset,
                            please ignore this email.
                        </p>

                        <p>Regards,<br>Food Xpress Team</p>

                    </div>
                    """.formatted(otp);

            emailService.sendHtmlEmail(
                    normalizedEmail,
                    "Food Xpress - Password Reset OTP",
                    html
            );

        } catch (Exception ex) {

            otpStore.remove(normalizedEmail);
            resendStore.remove(normalizedEmail);

            throw new IllegalStateException(
                    "Unable to send OTP email. Please try again later."
            );
        }
    }

    // =====================================================
    // VERIFY OTP
    // =====================================================

    public synchronized void verifyOtp(
            String email,
            String otp) {

        String normalizedEmail = normalizeEmail(email);

        if (otp == null || !otp.matches("\\d{6}")) {

            throw new IllegalArgumentException(
                    "Please enter a valid six-digit OTP."
            );
        }

        OtpEntry entry = otpStore.get(normalizedEmail);

        if (entry == null) {

            throw new IllegalArgumentException(
                    "Please request an OTP first."
            );
        }

        if (System.currentTimeMillis() > entry.expiryTime) {

            otpStore.remove(normalizedEmail);

            throw new IllegalArgumentException(
                    "OTP has expired. Please request a new OTP."
            );
        }

        if (!passwordEncoder.matches(otp, entry.hashedOtp)) {

            entry.attempts++;

            if (entry.attempts >= MAX_ATTEMPTS) {

                otpStore.remove(normalizedEmail);

                throw new IllegalArgumentException(
                        "Maximum OTP attempts exceeded. Please request a new OTP."
                );
            }

            throw new IllegalArgumentException(
                    "Incorrect OTP. Please try again."
            );
        }

        otpStore.remove(normalizedEmail);

        verifiedStore.put(
                normalizedEmail,
                System.currentTimeMillis() + VERIFIED_EXPIRY_MS
        );
    }

    // =====================================================
    // RESET PASSWORD
    // =====================================================

    public synchronized void resetPassword(
            String email,
            String newPassword) {

        String normalizedEmail = normalizeEmail(email);

        if (newPassword == null || newPassword.length() < 8) {

            throw new IllegalArgumentException(
                    "Password must contain at least 8 characters."
            );
        }

        Long verifiedUntil = verifiedStore.get(normalizedEmail);

        if (verifiedUntil == null
                || System.currentTimeMillis() > verifiedUntil) {

            verifiedStore.remove(normalizedEmail);

            throw new IllegalArgumentException(
                    "Please verify your email using OTP before resetting your password."
            );
        }

        DeliveryPartner partner = deliveryPartnerRepository
                .findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Delivery partner account not found."
                ));

        // Store the encoded password, never plain text.
        partner.setPassword(passwordEncoder.encode(newPassword));

        deliveryPartnerRepository.save(partner);

        // Verification can only be used once.
        verifiedStore.remove(normalizedEmail);
        resendStore.remove(normalizedEmail);
        otpStore.remove(normalizedEmail);
    }

    // =====================================================
    // NORMALIZE EMAIL
    // =====================================================

    private String normalizeEmail(String email) {

        if (email == null || email.isBlank()) {

            throw new IllegalArgumentException(
                    "Email is required."
            );
        }

        String normalized = email.trim().toLowerCase(Locale.ROOT);

        if (!normalized.matches(
                "^[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}$"
        )) {

            throw new IllegalArgumentException(
                    "Please enter a valid email address."
            );
        }

        return normalized;
    }

    // =====================================================
    // OTP DATA
    // =====================================================

    private static class OtpEntry {

        private final String hashedOtp;
        private final long expiryTime;
        private int attempts;

        private OtpEntry(String hashedOtp, long expiryTime) {

            this.hashedOtp = hashedOtp;
            this.expiryTime = expiryTime;
            this.attempts = 0;
        }
    }
}
