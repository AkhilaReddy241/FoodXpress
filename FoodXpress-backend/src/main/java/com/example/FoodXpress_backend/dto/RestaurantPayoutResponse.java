
package com.example.FoodXpress_backend.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record RestaurantPayoutResponse(
        Long id,
        Long restaurantId,
        String restaurantName,
        Long orderId,
        String paymentMethod,
        BigDecimal grossAmount,
        BigDecimal discountAmount,
        BigDecimal eligibleAmount,
        String commissionTier,
        BigDecimal commissionRate,
        BigDecimal commissionAmount,
        BigDecimal payoutAmount,
        String status,
        String transactionReference,
        String paymentNote,
        String adminNote,
        Long approvedByAdminId,
        Long paidByAdminId,
        LocalDateTime approvedAt,
        LocalDateTime paidAt,
        LocalDateTime createdAt
) {}
