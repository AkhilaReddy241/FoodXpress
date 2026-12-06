
package com.example.FoodXpress_backend.dto;

public class RestaurantOwnerAuthResponse {

    private Long id;
    private Long restaurantId;
    private String restaurantName;
    private String email;
    private String token;
    private String message;

    public RestaurantOwnerAuthResponse(
            Long id,
            Long restaurantId,
            String restaurantName,
            String email,
            String token,
            String message) {

        this.id = id;
        this.restaurantId = restaurantId;
        this.restaurantName = restaurantName;
        this.email = email;
        this.token = token;
        this.message = message;
    }

    // Keep the old constructor for compatibility
    public RestaurantOwnerAuthResponse(
            Long id,
            String restaurantName,
            String email,
            String token,
            String message) {

        this(id, null, restaurantName, email, token, message);
    }

    public Long getId() {
        return id;
    }

    public Long getRestaurantId() {
        return restaurantId;
    }

    public String getRestaurantName() {
        return restaurantName;
    }

    public String getEmail() {
        return email;
    }

    public String getToken() {
        return token;
    }

    public String getMessage() {
        return message;
    }
}
