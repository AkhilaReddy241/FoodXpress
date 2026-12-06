
package com.example.FoodXpress_backend.controller;

import com.example.FoodXpress_backend.entity.Restaurant;
import com.example.FoodXpress_backend.entity.RestaurantPayout;
import com.example.FoodXpress_backend.repository.RestaurantPayoutRepository;
import com.example.FoodXpress_backend.repository.RestaurantRepository;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/restaurant-owners")
public class RestaurantOwnerPayoutController {

    private final RestaurantPayoutRepository payoutRepository;
    private final RestaurantRepository restaurantRepository;

    public RestaurantOwnerPayoutController(
            RestaurantPayoutRepository payoutRepository,
            RestaurantRepository restaurantRepository) {

        this.payoutRepository = payoutRepository;
        this.restaurantRepository = restaurantRepository;
    }

    // =====================================================
    // GET LOGGED-IN RESTAURANT OWNER'S PAYOUTS AND EARNINGS
    // =====================================================

    @GetMapping("/payouts")
    public ResponseEntity<?> getRestaurantPayouts(
            Authentication authentication) {

        try {
            Long ownerId = getAuthenticatedId(authentication);

            Restaurant restaurant = restaurantRepository
                    .findByRestaurantOwner_Id(ownerId)
                    .orElseThrow(() -> new IllegalArgumentException(
                            "No restaurant found for this account."
                    ));

            List<RestaurantPayout> payouts =
                    payoutRepository.findByRestaurant_IdOrderByCreatedAtDesc(
                            restaurant.getId()
                    );

            BigDecimal totalPayoutAmount = BigDecimal.ZERO;
            BigDecimal paidPayoutAmount = BigDecimal.ZERO;
            BigDecimal pendingPayoutAmount = BigDecimal.ZERO;
            BigDecimal approvedPayoutAmount = BigDecimal.ZERO;

            int pendingCount = 0;
            int approvedCount = 0;
            int paidCount = 0;
            int rejectedCount = 0;

            List<Map<String, Object>> payoutHistory = new ArrayList<>();

            for (RestaurantPayout payout : payouts) {

                BigDecimal payoutAmount = money(payout.getPayoutAmount());
                String status = payout.getStatus() == null
                        ? "UNKNOWN"
                        : payout.getStatus().toUpperCase();

                if (!"REJECTED".equals(status)) {
                    totalPayoutAmount =
                            totalPayoutAmount.add(payoutAmount);
                }

                switch (status) {
                    case "PENDING" -> {
                        pendingPayoutAmount =
                                pendingPayoutAmount.add(payoutAmount);
                        pendingCount++;
                    }
                    case "APPROVED" -> {
                        approvedPayoutAmount =
                                approvedPayoutAmount.add(payoutAmount);
                        approvedCount++;
                    }
                    case "PAID" -> {
                        paidPayoutAmount =
                                paidPayoutAmount.add(payoutAmount);
                        paidCount++;
                    }
                    case "REJECTED" -> rejectedCount++;
                    default -> {
                        // Unknown statuses are shown in history only.
                    }
                }

                Map<String, Object> item = new LinkedHashMap<>();

                item.put("payoutId", payout.getId());

                item.put(
                        "orderId",
                        payout.getCustomerOrder() != null
                                ? payout.getCustomerOrder().getId()
                                : null
                );

                item.put("grossAmount", money(payout.getGrossAmount()));
                item.put("discountAmount", money(payout.getDiscountAmount()));
                item.put("eligibleAmount", money(payout.getEligibleAmount()));

                item.put("commissionTier", payout.getCommissionTier());
                item.put("commissionRate", money(payout.getCommissionRate()));
                item.put("commissionAmount", money(payout.getCommissionAmount()));

                item.put("payoutAmount", payoutAmount);
                item.put("status", status);

                item.put("transactionReference",
                        payout.getTransactionReference());

                item.put("paymentNote", payout.getPaymentNote());
                item.put("adminNote", payout.getAdminNote());

                item.put("approvedAt", payout.getApprovedAt());
                item.put("paidAt", payout.getPaidAt());
                item.put("createdAt", payout.getCreatedAt());

                payoutHistory.add(item);
            }

            Map<String, Object> response = new LinkedHashMap<>();

            response.put("restaurantId", restaurant.getId());
            response.put("restaurantName", restaurant.getName());

            response.put("totalPayoutRecords", payouts.size());

            response.put("totalPayoutAmount", totalPayoutAmount);
            response.put("paidPayoutAmount", paidPayoutAmount);
            response.put("pendingPayoutAmount", pendingPayoutAmount);
            response.put("approvedPayoutAmount", approvedPayoutAmount);

            response.put("pendingCount", pendingCount);
            response.put("approvedCount", approvedCount);
            response.put("paidCount", paidCount);
            response.put("rejectedCount", rejectedCount);

            response.put("payoutHistory", payoutHistory);

            response.put(
                    "note",
                    "Payout amounts are calculated by Food Xpress. Only payouts marked PAID are counted as money received from admin."
            );

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", safeMessage(ex)));
        }
    }

    // =====================================================
    // GET AUTHENTICATED RESTAURANT OWNER ID
    // =====================================================

    private Long getAuthenticatedId(Authentication authentication) {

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

    private BigDecimal money(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private String safeMessage(RuntimeException ex) {
        String message = ex.getMessage();

        return message == null || message.isBlank()
                ? "The request could not be completed."
                : message;
    }
}
