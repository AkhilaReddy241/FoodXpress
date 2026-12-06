
package com.example.FoodXpress_backend.dto;

import java.math.BigDecimal;

public record RestaurantCategoryUpdateRequest(
        String category,
        BigDecimal commissionRate
) {
}
