
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.repository.DeliveryPartnerRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class DeliveryPartnerRegistrationOtpService {

    private static final long OTP_EXPIRY_MS = 5 * 60 * 1000L;
    private static final long RESEND_COOLDOWN_MS = 60 * 1000L;
    private static final long VERIFIED_EXPIRY_MS = 5 * 60 * 1000L;

    private static final int MAX_ATTEMPTS = 5;

    private final EmailService emailService;
    private final DeliveryPartnerRepository deliveryPartnerRepository;
    private final PasswordEncoder passwordEncoder;

    private final SecureRandom secureRandom = new SecureRandom();

    private final ConcurrentHashMap<String, OtpEntry> otpStore =
            new ConcurrentHashMap<>();

    private final ConcurrentHashMap<String, Long> resendStore =
            new ConcurrentHashMap<>();

    private final ConcurrentHashMap<String, Long> verifiedStore =
            new ConcurrentHashMap<>();

    public DeliveryPartnerRegistrationOtpService(
            EmailService emailService,
            DeliveryPartnerRepository deliveryPartnerRepository,
            PasswordEncoder passwordEncoder) {

        this.emailService = emailService;
        this.deliveryPartnerRepository = deliveryPartnerRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // =========================================================
    // SEND OTP
    // =========================================================

    public synchronized void sendOtp(String email) {

        String normalizedEmail = normalizeEmail(email);

        if (deliveryPartnerRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new IllegalArgumentException(
                    "This email is already registered."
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

        OtpEntry entry = new OtpEntry(
                hashedOtp,
                now + OTP_EXPIRY_MS
        );

        otpStore.put(normalizedEmail, entry);

        verifiedStore.remove(normalizedEmail);

        resendStore.put(normalizedEmail, now);

        try {

            emailService.sendDeliveryPartnerRegistrationOtp(
                    normalizedEmail,
                    otp
            );

        } catch (Exception ex) {

            otpStore.remove(normalizedEmail);
            resendStore.remove(normalizedEmail);

            throw new IllegalStateException(
                    "Unable to send OTP email. Please try again later."
            );
        }
    }

    // =========================================================
    // VERIFY OTP
    // =========================================================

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

    // =========================================================
    // CONSUME VERIFIED OTP DURING REGISTRATION
    // =========================================================

    public synchronized void consumeVerifiedOtp(String email) {

        String normalizedEmail = normalizeEmail(email);

        Long verifiedUntil = verifiedStore.get(normalizedEmail);

        if (verifiedUntil == null
                || System.currentTimeMillis() > verifiedUntil) {

            verifiedStore.remove(normalizedEmail);

            throw new IllegalArgumentException(
                    "Please verify your email using OTP before registration."
            );
        }

        if (deliveryPartnerRepository.existsByEmailIgnoreCase(normalizedEmail)) {

            verifiedStore.remove(normalizedEmail);

            throw new IllegalArgumentException(
                    "This email is already registered."
            );
        }

        // OTP verification can be used only once.
        verifiedStore.remove(normalizedEmail);
        resendStore.remove(normalizedEmail);
    }

    // =========================================================
    // NORMALIZE AND VALIDATE EMAIL
    // =========================================================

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

    // =========================================================
    // OTP DATA
    // =========================================================

    private static class OtpEntry {

        private final String hashedOtp;
        private final long expiryTime;

        private int attempts;

        private OtpEntry(
                String hashedOtp,
                long expiryTime) {

            this.hashedOtp = hashedOtp;
            this.expiryTime = expiryTime;
            this.attempts = 0;
        }
    }
}
