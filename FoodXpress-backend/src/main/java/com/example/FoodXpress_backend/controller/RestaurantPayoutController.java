
package com.example.FoodXpress_backend.controller;

import com.example.FoodXpress_backend.dto.RestaurantPayoutPaymentRequest;
import com.example.FoodXpress_backend.dto.RestaurantPayoutResponse;
import com.example.FoodXpress_backend.dto.RestaurantPayoutReviewRequest;
import com.example.FoodXpress_backend.service.RestaurantPayoutService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/restaurant-payouts")
public class RestaurantPayoutController {

    private final RestaurantPayoutService restaurantPayoutService;

    public RestaurantPayoutController(
            RestaurantPayoutService restaurantPayoutService) {
        this.restaurantPayoutService = restaurantPayoutService;
    }

    // =========================================================
    // GENERATE ELIGIBLE RESTAURANT PAYOUTS
    // =========================================================

    @PostMapping("/generate")
    public ResponseEntity<?> generateEligiblePayouts() {

        try {

            List<RestaurantPayoutResponse> generated =
                    restaurantPayoutService.generateEligiblePayouts();

            return ResponseEntity.ok(
                    Map.of(
                            "success", true,
                            "message", "Restaurant payouts generated successfully",
                            "generatedCount", generated.size(),
                            "generatedPayouts", generated
                    )
            );

        } catch (Exception e) {

            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(
                            Map.of(
                                    "success", false,
                                    "message", safeMessage(e)
                            )
                    );
        }
    }

    // =========================================================
    // GET ALL RESTAURANT PAYOUTS
    // =========================================================

    @GetMapping
    public ResponseEntity<List<RestaurantPayoutResponse>> getAllPayouts() {

        return ResponseEntity.ok(
                restaurantPayoutService.getAllPayouts()
        );
    }

    // =========================================================
    // GET PAYOUTS BY STATUS
    // =========================================================

    @GetMapping("/status/{status}")
    public ResponseEntity<List<RestaurantPayoutResponse>> getPayoutsByStatus(
            @PathVariable String status) {

        return ResponseEntity.ok(
                restaurantPayoutService.getPayoutsByStatus(status)
        );
    }

    // =========================================================
    // APPROVE PAYOUT
    // =========================================================

    @PatchMapping("/{payoutId}/approve")
    public ResponseEntity<?> approvePayout(
            @PathVariable Long payoutId,
            @AuthenticationPrincipal Long adminId,
            @Valid @RequestBody(required = false)
            RestaurantPayoutReviewRequest request) {

        try {

            RestaurantPayoutResponse response =
                    restaurantPayoutService.approvePayout(
                            payoutId,
                            adminId,
                            request
                    );

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {

            return ResponseEntity.badRequest()
                    .body(Map.of("message", safeMessage(e)));
        }
    }

    // =========================================================
    // REJECT PAYOUT
    // =========================================================

    @PatchMapping("/{payoutId}/reject")
    public ResponseEntity<?> rejectPayout(
            @PathVariable Long payoutId,
            @AuthenticationPrincipal Long adminId,
            @Valid @RequestBody
            RestaurantPayoutReviewRequest request) {

        try {

            RestaurantPayoutResponse response =
                    restaurantPayoutService.rejectPayout(
                            payoutId,
                            adminId,
                            request
                    );

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {

            return ResponseEntity.badRequest()
                    .body(Map.of("message", safeMessage(e)));
        }
    }

    // =========================================================
    // MARK APPROVED PAYOUT AS PAID
    // =========================================================

    @PatchMapping("/{payoutId}/paid")
    public ResponseEntity<?> markPayoutAsPaid(
            @PathVariable Long payoutId,
            @AuthenticationPrincipal Long adminId,
            @Valid @RequestBody
            RestaurantPayoutPaymentRequest request) {

        try {

            RestaurantPayoutResponse response =
                    restaurantPayoutService.markPayoutAsPaid(
                            payoutId,
                            adminId,
                            request
                    );

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {

            return ResponseEntity.badRequest()
                    .body(Map.of("message", safeMessage(e)));
        }
    }

    // =========================================================
    // ERROR MESSAGE
    // =========================================================

    private String safeMessage(Exception e) {

        return e.getMessage() != null
                ? e.getMessage()
                : "Something went wrong while processing the payout";
    }
}
