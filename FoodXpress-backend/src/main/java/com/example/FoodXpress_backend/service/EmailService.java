
package com.example.FoodXpress_backend.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;

@Service
public class EmailService {

    // Gmail credentials are read directly from environment variables.
    // Empty defaults prevent Spring placeholder resolution errors.

    @Value("${GMAIL_CLIENT_ID:}")
    private String gmailClientId;

    @Value("${GMAIL_CLIENT_SECRET:}")
    private String gmailClientSecret;

    @Value("${GMAIL_REFRESH_TOKEN:}")
    private String gmailRefreshToken;

    @Value("${GMAIL_SENDER_EMAIL:}")
    private String gmailSenderEmail;

    // Optional separate admin notification email.
    // Falls back to the Gmail sender address.
    @Value("${FOODXPRESS_ADMIN_EMAIL:${GMAIL_SENDER_EMAIL:}}")
    private String adminEmail;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .build();

    private final ObjectMapper objectMapper = new ObjectMapper();

    private volatile String cachedAccessToken;
    private volatile long accessTokenExpiresAt = 0;

    // =========================================================
    // VALIDATE GMAIL CONFIGURATION
    // =========================================================

    private void validateGmailConfiguration() {

        if (gmailClientId == null || gmailClientId.isBlank()
                || gmailClientSecret == null
                || gmailClientSecret.isBlank()
                || gmailRefreshToken == null
                || gmailRefreshToken.isBlank()
                || gmailSenderEmail == null
                || gmailSenderEmail.isBlank()) {

            throw new IllegalStateException(
                    "Gmail configuration is missing. "
                    + "Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, "
                    + "GMAIL_REFRESH_TOKEN and GMAIL_SENDER_EMAIL "
                    + "environment variables."
            );
        }
    }

    // =========================================================
    // GET GMAIL ACCESS TOKEN
    // =========================================================

