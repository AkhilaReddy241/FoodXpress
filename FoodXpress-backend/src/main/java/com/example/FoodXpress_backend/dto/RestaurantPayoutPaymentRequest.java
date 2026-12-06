
package com.example.FoodXpress_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RestaurantPayoutPaymentRequest(

        @NotBlank(message = "Transaction reference is required")
        @Size(max = 150, message = "Transaction reference is too long")
        String transactionReference,

        @Size(max = 500, message = "Payment note is too long")
        String paymentNote

) {
}
