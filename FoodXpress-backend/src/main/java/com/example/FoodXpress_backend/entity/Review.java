
package com.example.FoodXpress_backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "reviews")
public class Review {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "customer_id", nullable = false)
    private Long customerId;

    @Column(name = "order_id", nullable = false)
    private Long orderId;

    // The restaurant is retained for existing restaurant/admin review pages.
    @Column(name = "restaurant_id", nullable = false)
    private Long restaurantId;

    // Identifies the exact purchased food item being reviewed.
    // Nullable temporarily to preserve existing review records.
    @Column(name = "order_item_id", unique = true)
    private Long orderItemId;

    @Column(nullable = false)
    private Integer rating;

    @Column(nullable = false, length = 1000)
    private String feedback;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public Review() {
    }

    // New constructor for food-item reviews.
    public Review(
            Long customerId,
            Long orderId,
            Long restaurantId,
            Long orderItemId,
            Integer rating,
            String feedback
    ) {
        this.customerId = customerId;
        this.orderId = orderId;
        this.restaurantId = restaurantId;
        this.orderItemId = orderItemId;
        this.rating = rating;
        this.feedback = feedback;
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    // Retained for compatibility with existing service code.
    public Review(
            Long customerId,
            Long orderId,
            Long restaurantId,
            Integer rating,
            String feedback
    ) {
        this(
            customerId,
            orderId,
            restaurantId,
            null,
            rating,
            feedback
        );
    }

    @PrePersist
    public void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }

        if (this.updatedAt == null) {
            this.updatedAt = LocalDateTime.now();
        }
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public Long getCustomerId() {
        return customerId;
    }

    public void setCustomerId(Long customerId) {
        this.customerId = customerId;
    }

    public Long getOrderId() {
        return orderId;
    }

    public void setOrderId(Long orderId) {
        this.orderId = orderId;
    }

    public Long getRestaurantId() {
        return restaurantId;
    }

    public void setRestaurantId(Long restaurantId) {
        this.restaurantId = restaurantId;
    }

    public Long getOrderItemId() {
        return orderItemId;
    }

    public void setOrderItemId(Long orderItemId) {
        this.orderItemId = orderItemId;
    }

    public Integer getRating() {
        return rating;
    }

    public void setRating(Integer rating) {
        this.rating = rating;
    }

    public String getFeedback() {
        return feedback;
    }

    public void setFeedback(String feedback) {
        this.feedback = feedback;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}
