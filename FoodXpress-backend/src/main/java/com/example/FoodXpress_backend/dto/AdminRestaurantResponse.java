
package com.example.FoodXpress_backend.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AdminRestaurantResponse(
        Long id,

        String restaurantName,
        String cuisine,
        String description,

        double rating,
        int deliveryTimeMinutes,

        String imageUrl,
        double deliveryCharge,
        boolean freeDelivery,

        boolean active,
        String approvalStatus,

        Long ownerId,
        String ownerName,
        String ownerEmail,
        String ownerPhone,

        String ownerAddress,

        String ownerStreet,
        String ownerCity,
        String ownerState,
        String ownerPincode,

        String openingTime,
        String closingTime,
        String openingHours,
        boolean open,

        String fssaiLicenseNumber,
        String fssaiValidFrom,
        String fssaiValidUntil,
        String fssaiVerificationStatus,
        boolean fssaiDocumentUploaded,
        String fssaiDocumentFilename,

        String rejectionReason,

        // ==========================================
        // FOOD XPRESS COMMISSION DETAILS
        // ==========================================

        String restaurantCategory,
        BigDecimal commissionRate,
        LocalDateTime registeredAt,
        LocalDateTime categoryUpdatedAt,

        // ==========================================
        // AUTOMATIC COMMISSION TRACKING
        // ==========================================

        LocalDateTime approvedAt,
        long daysSinceApproval,
        long completedOrders,
        long ordersRemainingForPremium,
        double premiumProgressPercent

) {
}
