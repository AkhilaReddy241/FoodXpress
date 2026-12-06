
package com.example.FoodXpress_backend.controller;

import com.example.FoodXpress_backend.dto.ReviewRequest;
import com.example.FoodXpress_backend.dto.ReviewResponse;
import com.example.FoodXpress_backend.service.ReviewService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reviews")
@CrossOrigin(origins = {
        "http://localhost:5173",
        "https://food-xpress-rust.vercel.app",
        "https://food-xpress-2e93gm43y-akhilareddy241.vercel.app"
})
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    // CUSTOMER - Create a review for an individual food item
    @PostMapping
    public ResponseEntity<ReviewResponse> createReview(
            @AuthenticationPrincipal Long customerId,
            @Valid @RequestBody ReviewRequest request) {

        ReviewResponse response =
                reviewService.createReview(customerId, request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    // CUSTOMER - Get my reviews
    @GetMapping("/my")
    public ResponseEntity<List<ReviewResponse>> getMyReviews(
            @AuthenticationPrincipal Long customerId) {

        return ResponseEntity.ok(
                reviewService.getCustomerReviews(customerId)
        );
    }

    // CUSTOMER - Check whether a particular food item was already reviewed
    @GetMapping("/check-item")
    public ResponseEntity<Boolean> hasReviewedFoodItem(
            @AuthenticationPrincipal Long customerId,
            @RequestParam Long orderItemId) {

        return ResponseEntity.ok(
                reviewService.hasCustomerReviewedOrderItem(
                        customerId,
                        orderItemId
                )
        );
    }

    // LEGACY - Check whether a restaurant was already reviewed
    @GetMapping("/check")
    public ResponseEntity<Boolean> hasReviewedRestaurant(
            @AuthenticationPrincipal Long customerId,
            @RequestParam Long orderId,
            @RequestParam Long restaurantId) {

        return ResponseEntity.ok(
                reviewService.hasCustomerReviewedRestaurant(
                        customerId,
                        orderId,
                        restaurantId
                )
        );
    }

    // CUSTOMER - Update own review
    @PutMapping("/{reviewId}")
    public ResponseEntity<ReviewResponse> updateReview(
            @AuthenticationPrincipal Long customerId,
            @PathVariable Long reviewId,
            @RequestBody ReviewRequest request) {

        return ResponseEntity.ok(
                reviewService.updateReview(
                        customerId,
                        reviewId,
                        request
                )
        );
    }

    // CUSTOMER - Delete own review
    @DeleteMapping("/{reviewId}")
    public ResponseEntity<Void> deleteReview(
            @AuthenticationPrincipal Long customerId,
            @PathVariable Long reviewId) {

        reviewService.deleteReview(customerId, reviewId);

        return ResponseEntity.noContent().build();
    }

    // RESTAURANT - Get reviews for restaurant
    @GetMapping("/restaurant/{restaurantId}")
    public ResponseEntity<List<ReviewResponse>> getRestaurantReviews(
            @PathVariable Long restaurantId) {

        return ResponseEntity.ok(
                reviewService.getRestaurantReviews(restaurantId)
        );
    }

    // RESTAURANT - Get average rating
    @GetMapping("/restaurant/{restaurantId}/average")
    public ResponseEntity<Double> getRestaurantAverageRating(
            @PathVariable Long restaurantId) {

        return ResponseEntity.ok(
                reviewService.getRestaurantAverageRating(restaurantId)
        );
    }

    // RESTAURANT - Get review count
    @GetMapping("/restaurant/{restaurantId}/count")
    public ResponseEntity<Long> getRestaurantReviewCount(
            @PathVariable Long restaurantId) {

        return ResponseEntity.ok(
                reviewService.getRestaurantReviewCount(restaurantId)
        );
    }

    // ADMIN - Get all customer reviews
    @GetMapping("/admin/all")
    public ResponseEntity<List<ReviewResponse>> getAllReviews() {

        return ResponseEntity.ok(
                reviewService.getAllReviews()
        );
    }

    // ADMIN - Delete any customer review
    @DeleteMapping("/admin/{reviewId}")
    public ResponseEntity<Void> adminDeleteReview(
            @PathVariable Long reviewId) {

        reviewService.deleteReviewByAdmin(reviewId);

        return ResponseEntity.noContent().build();
    }

    // Get reviews belonging to a particular order
    @GetMapping("/order/{orderId}")
    public ResponseEntity<List<ReviewResponse>> getOrderReviews(
            @PathVariable Long orderId) {

        return ResponseEntity.ok(
                reviewService.getOrderReviews(orderId)
        );
    }
}
