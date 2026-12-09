
package com.example.FoodXpress_backend.controller;

import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.example.FoodXpress_backend.dto.AdminAuthResponse;
import com.example.FoodXpress_backend.dto.AdminLoginRequest;
import com.example.FoodXpress_backend.dto.AdminRestaurantResponse;
import com.example.FoodXpress_backend.dto.AdminCustomerResponse;
import com.example.FoodXpress_backend.dto.AdminOrderResponse;
import com.example.FoodXpress_backend.dto.FoodCategoryRequest;
import com.example.FoodXpress_backend.dto.FoodCategoryResponse;
import com.example.FoodXpress_backend.dto.ForgotPasswordRequest;
import com.example.FoodXpress_backend.dto.VerifyResetOtpRequest;
import com.example.FoodXpress_backend.dto.ResetPasswordRequest;

import com.example.FoodXpress_backend.service.AdminService;
import com.example.FoodXpress_backend.service.AdminPasswordResetService;
import com.example.FoodXpress_backend.service.AdminLoginOtpService;
import com.example.FoodXpress_backend.service.FoodCategoryService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;
    private final AdminPasswordResetService adminPasswordResetService;
    private final AdminLoginOtpService adminLoginOtpService;
    private final FoodCategoryService foodCategoryService;

    public AdminController(
            AdminService adminService,
            AdminPasswordResetService adminPasswordResetService,
            AdminLoginOtpService adminLoginOtpService,
            FoodCategoryService foodCategoryService) {

        this.adminService = adminService;
        this.adminPasswordResetService = adminPasswordResetService;
        this.adminLoginOtpService = adminLoginOtpService;
        this.foodCategoryService = foodCategoryService;
    }

    // =========================
    // SEND ADMIN LOGIN OTP
    // =========================

    @PostMapping("/login/send-otp")
    public ResponseEntity<?> sendLoginOtp(
            @RequestBody Map<String, String> request) {

        try {
            String email = request == null ? null : request.get("email");

            String message =
                    adminLoginOtpService.sendLoginOtp(email);

            return ResponseEntity.ok(
                    Map.of("message", message));

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .badRequest()
                    .body(Map.of("message", safeMessage(exception)));

        } catch (Exception exception) {

            return ResponseEntity
                    .status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of(
                            "message",
                            "Unable to send OTP right now. Please try again later."));
        }
    }

    // =========================
    // VERIFY ADMIN LOGIN OTP
    // =========================

    @PostMapping("/login/verify-otp")
    public ResponseEntity<?> verifyLoginOtp(
            @RequestBody Map<String, String> request) {

        try {
            String email = request == null ? null : request.get("email");
            String otp = request == null ? null : request.get("otp");

            String message =
                    adminLoginOtpService.verifyLoginOtp(email, otp);

            return ResponseEntity.ok(
                    Map.of(
                            "success", true,
                            "message", message
                    ));

        } catch (org.springframework.web.server.ResponseStatusException exception) {

            return ResponseEntity
                    .status(exception.getStatusCode())
                    .body(Map.of(
                            "success", false,
                            "message", exception.getReason() == null
                                    ? "OTP verification failed."
                                    : exception.getReason()
                    ));

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .badRequest()
                    .body(Map.of(
                            "success", false,
                            "message", safeMessage(exception)
                    ));

        } catch (Exception exception) {

            exception.printStackTrace();

            return ResponseEntity
                    .status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of(
                            "success", false,
                            "message", "Unable to verify OTP right now."
                    ));
        }
    }

    // =========================
    // ADMIN LOGIN
    // OTP + PASSWORD REQUIRED
    // =========================

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody AdminLoginRequest request) {

        try {
            AdminAuthResponse response =
                    adminService.login(request);

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", safeMessage(exception)));
        }
    }

    // =========================
    // ADMIN FORGOT PASSWORD
    // =========================

    @PostMapping("/forgot-password")
    public ResponseEntity<String> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request) {

        return ResponseEntity.ok(
                adminPasswordResetService.sendOtp(request.email()));
    }

    // =========================
    // VERIFY ADMIN RESET OTP
    // =========================

    @PostMapping("/verify-reset-otp")
    public ResponseEntity<String> verifyResetOtp(
            @Valid @RequestBody VerifyResetOtpRequest request) {

        return ResponseEntity.ok(
                adminPasswordResetService.verifyOtp(
                        request.email(),
                        request.otp()));
    }

    // =========================
    // RESET ADMIN PASSWORD
    // =========================

    @PostMapping("/reset-password")
    public ResponseEntity<String> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request) {

        return ResponseEntity.ok(
                adminPasswordResetService.resetPassword(
                        request.email(),
                        request.otp(),
                        request.newPassword()));
    }

    // =========================
    // GET ALL RESTAURANTS
    // =========================

    @GetMapping("/restaurants")
    public ResponseEntity<List<AdminRestaurantResponse>>
            getAllRestaurants() {

        return ResponseEntity.ok(
                adminService.getAllRestaurants());
    }

    // =========================
    // GET SINGLE RESTAURANT
    // =========================

    @GetMapping("/restaurants/{id}")
    public ResponseEntity<?> getRestaurantDetails(
            @PathVariable Long id) {

        try {
            return ResponseEntity.ok(
                    adminService.getRestaurantDetails(id));

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", safeMessage(exception)));
        }
    }

    // =========================
    // VIEW FSSAI DOCUMENT
    // =========================

    @GetMapping("/restaurants/{id}/fssai-document")
    public ResponseEntity<?> getFssaiDocument(
            @PathVariable Long id) {

        try {
            Resource document =
                    adminService.getFssaiDocument(id);

            String filename = document.getFilename();

            MediaType mediaType =
                    MediaType.APPLICATION_OCTET_STREAM;

            if (filename != null) {

                String lowerFilename = filename.toLowerCase();

                if (lowerFilename.endsWith(".pdf")) {
                    mediaType = MediaType.APPLICATION_PDF;

                } else if (lowerFilename.endsWith(".jpg")
                        || lowerFilename.endsWith(".jpeg")) {

                    mediaType = MediaType.IMAGE_JPEG;

                } else if (lowerFilename.endsWith(".png")) {
                    mediaType = MediaType.IMAGE_PNG;
                }
            }

            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .header(
                            HttpHeaders.CONTENT_DISPOSITION,
                            "inline; filename=\"" + filename + "\"")
                    .header("X-Content-Type-Options", "nosniff")
                    .header(HttpHeaders.CACHE_CONTROL, "no-store")
                    .body(document);

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", safeMessage(exception)));
        }
    }

    // =========================
    // VERIFY FSSAI DOCUMENT
    // =========================

    @PatchMapping("/restaurants/{id}/fssai/verify")
    public ResponseEntity<?> verifyFssai(
            @PathVariable Long id) {

        return performAction(
                () -> adminService.verifyFssai(id));
    }

    // =========================
    // REJECT FSSAI DOCUMENT
    // =========================

    @PatchMapping("/restaurants/{id}/fssai/reject")
    public ResponseEntity<?> rejectFssai(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> request) {

        try {
            String reason = request == null
                    ? null
                    : request.get("reason");

            return ResponseEntity.ok(
                    adminService.rejectFssai(id, reason));

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .badRequest()
                    .body(Map.of("message", safeMessage(exception)));
        }
    }

    // =========================
    // APPROVE RESTAURANT
    // =========================

    @PatchMapping("/restaurants/{id}/approve")
    public ResponseEntity<?> approveRestaurant(
            @PathVariable Long id) {

        return performAction(
                () -> adminService.approveRestaurant(id));
    }

    // =========================
    // REJECT RESTAURANT
    // =========================

    @PatchMapping("/restaurants/{id}/reject")
    public ResponseEntity<?> rejectRestaurant(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> request) {

        try {
            String reason = request == null
                    ? null
                    : request.get("reason");

            if (reason == null || reason.isBlank()) {
                return ResponseEntity
                        .badRequest()
                        .body(Map.of(
                                "message",
                                "A rejection reason is required."));
            }

            if (reason.trim().length() < 5) {
                return ResponseEntity
                        .badRequest()
                        .body(Map.of(
                                "message",
                                "Rejection reason must contain at least 5 characters."));
            }

            if (reason.trim().length() > 1000) {
                return ResponseEntity
                        .badRequest()
                        .body(Map.of(
                                "message",
                                "Rejection reason cannot exceed 1000 characters."));
            }

            return ResponseEntity.ok(
                    adminService.rejectRestaurant(
                            id,
                            reason.trim()));

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .badRequest()
                    .body(Map.of("message", safeMessage(exception)));
        }
    }

    // =========================
    // ACTIVATE RESTAURANT
    // =========================

    @PatchMapping("/restaurants/{id}/activate")
    public ResponseEntity<?> activateRestaurant(
            @PathVariable Long id) {

        return performAction(
                () -> adminService.activateRestaurant(id));
    }

    // =========================
    // DEACTIVATE RESTAURANT
    // =========================

    @PatchMapping("/restaurants/{id}/deactivate")
    public ResponseEntity<?> deactivateRestaurant(
            @PathVariable Long id) {

        return performAction(
                () -> adminService.deactivateRestaurant(id));
    }

    // =========================
    // CUSTOMER MANAGEMENT
    // =========================

    @GetMapping("/customers")
    public ResponseEntity<List<AdminCustomerResponse>>
            getAllCustomers() {

        return ResponseEntity.ok(
                adminService.getAllCustomers());
    }

    @GetMapping("/customers/search")
    public ResponseEntity<List<AdminCustomerResponse>>
            searchCustomers(
                    @RequestParam(required = false) String query) {

        return ResponseEntity.ok(
                adminService.searchCustomers(query));
    }

    @GetMapping("/customers/{id}")
    public ResponseEntity<?> getCustomerDetails(
            @PathVariable Long id) {

        return performAction(
                () -> adminService.getCustomerDetails(id));
    }

    @PatchMapping("/customers/{id}/block")
    public ResponseEntity<?> blockCustomer(
            @PathVariable Long id) {

        return performAction(
                () -> adminService.blockCustomer(id));
    }

    @PatchMapping("/customers/{id}/activate")
    public ResponseEntity<?> activateCustomer(
            @PathVariable Long id) {

        return performAction(
                () -> adminService.activateCustomer(id));
    }

    // =========================
    // ORDER MANAGEMENT
    // =========================

    @GetMapping("/orders")
    public ResponseEntity<List<AdminOrderResponse>>
            getAllOrders() {

        return ResponseEntity.ok(
                adminService.getAllOrders());
    }

    @GetMapping("/orders/{id}")
    public ResponseEntity<?> getOrderDetails(
            @PathVariable Long id) {

        try {
            return ResponseEntity.ok(
                    adminService.getOrderDetails(id));

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", safeMessage(exception)));
        }
    }

    // =========================
    // FOOD CATEGORY MANAGEMENT
    // =========================

    @GetMapping("/food-categories")
    public ResponseEntity<List<FoodCategoryResponse>>
            getAllFoodCategories() {

        return ResponseEntity.ok(
                foodCategoryService.getAllCategories());
    }

    @PostMapping("/food-categories")
    public ResponseEntity<?> addFoodCategory(
            @RequestBody FoodCategoryRequest request) {

        try {
            FoodCategoryResponse response =
                    foodCategoryService.addCategory(
                            request == null ? null : request.name());

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(response);

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .badRequest()
                    .body(Map.of("message", safeMessage(exception)));
        }
    }

    @PutMapping("/food-categories/{id}")
    public ResponseEntity<?> updateFoodCategory(
            @PathVariable Long id,
            @RequestBody FoodCategoryRequest request) {

        return performAction(
                () -> foodCategoryService.updateCategory(
                        id,
                        request == null ? null : request.name()));
    }

    @DeleteMapping("/food-categories/{id}")
    public ResponseEntity<?> deleteFoodCategory(
            @PathVariable Long id) {

        try {
            foodCategoryService.deleteCategory(id);

            return ResponseEntity.ok(
                    Map.of("message", "Food category deleted successfully."));

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .badRequest()
                    .body(Map.of("message", safeMessage(exception)));
        }
    }

    // =========================
    // COMMON ACTION RESPONSE
    // =========================

    private ResponseEntity<?> performAction(
            Supplier<?> action) {

        try {
            return ResponseEntity.ok(action.get());

        } catch (IllegalArgumentException exception) {

            return ResponseEntity
                    .badRequest()
                    .body(Map.of("message", safeMessage(exception)));
        }
    }

    // =========================
    // SAFE ERROR MESSAGE
    // =========================

    private String safeMessage(
            IllegalArgumentException exception) {

        String message = exception.getMessage();

        return message == null || message.isBlank()
                ? "The requested action could not be completed."
                : message;
    }
}