    private synchronized String getGmailAccessToken() {

        try {
            validateGmailConfiguration();

            if (cachedAccessToken != null
                    && System.currentTimeMillis() < accessTokenExpiresAt) {
                return cachedAccessToken;
            }

            String formData =
                    "client_id=" + URLEncoder.encode(
                            gmailClientId, StandardCharsets.UTF_8)
                    + "&client_secret=" + URLEncoder.encode(
                            gmailClientSecret, StandardCharsets.UTF_8)
                    + "&refresh_token=" + URLEncoder.encode(
                            gmailRefreshToken, StandardCharsets.UTF_8)
                    + "&grant_type=refresh_token";

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://oauth2.googleapis.com/token"))
                    .timeout(Duration.ofSeconds(30))
                    .header("Content-Type",
                            "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(formData))
                    .build();

            HttpResponse<String> response = httpClient.send(
                    request,
                    HttpResponse.BodyHandlers.ofString()
            );

            if (response.statusCode() != 200) {
                throw new RuntimeException(
                        "Gmail token refresh failed. HTTP status: "
                                + response.statusCode()
                                + ". Response: " + response.body()
                );
            }

            JsonNode tokenResponse =
                    objectMapper.readTree(response.body());

            JsonNode accessTokenNode =
                    tokenResponse.get("access_token");

            if (accessTokenNode == null
                    || accessTokenNode.asString().isBlank()) {
                throw new RuntimeException(
                        "Google did not return an access token."
                );
            }

            cachedAccessToken = accessTokenNode.asString();

            long expiresIn = tokenResponse.has("expires_in")
                    ? tokenResponse.get("expires_in").asLong()
                    : 3600;

            accessTokenExpiresAt = System.currentTimeMillis()
                    + Math.max(60, expiresIn - 60) * 1000;

            return cachedAccessToken;

        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new RuntimeException(
                    "Gmail token request was interrupted.", e
            );

        } catch (Exception e) {
            throw new RuntimeException(
                    "Unable to obtain Gmail access token: "
                            + e.getMessage(), e
            );
        }
    }

    // =========================================================
    // SEND HTML EMAIL THROUGH GMAIL API
    // =========================================================

    public void sendHtmlEmail(
            String to,
            String subject,
            String html) {

        try {
            validateGmailConfiguration();

            if (to == null || to.isBlank()) {
                throw new IllegalArgumentException(
                        "Recipient email address is missing."
                );
            }

            if (subject == null || html == null) {
                throw new IllegalArgumentException(
                        "Email subject or content is missing."
                );
            }

            String accessToken = getGmailAccessToken();

            String encodedSubject = "=?UTF-8?B?"
                    + Base64.getEncoder().encodeToString(
                            subject.getBytes(StandardCharsets.UTF_8))
                    + "?=";

            String encodedHtml = Base64.getMimeEncoder()
                    .encodeToString(
                            html.getBytes(StandardCharsets.UTF_8));

            String mimeMessage =
                    "From: " + gmailSenderEmail + "\r\n"
                    + "To: " + to + "\r\n"
                    + "Subject: " + encodedSubject + "\r\n"
                    + "MIME-Version: 1.0\r\n"
                    + "Content-Type: text/html; charset=UTF-8\r\n"
                    + "Content-Transfer-Encoding: base64\r\n"
                    + "\r\n"
                    + encodedHtml;

            String rawEmail = Base64.getUrlEncoder()
                    .withoutPadding()
                    .encodeToString(
                            mimeMessage.getBytes(StandardCharsets.UTF_8));

            String requestBody = objectMapper.writeValueAsString(
                    Map.of("raw", rawEmail)
            );

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(
                            "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"))
                    .timeout(Duration.ofSeconds(30))
                    .header("Authorization", "Bearer " + accessToken)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                    .build();

            HttpResponse<String> response = httpClient.send(
                    request,
                    HttpResponse.BodyHandlers.ofString()
            );

            if (response.statusCode() < 200
                    || response.statusCode() >= 300) {

                System.err.println("========== GMAIL SEND FAILED ==========");
                System.err.println("Recipient: " + to);
                System.err.println("Subject: " + subject);
                System.err.println("HTTP Status: " + response.statusCode());
                System.err.println("Gmail Error Response: " + response.body());
                System.err.println("=======================================");

                throw new RuntimeException(
                        "Gmail email sending failed. HTTP status: "
                                + response.statusCode()
                                + ". Response: " + response.body()
                );
            }

            JsonNode gmailResponse =
                    objectMapper.readTree(response.body());

            String messageId = gmailResponse.has("id")
                    ? gmailResponse.get("id").asString()
                    : "Not returned";

            System.out.println("========== GMAIL EMAIL RESULT ==========");
            System.out.println("Recipient: " + to);
            System.out.println("Subject: " + subject);
            System.out.println("Gmail HTTP Status: " + response.statusCode());
            System.out.println("Gmail Message ID: " + messageId);
            System.out.println("========================================");

        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new RuntimeException(
                    "Gmail email request was interrupted.", e
            );

        } catch (Exception e) {
            throw new RuntimeException(
                    "Failed to send email through Gmail API: "
                            + e.getMessage(), e
            );
        }
    }

    // =========================================================
    // ABANDONED CART REMINDER
    // =========================================================

