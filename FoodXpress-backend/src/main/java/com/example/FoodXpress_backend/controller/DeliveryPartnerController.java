
package com.example.FoodXpress_backend.controller;

import com.example.FoodXpress_backend.dto.DeliveryPartnerLoginRequest;
import com.example.FoodXpress_backend.dto.DeliveryPartnerLocationRequest;
import com.example.FoodXpress_backend.dto.DeliveryPartnerProfileUpdateRequest;
import com.example.FoodXpress_backend.dto.DeliveryPartnerRegisterRequest;

import com.example.FoodXpress_backend.service.DeliveryPartnerNotificationService;
import com.example.FoodXpress_backend.service.DeliveryPartnerRegistrationOtpService;
import com.example.FoodXpress_backend.service.DeliveryPartnerForgotPasswordOtpService;
import com.example.FoodXpress_backend.service.DeliveryPartnerService;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/delivery-partners")
public class DeliveryPartnerController {

    private final DeliveryPartnerService deliveryPartnerService;
    private final DeliveryPartnerNotificationService notificationService;
    private final DeliveryPartnerRegistrationOtpService otpService;
    private final DeliveryPartnerForgotPasswordOtpService forgotPasswordOtpService;

    public DeliveryPartnerController(
            DeliveryPartnerService deliveryPartnerService,
            DeliveryPartnerNotificationService notificationService,
            DeliveryPartnerRegistrationOtpService otpService,
            DeliveryPartnerForgotPasswordOtpService forgotPasswordOtpService) {

        this.deliveryPartnerService = deliveryPartnerService;
        this.notificationService = notificationService;
        this.otpService = otpService;
        this.forgotPasswordOtpService = forgotPasswordOtpService;
    }

    // =========================================================
    // SEND REGISTRATION EMAIL OTP
    // =========================================================

