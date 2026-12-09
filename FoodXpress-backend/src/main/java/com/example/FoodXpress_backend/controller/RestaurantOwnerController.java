
package com.example.FoodXpress_backend.controller;

import com.example.FoodXpress_backend.dto.RestaurantOwnerAuthResponse;
import com.example.FoodXpress_backend.dto.RestaurantOwnerLoginRequest;
import com.example.FoodXpress_backend.dto.RestaurantOwnerProfileResponse;
import com.example.FoodXpress_backend.dto.RestaurantOwnerRegisterRequest;

import com.example.FoodXpress_backend.entity.CustomerOrder;
import com.example.FoodXpress_backend.entity.OrderItem;
import com.example.FoodXpress_backend.entity.Restaurant;

import com.example.FoodXpress_backend.repository.CustomerOrderRepository;
import com.example.FoodXpress_backend.repository.RestaurantRepository;

import com.example.FoodXpress_backend.service.RestaurantOwnerService;
import com.example.FoodXpress_backend.service.RestaurantOwnerPasswordResetService;
import com.example.FoodXpress_backend.service.RestaurantOwnerRegistrationOtpService;

import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/restaurant-owners")
public class RestaurantOwnerController {

    private final RestaurantOwnerService ownerService;
    private final RestaurantOwnerPasswordResetService passwordResetService;
    private final RestaurantOwnerRegistrationOtpService registrationOtpService;

    private final CustomerOrderRepository customerOrderRepository;
    private final RestaurantRepository restaurantRepository;

    public RestaurantOwnerController(
            RestaurantOwnerService ownerService,
            RestaurantOwnerPasswordResetService passwordResetService,
            RestaurantOwnerRegistrationOtpService registrationOtpService,
            CustomerOrderRepository customerOrderRepository,
            RestaurantRepository restaurantRepository) {

        this.ownerService = ownerService;
        this.passwordResetService = passwordResetService;
        this.registrationOtpService = registrationOtpService;
        this.customerOrderRepository = customerOrderRepository;
        this.restaurantRepository = restaurantRepository;
    }

    // ==========================================
    // SEND RESTAURANT REGISTRATION OTP
    // ==========================================