    public void sendAbandonedCartReminder(
            String customerEmail,
            String customerName,
            String cartUrl) {

        String safeName = escapeHtml(
                customerName == null || customerName.isBlank()
                        ? "Customer" : customerName
        );

        String safeCartUrl = escapeHtml(
                cartUrl == null ? "#" : cartUrl
        );

        String html = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { margin:0; padding:0; background-color:#f5f1fa; font-family:Arial,sans-serif; }
                        .container { max-width:600px; margin:30px auto; background:white; border-radius:12px; overflow:hidden; box-shadow:0 4px 15px rgba(0,0,0,0.08); }
                        .header { background:#351078; color:white; padding:25px; text-align:center; }
                        .brand { font-size:28px; font-weight:bold; }
                        .content { padding:30px; color:#333333; }
                        .content h2 { color:#351078; }
                        .button { display:inline-block; margin-top:20px; padding:13px 24px; background:#641bc2; color:white !important; text-decoration:none; border-radius:8px; font-weight:bold; }
                        .footer { padding:20px; text-align:center; color:#777777; font-size:13px; background:#fafafa; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <div class="brand">♨ Food Xpress</div>
                        </div>
                        <div class="content">
                            <h2>Hello %s,</h2>
                            <p>You have some delicious food waiting in your Food Xpress cart.</p>
                            <p>You added items to your cart but haven't completed your order yet.</p>
                            <p>Don't leave your food waiting! Continue to your cart and complete your order.</p>
                            <a class="button" href="%s">Complete Your Order</a>
                        </div>
                        <div class="footer">
                            ♨ Food Xpress<br>
                            Fresh food. Fast delivery.
                        </div>
                    </div>
                </body>
                </html>
                """.formatted(safeName, safeCartUrl);

        sendHtmlEmail(
                customerEmail,
                "Your Food Xpress cart is waiting for you ♨",
                html
        );
    }

    // =========================================================
    // NEW RESTAURANT REGISTRATION - ADMIN NOTIFICATION
    // =========================================================

    public void sendNewRestaurantRegistrationEmail(
            String restaurantName,
            String restaurantEmail,
            String phone,
            String cuisine) {

        String safeRestaurantName = escapeHtml(
                restaurantName == null || restaurantName.isBlank()
                        ? "Restaurant" : restaurantName
        );

        String safeEmail = escapeHtml(
                restaurantEmail == null || restaurantEmail.isBlank()
                        ? "Not provided" : restaurantEmail
        );

        String safePhone = escapeHtml(
                phone == null || phone.isBlank()
                        ? "Not provided" : phone
        );

        String safeCuisine = escapeHtml(
                cuisine == null || cuisine.isBlank()
                        ? "Not provided" : cuisine
        );

        String html = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { margin:0; padding:0; background-color:#f5f1fa; font-family:Arial,sans-serif; }
                        .container { max-width:620px; margin:30px auto; background:white; border-radius:12px; overflow:hidden; box-shadow:0 4px 15px rgba(0,0,0,0.08); }
                        .header { background:#351078; color:white; padding:25px; text-align:center; }
                        .brand { font-size:28px; font-weight:bold; }
                        .content { padding:30px; color:#333333; }
                        .content h2 { color:#351078; }
                        .details { background:#f7f3fb; border-radius:8px; padding:20px; margin-top:20px; }
                        .row { margin-bottom:12px; }
                        .label { font-weight:bold; color:#351078; }
                        .status { display:inline-block; margin-top:15px; padding:8px 14px; border-radius:20px; background:#fff3cd; color:#856404; font-weight:bold; }
                        .footer { padding:20px; text-align:center; color:#777777; font-size:13px; background:#fafafa; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <div class="brand">♨ Food Xpress</div>
                        </div>
                        <div class="content">
                            <h2>New Restaurant Registration</h2>
                            <p>A new restaurant has registered on Food Xpress and is waiting for admin approval.</p>
                            <div class="details">
                                <div class="row"><span class="label">Restaurant Name:</span> %s</div>
                                <div class="row"><span class="label">Email:</span> %s</div>
                                <div class="row"><span class="label">Phone:</span> %s</div>
                                <div class="row"><span class="label">Cuisine:</span> %s</div>
                                <div class="status">PENDING APPROVAL</div>
                            </div>
                            <p style="margin-top:25px;">Please log in to the Food Xpress Admin Dashboard to review this restaurant registration.</p>
                        </div>
                        <div class="footer">♨ Food Xpress<br>Admin Notification</div>
                    </div>
                </body>
                </html>
                """.formatted(
                safeRestaurantName,
                safeEmail,
                safePhone,
                safeCuisine
        );

        sendHtmlEmail(
                adminEmail,
                "New Restaurant Approval Request - Food Xpress",
                html
        );
    }

    // =========================================================
    // NEW DELIVERY PARTNER REGISTRATION - ADMIN NOTIFICATION
    // =========================================================

    public void sendNewDeliveryPartnerRegistrationEmail(
            String fullName,
            String email,
            String phone,
            String vehicleType,
            String vehicleNumber,
            String licenseNumber) {

        String safeName = escapeHtml(
                fullName == null || fullName.isBlank()
                        ? "Delivery Partner" : fullName
        );

        String safeEmail = escapeHtml(
                email == null || email.isBlank()
                        ? "Not provided" : email
        );

        String safePhone = escapeHtml(
                phone == null || phone.isBlank()
                        ? "Not provided" : phone
        );

        String safeVehicleType = escapeHtml(
                vehicleType == null || vehicleType.isBlank()
                        ? "Not provided" : vehicleType
        );

        String safeVehicleNumber = escapeHtml(
                vehicleNumber == null || vehicleNumber.isBlank()
                        ? "Not provided" : vehicleNumber
        );

        String safeLicenseNumber = escapeHtml(
                licenseNumber == null || licenseNumber.isBlank()
                        ? "Not provided" : licenseNumber
        );

        String html = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { margin:0; padding:0; background-color:#f5f1fa; font-family:Arial,sans-serif; }
                        .container { max-width:620px; margin:30px auto; background:white; border-radius:12px; overflow:hidden; box-shadow:0 4px 15px rgba(0,0,0,0.08); }
                        .header { background:#351078; color:white; padding:25px; text-align:center; }
                        .brand { font-size:28px; font-weight:bold; }
                        .content { padding:30px; color:#333333; }
                        .content h2 { color:#351078; }
                        .details { background:#f7f3fb; border-radius:8px; padding:20px; margin-top:20px; }
                        .row { margin-bottom:12px; }
                        .label { font-weight:bold; color:#351078; }
                        .status { display:inline-block; margin-top:15px; padding:8px 14px; border-radius:20px; background:#fff3cd; color:#856404; font-weight:bold; }
                        .notice { margin-top:20px; padding:15px; background:#f5f1fa; border-radius:8px; font-size:14px; }
                        .footer { padding:20px; text-align:center; color:#777777; font-size:13px; background:#fafafa; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header"><div class="brand">♨ Food Xpress</div></div>
                        <div class="content">
                            <h2>New Delivery Partner Registration</h2>
                            <p>A new delivery partner has registered on Food Xpress and is waiting for admin approval.</p>
                            <div class="details">
                                <div class="row"><span class="label">Full Name:</span> %s</div>
                                <div class="row"><span class="label">Email:</span> %s</div>
                                <div class="row"><span class="label">Phone:</span> %s</div>
                                <div class="row"><span class="label">Vehicle Type:</span> %s</div>
                                <div class="row"><span class="label">Vehicle Number:</span> %s</div>
                                <div class="row"><span class="label">License Number:</span> %s</div>
                                <div class="status">PENDING APPROVAL</div>
                            </div>
                            <div class="notice">Please log in to the Food Xpress Admin Dashboard to review and approve or reject this delivery partner.</div>
                        </div>
                        <div class="footer">♨ Food Xpress<br>Admin Notification</div>
                    </div>
                </body>
                </html>
                """.formatted(
                safeName,
                safeEmail,
                safePhone,
                safeVehicleType,
                safeVehicleNumber,
                safeLicenseNumber
        );

        sendHtmlEmail(
                adminEmail,
                "New Delivery Partner Approval Request - Food Xpress",
                html
        );
    }

    // =========================================================
    // RESTAURANT REGISTRATION CONFIRMATION
    // =========================================================

    public void sendRestaurantRegistrationConfirmationEmail(
            String restaurantName,
            String restaurantEmail) {

        String safeRestaurantName = escapeHtml(
                restaurantName == null || restaurantName.isBlank()
                        ? "Restaurant" : restaurantName
        );

        String html = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { margin:0; padding:0; background-color:#f5f1fa; font-family:Arial,sans-serif; }
                        .container { max-width:600px; margin:30px auto; background:white; border-radius:12px; overflow:hidden; box-shadow:0 4px 15px rgba(0,0,0,0.08); }
                        .header { background:#351078; color:white; padding:25px; text-align:center; }
                        .brand { font-size:28px; font-weight:bold; }
                        .content { padding:30px; color:#333333; line-height:1.6; }
                        .content h2 { color:#351078; }
                        .status { display:inline-block; margin:15px 0; padding:9px 16px; border-radius:20px; background:#fff3cd; color:#856404; font-weight:bold; }
                        .notice { margin-top:20px; padding:15px; background:#f7f3fb; border-radius:8px; }
                        .footer { padding:20px; text-align:center; color:#777777; font-size:13px; background:#fafafa; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header"><div class="brand">♨ Food Xpress</div></div>
                        <div class="content">
                            <h2>Registration Submitted Successfully!</h2>
                            <p>Hello %s,</p>
                            <p>Thank you for registering your restaurant with Food Xpress.</p>
                            <p>We have successfully received your restaurant registration details.</p>
                            <div class="status">PENDING ADMIN APPROVAL</div>
                            <div class="notice">
                                <strong>What happens next?</strong>
                                <p>Our Admin team will review your restaurant details and documents. You will receive another notification once the review is completed.</p>
                            </div>
                            <p>Thank you for choosing Food Xpress. We look forward to working with you!</p>
                        </div>
                        <div class="footer">♨ Food Xpress<br>Fresh food. Fast delivery.</div>
                    </div>
                </body>
                </html>
                """.formatted(safeRestaurantName);

        sendHtmlEmail(
                restaurantEmail,
                "Food Xpress - Restaurant Registration Received",
                html
        );
    }

    // =========================================================
    // RESTAURANT APPROVED
    // =========================================================

    public void sendRestaurantApprovalEmail(
            String restaurantName,
            String ownerEmail) {

        String safeRestaurantName = escapeHtml(
                restaurantName == null || restaurantName.isBlank()
                        ? "Your restaurant" : restaurantName
        );

        String html = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { margin:0; padding:0; background-color:#f5f1fa; font-family:Arial,sans-serif; }
                        .container { max-width:600px; margin:30px auto; background:white; border-radius:12px; overflow:hidden; }
                        .header { background:#351078; color:white; padding:25px; text-align:center; }
                        .brand { font-size:28px; font-weight:bold; }
                        .content { padding:30px; color:#333333; line-height:1.6; }
                        h2 { color:#351078; }
                        .status { display:inline-block; padding:10px 18px; border-radius:20px; background:#d4edda; color:#155724; font-weight:bold; }
                        .footer { padding:20px; text-align:center; color:#777777; font-size:13px; background:#fafafa; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header"><div class="brand">♨ Food Xpress</div></div>
                        <div class="content">
                            <h2>Congratulations!</h2>
                            <p>Hello %s,</p>
                            <p>Great news! Your restaurant registration has been reviewed and approved by our Food Xpress Admin team.</p>
                            <div class="status">APPLICATION APPROVED</div>
                            <p>Your restaurant is now approved to start operating on Food Xpress.</p>
                            <p>You can log in to your Restaurant Owner account and access your dashboard.</p>
                            <p>Thank you for choosing Food Xpress!</p>
                        </div>
                        <div class="footer">♨ Food Xpress<br>Fresh food. Fast delivery.</div>
                    </div>
                </body>
                </html>
                """.formatted(safeRestaurantName);

        sendHtmlEmail(
                ownerEmail,
                "Congratulations! Your Restaurant is Approved - Food Xpress",
                html
        );
    }

    // =========================================================
    // RESTAURANT REJECTED
    // =========================================================

    public void sendRestaurantRejectionEmail(
            String restaurantName,
            String ownerEmail,
            String reason) {

        String safeRestaurantName = escapeHtml(
                restaurantName == null || restaurantName.isBlank()
                        ? "Your restaurant" : restaurantName
        );

        String safeReason = escapeHtml(
                reason == null || reason.isBlank()
                        ? "Please contact Food Xpress Admin for more information."
                        : reason
        );

        String html = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { margin:0; padding:0; background-color:#f5f1fa; font-family:Arial,sans-serif; }
                        .container { max-width:600px; margin:30px auto; background:white; border-radius:12px; overflow:hidden; }
                        .header { background:#351078; color:white; padding:25px; text-align:center; }
                        .brand { font-size:28px; font-weight:bold; }
                        .content { padding:30px; color:#333333; line-height:1.6; }
                        h2 { color:#351078; }
                        .status { display:inline-block; padding:10px 18px; border-radius:20px; background:#f8d7da; color:#721c24; font-weight:bold; }
                        .reason { margin-top:20px; padding:18px; background:#fff3f3; border-left:4px solid #dc3545; border-radius:8px; overflow-wrap:anywhere; white-space:pre-wrap; }
                        .footer { padding:20px; text-align:center; color:#777777; font-size:13px; background:#fafafa; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header"><div class="brand">♨ Food Xpress</div></div>
                        <div class="content">
                            <h2>Restaurant Application Update</h2>
                            <p>Hello %s,</p>
                            <p>Thank you for registering your restaurant with Food Xpress.</p>
                            <p>After reviewing your application, our Admin team is unable to approve it at this time.</p>
                            <div class="status">APPLICATION REJECTED</div>
                            <h3>Reason provided by Admin:</h3>
                            <div class="reason">%s</div>
                            <p>Please review the reason above. If you have questions, contact the Food Xpress Admin team.</p>
                        </div>
                        <div class="footer">♨ Food Xpress<br>Fresh food. Fast delivery.</div>
                    </div>
                </body>
                </html>
                """.formatted(safeRestaurantName, safeReason);

        sendHtmlEmail(
                ownerEmail,
                "Food Xpress - Restaurant Application Update",
                html
        );
    }

    // =========================================================
    // DELIVERY PARTNER REGISTRATION OTP
    // =========================================================

    public void sendDeliveryPartnerRegistrationOtp(
            String email,
            String otp) {

        String safeOtp = escapeHtml(otp);

        String html = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { margin:0; padding:0; background-color:#f5f1fa; font-family:Arial,sans-serif; }
                        .container { max-width:600px; margin:30px auto; background:white; border-radius:12px; overflow:hidden; box-shadow:0 4px 15px rgba(0,0,0,0.08); }
                        .header { background:#351078; color:white; padding:25px; text-align:center; }
                        .brand { font-size:28px; font-weight:bold; }
                        .content { padding:30px; color:#333333; line-height:1.6; }
                        .otp { background:#f3eaff; padding:18px; text-align:center; border-radius:8px; margin:20px 0; }
                        .otp strong { font-size:30px; letter-spacing:8px; color:#641bc2; }
                        .notice { color:#a33; font-size:14px; }
                        .footer { padding:20px; text-align:center; color:#777777; font-size:13px; background:#fafafa; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header"><div class="brand">♨ Food Xpress</div></div>
                        <div class="content">
                            <h2>Email Verification</h2>
                            <p>Hello,</p>
                            <p>Thank you for registering as a Food Xpress delivery partner.</p>
                            <p>Your email verification OTP is:</p>
                            <div class="otp"><strong>%s</strong></div>
                            <p>This OTP is valid for 5 minutes.</p>
                            <p class="notice">Do not share this OTP with anyone. Food Xpress will never ask you to share it.</p>
                            <p>If you did not request this OTP, you can safely ignore this email.</p>
                        </div>
                        <div class="footer">♨ Food Xpress<br>Fresh food. Fast delivery.</div>
                    </div>
                </body>
                </html>
                """.formatted(safeOtp);

        sendHtmlEmail(
                email,
                "Food Xpress - Delivery Partner Email Verification",
                html
        );
    }

    // =========================================================
    // DELIVERY PARTNER REJECTED
    // =========================================================

    public void sendDeliveryPartnerRejectionEmail(
            String fullName,
            String partnerEmail,
            String reason) {

        String safeName = escapeHtml(
                fullName == null || fullName.isBlank()
                        ? "Delivery Partner" : fullName
        );

        String safeReason = escapeHtml(
                reason == null || reason.isBlank()
                        ? "Please contact Food Xpress Admin for more information."
                        : reason
        );

        String html = """
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { margin:0; padding:0; background-color:#f5f1fa; font-family:Arial,sans-serif; }
                        .container { max-width:600px; margin:30px auto; background:white; border-radius:12px; overflow:hidden; }
                        .header { background:#351078; color:white; padding:25px; text-align:center; }
                        .brand { font-size:28px; font-weight:bold; }
                        .content { padding:30px; color:#333333; line-height:1.6; }
                        h2 { color:#351078; }
                        .status { display:inline-block; padding:10px 18px; border-radius:20px; background:#f8d7da; color:#721c24; font-weight:bold; }
                        .reason { margin-top:20px; padding:18px; background:#fff3f3; border-left:4px solid #dc3545; border-radius:8px; overflow-wrap:anywhere; white-space:pre-wrap; }
                        .footer { padding:20px; text-align:center; color:#777777; font-size:13px; background:#fafafa; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header"><div class="brand">♨ Food Xpress</div></div>
                        <div class="content">
                            <h2>Delivery Partner Application Update</h2>
                            <p>Hello %s,</p>
                            <p>Thank you for applying to become a Food Xpress delivery partner.</p>
                            <p>After reviewing your application, our Admin team is unable to approve it at this time.</p>
                            <div class="status">APPLICATION REJECTED</div>
                            <h3>Reason provided by Admin:</h3>
                            <div class="reason">%s</div>
                            <p>You can check your application status by logging in to your Food Xpress delivery partner account.</p>
                            <p>Thank you for your interest in Food Xpress.</p>
                        </div>
                        <div class="footer">♨ Food Xpress<br>Fresh food. Fast delivery.</div>
                    </div>
                </body>
                </html>
                """.formatted(safeName, safeReason);

        sendHtmlEmail(
                partnerEmail,
                "Food Xpress - Delivery Partner Application Update",
                html
        );
    }

    // =========================================================
    // HTML ESCAPING
    // =========================================================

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