    @PostMapping("/register/send-otp")
    public ResponseEntity<?> sendRegistrationOtp(
            @RequestBody Map<String, String> request) {
        try {
            otpService.sendOtp(request.get("email"));
            return ResponseEntity.ok(
                    Map.of("message", "OTP has been sent to your email address.")
            );
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", safeMessage(ex)));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", safeMessage(ex)));
        }
    }

    // =========================================================
    // VERIFY REGISTRATION EMAIL OTP
    // =========================================================

    @PostMapping("/register/verify-otp")
    public ResponseEntity<?> verifyRegistrationOtp(
            @RequestBody Map<String, String> request) {
        try {
            otpService.verifyOtp(request.get("email"), request.get("otp"));
            return ResponseEntity.ok(
                    Map.of("message",
                            "Email verified successfully. You can now register.")
            );
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", safeMessage(ex)));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", safeMessage(ex)));
        }
    }

    // =========================================================
    // FORGOT PASSWORD - SEND OTP
    // =========================================================

    @PostMapping("/forgot-password/send-otp")
    public ResponseEntity<?> sendForgotPasswordOtp(
            @RequestBody Map<String, String> request) {
        try {
            forgotPasswordOtpService.sendOtp(request.get("email"));
            return ResponseEntity.ok(
                    Map.of("message",
                            "Password reset OTP has been sent to your email.")
            );
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", safeMessage(ex)));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", safeMessage(ex)));
        }
    }

    // =========================================================
    // FORGOT PASSWORD - VERIFY OTP
    // =========================================================

    @PostMapping("/forgot-password/verify-otp")
    public ResponseEntity<?> verifyForgotPasswordOtp(
            @RequestBody Map<String, String> request) {
        try {
            forgotPasswordOtpService.verifyOtp(
                    request.get("email"), request.get("otp")
            );
            return ResponseEntity.ok(
                    Map.of("message",
                            "OTP verified successfully. You can reset your password.")
            );
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", safeMessage(ex)));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", safeMessage(ex)));
        }
    }

    // =========================================================
    // FORGOT PASSWORD - RESET PASSWORD
    // =========================================================

    @PostMapping("/forgot-password/reset")
    public ResponseEntity<?> resetForgottenPassword(
            @RequestBody Map<String, String> request) {
        try {
            forgotPasswordOtpService.resetPassword(
                    request.get("email"), request.get("newPassword")
            );
            return ResponseEntity.ok(
                    Map.of("message",
                            "Password reset successfully. Please log in with your new password.")
            );
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", safeMessage(ex)));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", safeMessage(ex)));
        }
    }

    // =========================================================
    // REGISTER
    // =========================================================

    @PostMapping(value = "/register",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> register(
            @ModelAttribute DeliveryPartnerRegisterRequest request) {
        try {
            return ResponseEntity.ok(deliveryPartnerService.register(request));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", safeMessage(ex)));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", safeMessage(ex)));
        }
    }

    // =========================================================
    // LOGIN
    // =========================================================

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody DeliveryPartnerLoginRequest request) {
        try {
            return ResponseEntity.ok(deliveryPartnerService.login(request));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", safeMessage(ex)));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", safeMessage(ex)));
        }
    }

    // =========================================================
    // APPLICATION STATUS
    // =========================================================

    @GetMapping("/application-status")
    public ResponseEntity<?> getApplicationStatus(
            @AuthenticationPrincipal Long partnerId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.getApplicationStatus(partnerId)
            );
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", safeMessage(ex)));
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // PROFILE
    // =========================================================

    @GetMapping("/profile")
    public ResponseEntity<?> getProfile(
            @AuthenticationPrincipal Long partnerId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(deliveryPartnerService.getProfile(partnerId));
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // UPDATE PROFILE
    // =========================================================

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(
            @AuthenticationPrincipal Long partnerId,
            @RequestBody DeliveryPartnerProfileUpdateRequest request) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.updateProfile(partnerId, request)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // DASHBOARD
    // =========================================================

    @GetMapping("/dashboard")
    public ResponseEntity<?> dashboard(
            @AuthenticationPrincipal Long partnerId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.getDashboard(partnerId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // AVAILABILITY
    // =========================================================

    @PatchMapping("/availability")
    public ResponseEntity<?> updateAvailability(
            @AuthenticationPrincipal Long partnerId,
            @RequestBody Map<String, Boolean> request) {
        try {
            if (partnerId == null) return unauthorized();

            Boolean available = request.get("available");

            if (available == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Available status is required."));
            }

            return ResponseEntity.ok(
                    deliveryPartnerService.updateAvailability(partnerId, available)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // ACCEPT ORDER
    // =========================================================

    @PatchMapping("/orders/{orderId}/accept")
    public ResponseEntity<?> acceptOrder(
            @AuthenticationPrincipal Long partnerId,
            @PathVariable Long orderId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.acceptOrder(partnerId, orderId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // REJECT ORDER
    // =========================================================

    @PatchMapping("/orders/{orderId}/reject")
    public ResponseEntity<?> rejectOrder(
            @AuthenticationPrincipal Long partnerId,
            @PathVariable Long orderId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.rejectOrder(partnerId, orderId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // MY DELIVERIES
    // =========================================================

    @GetMapping("/my-deliveries")
    public ResponseEntity<?> getMyDeliveries(
            @AuthenticationPrincipal Long partnerId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.getMyDeliveries(partnerId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // DELIVERY HISTORY
    // =========================================================

    @GetMapping("/history")
    public ResponseEntity<?> getDeliveryHistory(
            @AuthenticationPrincipal Long partnerId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.getDeliveryHistory(partnerId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // EARNINGS
    // =========================================================

    @GetMapping("/earnings")
    public ResponseEntity<?> getEarnings(
            @AuthenticationPrincipal Long partnerId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.getEarnings(partnerId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // PICKUP
    // =========================================================

    @PatchMapping("/orders/{orderId}/pickup")
    public ResponseEntity<?> confirmPickup(
            @AuthenticationPrincipal Long partnerId,
            @PathVariable Long orderId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.confirmPickup(partnerId, orderId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // ON THE WAY
    // =========================================================

    @PatchMapping("/orders/{orderId}/on-the-way")
    public ResponseEntity<?> markOnTheWay(
            @AuthenticationPrincipal Long partnerId,
            @PathVariable Long orderId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.markOnTheWay(partnerId, orderId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // LIVE GPS LOCATION UPDATE
    // Only the assigned partner can update location while ON_THE_WAY.
    // =========================================================

    @PatchMapping("/orders/{orderId}/location")
    public ResponseEntity<?> updatePartnerLocation(
            @AuthenticationPrincipal Long partnerId,
            @PathVariable Long orderId,
            @RequestBody DeliveryPartnerLocationRequest request) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.updatePartnerLocation(
                            partnerId, orderId, request
                    )
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // COD PAYMENT
    // =========================================================

    @PatchMapping("/orders/{orderId}/cod-payment")
    public ResponseEntity<?> confirmCodPayment(
            @AuthenticationPrincipal Long partnerId,
            @PathVariable Long orderId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.confirmCodPayment(partnerId, orderId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // DELIVERED
    // =========================================================

    @PatchMapping("/orders/{orderId}/delivered")
    public ResponseEntity<?> markDelivered(
            @AuthenticationPrincipal Long partnerId,
            @PathVariable Long orderId) {
        try {
            if (partnerId == null) return unauthorized();

            return ResponseEntity.ok(
                    deliveryPartnerService.markDelivered(partnerId, orderId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // GET NOTIFICATIONS
    // =========================================================

    @GetMapping("/notifications")
    public ResponseEntity<?> getNotifications(
            @AuthenticationPrincipal Long partnerId) {
        try {
            if (partnerId == null) return unauthorized();

            deliveryPartnerService.getProfile(partnerId);

            return ResponseEntity.ok(
                    notificationService.getNotifications(partnerId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // MARK NOTIFICATION AS READ
    // =========================================================

    @PatchMapping("/notifications/{notificationId}/read")
    public ResponseEntity<?> markNotificationAsRead(
            @AuthenticationPrincipal Long partnerId,
            @PathVariable Long notificationId) {
        try {
            if (partnerId == null) return unauthorized();

            deliveryPartnerService.getProfile(partnerId);

            return ResponseEntity.ok(
                    notificationService.markAsRead(partnerId, notificationId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // MARK ALL NOTIFICATIONS AS READ
    // =========================================================

    @PatchMapping("/notifications/read-all")
    public ResponseEntity<?> markAllNotificationsAsRead(
            @AuthenticationPrincipal Long partnerId) {
        try {
            if (partnerId == null) return unauthorized();

            deliveryPartnerService.getProfile(partnerId);

            return ResponseEntity.ok(
                    notificationService.markAllAsRead(partnerId)
            );
        } catch (IllegalArgumentException ex) {
            return forbidden(ex);
        } catch (Exception ex) {
            return serverError(ex);
        }
    }

    // =========================================================
    // COMMON RESPONSE HELPERS
    // =========================================================

    private ResponseEntity<?> unauthorized() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("message", "Authentication required."));
    }

    private ResponseEntity<?> forbidden(Exception ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("message", safeMessage(ex)));
    }

    private ResponseEntity<?> serverError(Exception ex) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("message", safeMessage(ex)));
    }

    private String safeMessage(Exception ex) {
        return ex.getMessage() == null
                ? "Something went wrong."
                : ex.getMessage();
    }
}
