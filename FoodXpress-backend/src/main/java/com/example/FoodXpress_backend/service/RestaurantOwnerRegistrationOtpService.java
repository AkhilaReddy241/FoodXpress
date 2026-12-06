
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.repository.RestaurantOwnerRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Service
public class RestaurantOwnerRegistrationOtpService {

    private static final long OTP_EXPIRY_SECONDS = 300;
    private static final long RESEND_WAIT_SECONDS = 60;
    private static final int MAX_ATTEMPTS = 5;

    private final RestaurantOwnerRepository ownerRepository;
    private final PasswordEncoder passwordEncoder;
    private final JavaMailSender mailSender;
    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${spring.mail.username}")
    private String fromEmail;

    private final ConcurrentMap<String, OtpData> otpStore =
            new ConcurrentHashMap<>();

    private final ConcurrentMap<String, Long> lastSent =
            new ConcurrentHashMap<>();

    public RestaurantOwnerRegistrationOtpService(
            RestaurantOwnerRepository ownerRepository,
            PasswordEncoder passwordEncoder,
            JavaMailSender mailSender) {

        this.ownerRepository = ownerRepository;
        this.passwordEncoder = passwordEncoder;
        this.mailSender = mailSender;
    }

    /**
     * Sends a registration OTP to the restaurant owner's email.
     */
    public synchronized void sendOtp(String rawEmail) {

        String email = normalizeEmail(rawEmail);

        if (ownerRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException(
                    "This email is already registered. Please use another email."
            );
        }

        long now = Instant.now().getEpochSecond();

        Long previousSent = lastSent.get(email);

        if (previousSent != null &&
                now - previousSent < RESEND_WAIT_SECONDS) {

            long remaining =
                    RESEND_WAIT_SECONDS - (now - previousSent);

            throw new IllegalArgumentException(
                    "Please wait " + remaining +
                    " seconds before requesting another OTP."
            );
        }

        String otp = String.format(
                "%06d",
                secureRandom.nextInt(1_000_000)
        );

        OtpData data = new OtpData(
                passwordEncoder.encode(otp),
                now + OTP_EXPIRY_SECONDS
        );

        otpStore.put(email, data);

        try {

            SimpleMailMessage message = new SimpleMailMessage();

            message.setFrom(fromEmail);
            message.setTo(email);
            message.setSubject(
                    "Food Xpress - Restaurant Registration Email Verification"
            );

            message.setText(
                    "Hello,\n\n" +
                    "Thank you for registering your restaurant with Food Xpress!\n\n" +
                    "Your email verification OTP is: " + otp + "\n\n" +
                    "This OTP is valid for 5 minutes.\n" +
                    "You can request another OTP after 60 seconds.\n\n" +
                    "Please do not share this OTP with anyone.\n\n" +
                    "Regards,\n" +
                    "Food Xpress Team ♨"
            );

            mailSender.send(message);

            lastSent.put(email, now);

        } catch (Exception exception) {

            otpStore.remove(email);

            throw new IllegalStateException(
                    "Unable to send OTP email. Please try again later.",
                    exception
            );
        }
    }

    /**
     * Verifies the OTP but keeps it temporarily for final registration.
     */
    public synchronized void verifyOtp(
            String rawEmail,
            String rawOtp) {

        String email = normalizeEmail(rawEmail);

        if (rawOtp == null || !rawOtp.matches("\\d{6}")) {
            throw new IllegalArgumentException(
                    "Please enter a valid 6-digit OTP."
            );
        }

        OtpData data = otpStore.get(email);

        if (data == null) {
            throw new IllegalArgumentException(
                    "OTP not found. Please request a new OTP."
            );
        }

        long now = Instant.now().getEpochSecond();

        if (now > data.expiresAt) {

            otpStore.remove(email);
            lastSent.remove(email);

            throw new IllegalArgumentException(
                    "OTP has expired. Please request a new OTP."
            );
        }

        if (data.attempts >= MAX_ATTEMPTS) {

            otpStore.remove(email);
            lastSent.remove(email);

            throw new IllegalArgumentException(
                    "Maximum OTP attempts exceeded. Please request a new OTP."
            );
        }

        if (!passwordEncoder.matches(rawOtp, data.hashedOtp)) {

            data.attempts++;

            if (data.attempts >= MAX_ATTEMPTS) {
                otpStore.remove(email);
                lastSent.remove(email);

                throw new IllegalArgumentException(
                        "Maximum OTP attempts exceeded. Please request a new OTP."
                );
            }

            throw new IllegalArgumentException(
                    "Incorrect OTP. " +
                    (MAX_ATTEMPTS - data.attempts) +
                    " attempts remaining."
            );
        }

        data.verified = true;
    }

    /**
     * Checks that the email OTP was verified before registration.
     * This method does not consume the OTP.
     */
    public synchronized void validateVerifiedOtp(
            String rawEmail,
            String rawOtp) {

        String email = normalizeEmail(rawEmail);

        OtpData data = otpStore.get(email);

        if (data == null) {
            throw new IllegalArgumentException(
                    "Please verify your email before registering."
            );
        }

        long now = Instant.now().getEpochSecond();

        if (now > data.expiresAt) {

            otpStore.remove(email);
            lastSent.remove(email);

            throw new IllegalArgumentException(
                    "Your email verification OTP has expired. Please verify again."
            );
        }

        if (!data.verified) {
            throw new IllegalArgumentException(
                    "Please verify your email before registering."
            );
        }

        if (rawOtp == null ||
                !passwordEncoder.matches(rawOtp, data.hashedOtp)) {

            throw new IllegalArgumentException(
                    "Registration OTP does not match the verified OTP."
            );
        }
    }

    /**
     * Consumes the OTP after successful restaurant registration.
     */
    public synchronized void consumeVerifiedOtp(String rawEmail) {

        String email = normalizeEmail(rawEmail);

        OtpData data = otpStore.get(email);

        if (data == null || !data.verified ||
                Instant.now().getEpochSecond() > data.expiresAt) {

            throw new IllegalArgumentException(
                    "Email verification is no longer valid. Please verify again."
            );
        }

        otpStore.remove(email);
        lastSent.remove(email);
    }

    private String normalizeEmail(String rawEmail) {

        if (rawEmail == null || rawEmail.trim().isEmpty()) {
            throw new IllegalArgumentException(
                    "Email address is required."
            );
        }

        String email = rawEmail.trim().toLowerCase();

        if (!email.matches("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")) {
            throw new IllegalArgumentException(
                    "Please enter a valid email address."
            );
        }

        return email;
    }

    private static class OtpData {

        private final String hashedOtp;
        private final long expiresAt;

        private int attempts;
        private boolean verified;

        private OtpData(String hashedOtp, long expiresAt) {
            this.hashedOtp = hashedOtp;
            this.expiresAt = expiresAt;
            this.attempts = 0;
            this.verified = false;
        }
    }
}
