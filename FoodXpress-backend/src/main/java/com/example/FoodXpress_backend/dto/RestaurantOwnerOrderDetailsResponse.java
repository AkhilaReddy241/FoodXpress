
package com.example.FoodXpress_backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record RestaurantOwnerOrderDetailsResponse(
        Long orderId,
        LocalDateTime orderDate,
        String status,

        // Customer details
        Long customerId,
        String customerName,
        String customerEmail,
        String customerPhone,

        // Delivery address
        String addressLabel,
        String recipientName,
        String deliveryPhone,
        String addressLine,
        String city,
        String state,
        String pincode,

        // Payment and pricing
        String couponCode,
        double subtotal,
        double discountAmount,
        double totalAmount,
        String paymentMethod,
        String paymentStatus,

        // Assigned delivery partner
        Long deliveryPartnerId,
        String deliveryPartnerName,
        String deliveryPartnerEmail,
        String deliveryPartnerPhone,
        String deliveryPartnerVehicleType,
        String deliveryPartnerVehicleNumber,

        // Food items belonging to this restaurant
        List<OrderItemResponse> items
) {
}