    @PostMapping("/registration/send-otp")
    public ResponseEntity<?> sendRegistrationOtp(
            @RequestBody Map<String, String> request) {

        try {
            registrationOtpService.sendOtp(request.get("email"));

            return ResponseEntity.ok(
                    Map.of("message",
                            "Registration OTP sent successfully to your email.")
            );

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", safeMessage(ex)));

        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // VERIFY RESTAURANT REGISTRATION OTP
    // ==========================================

    @PostMapping("/registration/verify-otp")
    public ResponseEntity<?> verifyRegistrationOtp(
            @RequestBody Map<String, String> request) {

        try {
            registrationOtpService.verifyOtp(
                    request.get("email"),
                    request.get("otp")
            );

            return ResponseEntity.ok(
                    Map.of("message",
                            "Email verified successfully. You can continue registration.")
            );

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // REGISTER RESTAURANT OWNER
    // ==========================================

    @PostMapping(
            value = "/register",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<?> register(
            @ModelAttribute RestaurantOwnerRegisterRequest request) {

        try {
            RestaurantOwnerAuthResponse response =
                    ownerService.register(request);

            return ResponseEntity.status(HttpStatus.CREATED).body(response);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // LOGIN RESTAURANT OWNER
    // ==========================================

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody RestaurantOwnerLoginRequest request) {

        try {
            RestaurantOwnerAuthResponse response =
                    ownerService.login(request);

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // GET RESTAURANT APPLICATION STATUS
    // ==========================================

    @GetMapping("/application-status")
    public ResponseEntity<?> getApplicationStatus(
            Authentication authentication) {

        try {
            Long ownerId = getAuthenticatedId(authentication);

            Map<String, Object> status =
                    ownerService.getApplicationStatus(ownerId);

            return ResponseEntity.ok(status);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // SEND PASSWORD RESET OTP
    // ==========================================

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(
            @RequestBody Map<String, String> request) {

        try {
            String message =
                    passwordResetService.sendOtp(request.get("email"));

            return ResponseEntity.ok(Map.of("message", message));

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // VERIFY PASSWORD RESET OTP
    // ==========================================

    @PostMapping("/verify-reset-otp")
    public ResponseEntity<?> verifyResetOtp(
            @RequestBody Map<String, String> request) {

        try {
            String message = passwordResetService.verifyOtp(
                    request.get("email"),
                    request.get("otp")
            );

            return ResponseEntity.ok(Map.of("message", message));

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // RESET RESTAURANT OWNER PASSWORD
    // ==========================================

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(
            @RequestBody Map<String, String> request) {

        try {
            String message = passwordResetService.resetPassword(
                    request.get("email"),
                    request.get("otp"),
                    request.get("newPassword")
            );

            return ResponseEntity.ok(Map.of("message", message));

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // GET RESTAURANT OWNER PROFILE
    // ==========================================

    @GetMapping("/profile")
    public ResponseEntity<?> getProfile(
            Authentication authentication) {

        try {
            Long ownerId = getAuthenticatedId(authentication);

            RestaurantOwnerProfileResponse profile =
                    ownerService.getProfile(ownerId);

            return ResponseEntity.ok(profile);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // UPDATE RESTAURANT OWNER PROFILE
    // ==========================================

    @PutMapping(
            value = "/profile",
            consumes = MediaType.APPLICATION_JSON_VALUE
    )
    public ResponseEntity<?> updateProfile(
            Authentication authentication,
            @RequestBody RestaurantOwnerRegisterRequest request) {

        try {
            Long ownerId = getAuthenticatedId(authentication);

            RestaurantOwnerProfileResponse profile =
                    ownerService.updateProfile(ownerId, request);

            return ResponseEntity.ok(profile);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", safeMessage(ex))
            );
        }
    }

    // ==========================================
    // UPDATE RESTAURANT PROFILE PHOTO
    // ==========================================

    @PutMapping(
            value = "/profile/image",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<?> updateRestaurantImage(
            Authentication authentication,
            @RequestParam(
                    value = "restaurantImage",
                    required = false
            )
            MultipartFile restaurantImage) {

        try {
            Long ownerId = getAuthenticatedId(authentication);

            RestaurantOwnerProfileResponse profile =
                    ownerService.updateRestaurantImage(
                            ownerId,
                            restaurantImage
                    );

            return ResponseEntity.ok(profile);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // UPDATE FSSAI LICENCE DETAILS
    // ==========================================

    @PutMapping(
            value = "/profile/fssai",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<?> updateFssai(
            Authentication authentication,

            @RequestParam("fssaiLicenseNumber")
            String licenseNumber,

            @RequestParam("fssaiValidFrom")
            String validFrom,

            @RequestParam("fssaiValidUntil")
            String validUntil,

            @RequestParam(
                    value = "fssaiDocument",
                    required = false
            )
            MultipartFile document) {

        try {
            Long ownerId = getAuthenticatedId(authentication);

            RestaurantOwnerProfileResponse profile =
                    ownerService.updateFssaiDetails(
                            ownerId,
                            licenseNumber,
                            validFrom,
                            validUntil,
                            document
                    );

            return ResponseEntity.ok(profile);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // VIEW PRIVATE FSSAI DOCUMENT
    // ==========================================

    @GetMapping("/profile/fssai/document")
    public ResponseEntity<?> viewFssaiDocument(
            Authentication authentication) {

        try {
            Long ownerId = getAuthenticatedId(authentication);

            Resource document =
                    ownerService.getFssaiDocument(ownerId);

            String filename = document.getFilename();

            MediaType contentType = MediaTypeFactory
                    .getMediaType(filename != null ? filename : "")
                    .orElse(MediaType.APPLICATION_OCTET_STREAM);

            HttpHeaders headers = new HttpHeaders();

            headers.setContentType(contentType);

            headers.setContentDisposition(
                    ContentDisposition.inline()
                            .filename(
                                    filename != null
                                            ? filename
                                            : "fssai-document"
                            )
                            .build()
            );

            headers.set("X-Content-Type-Options", "nosniff");
            headers.setCacheControl("no-store");

            return new ResponseEntity<>(
                    document,
                    headers,
                    HttpStatus.OK
            );

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(
                    Map.of("message", safeMessage(ex))
            );
        }
    }

    // ==========================================
    // RESTAURANT PAYMENTS & EARNINGS
    // ==========================================

    @GetMapping("/earnings")
    public ResponseEntity<?> getRestaurantEarnings(
            Authentication authentication) {

        try {
            Long ownerId = getAuthenticatedId(authentication);

            Restaurant restaurant = restaurantRepository
                    .findByRestaurantOwner_Id(ownerId)
                    .orElseThrow(() -> new IllegalArgumentException(
                            "No restaurant found for this account."
                    ));

            Long restaurantId = restaurant.getId();

            List<CustomerOrder> orders =
                    customerOrderRepository.findOrdersForRestaurantOwner(ownerId);

            BigDecimal totalRevenue = BigDecimal.ZERO;
            BigDecimal paidCustomerPayments = BigDecimal.ZERO;
            BigDecimal pendingCustomerPayments = BigDecimal.ZERO;

            int paidOrderCount = 0;
            int pendingOrderCount = 0;
            int deliveredOrderCount = 0;

            List<Map<String, Object>> paymentHistory = new ArrayList<>();

            for (CustomerOrder order : orders) {

                BigDecimal restaurantGross = BigDecimal.ZERO;

                if (order.getItems() != null) {
                    for (OrderItem item : order.getItems()) {

                        if (item.getRestaurant() != null
                                && restaurantId.equals(item.getRestaurant().getId())) {

                            restaurantGross = restaurantGross.add(
                                    money(item.getSubtotal())
                            );
                        }
                    }
                }

                if (restaurantGross.compareTo(BigDecimal.ZERO) <= 0) {
                    continue;
                }

                // Allocate the order discount proportionally.
                BigDecimal orderSubtotal = money(order.getSubtotal());
                BigDecimal orderDiscount = money(order.getDiscountAmount());

                BigDecimal restaurantDiscount = BigDecimal.ZERO;

                if (orderSubtotal.compareTo(BigDecimal.ZERO) > 0
                        && orderDiscount.compareTo(BigDecimal.ZERO) > 0) {

                    restaurantDiscount = orderDiscount
                            .multiply(restaurantGross)
                            .divide(orderSubtotal, 2, RoundingMode.HALF_UP);

                    if (restaurantDiscount.compareTo(restaurantGross) > 0) {
                        restaurantDiscount = restaurantGross;
                    }
                }

                BigDecimal restaurantAmount = restaurantGross
                        .subtract(restaurantDiscount)
                        .max(BigDecimal.ZERO)
                        .setScale(2, RoundingMode.HALF_UP);

                String paymentStatus = order.getPaymentStatus() == null
                        ? "UNKNOWN"
                        : order.getPaymentStatus().toString().toUpperCase();

                String orderStatus = order.getStatus() == null
                        ? "UNKNOWN"
                        : order.getStatus().toString().toUpperCase();

                boolean cancelled = orderStatus.equals("CANCELLED")
                        || orderStatus.equals("REJECTED");

                boolean paid = paymentStatus.equals("PAID");
                boolean pending = paymentStatus.equals("PENDING");
                boolean delivered = orderStatus.equals("DELIVERED");

                if (!cancelled && paid) {
                    paidCustomerPayments =
                            paidCustomerPayments.add(restaurantAmount);
                    paidOrderCount++;
                }

                if (!cancelled && pending) {
                    pendingCustomerPayments =
                            pendingCustomerPayments.add(restaurantAmount);
                    pendingOrderCount++;
                }

                if (delivered && paid && !cancelled) {
                    totalRevenue = totalRevenue.add(restaurantAmount);
                    deliveredOrderCount++;
                }

                Map<String, Object> historyItem = new LinkedHashMap<>();

                historyItem.put("orderId", order.getId());
                historyItem.put("orderDate", order.getOrderDate());
                historyItem.put("orderStatus", orderStatus);
                historyItem.put("amount", restaurantAmount);
                historyItem.put("paymentMethod", order.getPaymentMethod());
                historyItem.put("paymentStatus", paymentStatus);

                paymentHistory.add(historyItem);
            }

            Map<String, Object> response = new LinkedHashMap<>();

            response.put("restaurantId", restaurantId);
            response.put("restaurantName", restaurant.getName());

            response.put(
                    "totalRevenue",
                    totalRevenue.setScale(2, RoundingMode.HALF_UP)
            );

            response.put(
                    "paidCustomerPayments",
                    paidCustomerPayments.setScale(2, RoundingMode.HALF_UP)
            );

            response.put(
                    "pendingCustomerPayments",
                    pendingCustomerPayments.setScale(2, RoundingMode.HALF_UP)
            );

            response.put("paidOrderCount", paidOrderCount);
            response.put("pendingOrderCount", pendingOrderCount);
            response.put("deliveredOrderCount", deliveredOrderCount);

            response.put("paymentHistory", paymentHistory);

            response.put(
                    "note",
                    "Revenue is calculated from delivered orders with successful customer payments. Customer payment status does not represent restaurant payout settlement."
            );

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(
                    Map.of("message", safeMessage(ex)));
        }
    }

    // ==========================================
    // MONEY CONVERSION
    // ==========================================

    private BigDecimal money(Object value) {

        if (value == null) {
            return BigDecimal.ZERO;
        }

        if (value instanceof BigDecimal decimal) {
            return decimal;
        }

        return new BigDecimal(value.toString());
    }

    // ==========================================
    // GET AUTHENTICATED OWNER ID
    // ==========================================

    private Long getAuthenticatedId(
            Authentication authentication) {

        if (authentication == null
                || authentication.getPrincipal() == null) {

            throw new IllegalArgumentException(
                    "Please log in again."
            );
        }

        Object principal = authentication.getPrincipal();

        if (principal instanceof Long id) {
            return id;
        }

        if (principal instanceof Integer id) {
            return id.longValue();
        }

        try {
            return Long.parseLong(principal.toString());

        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException(
                    "Unable to identify the logged-in account."
            );
        }
    }

    // ==========================================
    // SAFE ERROR MESSAGE
    // ==========================================

    private String safeMessage(RuntimeException ex) {

        String message = ex.getMessage();

        return message == null || message.isBlank()
                ? "The request could not be completed."
                : message;
    }
}
