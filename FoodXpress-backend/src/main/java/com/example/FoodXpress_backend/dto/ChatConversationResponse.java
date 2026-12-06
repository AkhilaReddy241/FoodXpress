
package com.example.FoodXpress_backend.dto;

import com.example.FoodXpress_backend.entity.ConversationType;
import java.time.LocalDateTime;

public record ChatConversationResponse(
        Long id,
        Long orderId,
        Long customerId,
        Long restaurantOwnerId,
        Long deliveryPartnerId,
        ConversationType conversationType,
        LocalDateTime createdAt,
        String restaurantName,
        String deliveryPartnerName,
        LocalDateTime orderCreatedAt,
        String orderStatus
) {

    // Backward-compatible constructor for existing controller code.
    public ChatConversationResponse(
            Long id,
            Long orderId,
            Long customerId,
            Long restaurantOwnerId,
            Long deliveryPartnerId,
            ConversationType conversationType,
            LocalDateTime createdAt,
            String restaurantName,
            String deliveryPartnerName,
            LocalDateTime orderCreatedAt
    ) {
        this(
                id,
                orderId,
                customerId,
                restaurantOwnerId,
                deliveryPartnerId,
                conversationType,
                createdAt,
                restaurantName,
                deliveryPartnerName,
                orderCreatedAt,
                null
        );
    }
}
