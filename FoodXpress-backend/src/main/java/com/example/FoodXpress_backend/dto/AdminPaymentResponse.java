
package com.example.FoodXpress_backend.dto;

import java.time.LocalDateTime;

public record AdminPaymentResponse(
        String paymentId,
        Long orderId,
        String customerName,
        LocalDateTime paymentDate,
        String paymentMethod,
        String paymentStatus,
        double amount,
        String razorpayOrderId,
        String razorpayPaymentId,
        String refundId,
        String refundStatus,
        LocalDateTime refundDate
) {
}

