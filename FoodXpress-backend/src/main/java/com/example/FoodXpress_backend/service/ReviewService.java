
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.dto.ReviewRequest;
import com.example.FoodXpress_backend.dto.ReviewResponse;
import com.example.FoodXpress_backend.entity.CustomerOrder;
import com.example.FoodXpress_backend.entity.OrderItem;
import com.example.FoodXpress_backend.entity.Review;
import com.example.FoodXpress_backend.repository.CustomerOrderRepository;
import com.example.FoodXpress_backend.repository.ReviewRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final CustomerOrderRepository customerOrderRepository;

    public ReviewService(
            ReviewRepository reviewRepository,
            CustomerOrderRepository customerOrderRepository
    ) {
        this.reviewRepository = reviewRepository;
        this.customerOrderRepository = customerOrderRepository;
    }

    // =========================================================
    // CREATE FOOD ITEM REVIEW
    // =========================================================

    @Transactional
    public ReviewResponse createReview(
            Long customerId,
            ReviewRequest request
    ) {

        if (customerId == null) {
            throw new RuntimeException(
                    "Customer authentication is required"
            );
        }

        if (request == null
                || request.getOrderId() == null
                || request.getOrderItemId() == null) {
            throw new RuntimeException(
                    "Order ID and food item ID are required"
            );
        }

        validateRatingAndFeedback(
                request.getRating(),
                request.getFeedback()
        );

        CustomerOrder order = customerOrderRepository
                .findById(request.getOrderId())
                .orElseThrow(() ->
                        new RuntimeException("Order not found")
                );

        if (order.getCustomer() == null
                || !Objects.equals(
                        order.getCustomer().getId(),
                        customerId
                )) {
            throw new RuntimeException(
                    "You are not allowed to review this order"
            );
        }

        if (!"DELIVERED".equalsIgnoreCase(order.getStatus())) {
            throw new RuntimeException(
                    "You can review food only after the order is delivered"
            );
        }

        OrderItem orderItem = order.getItems()
                .stream()
                .filter(Objects::nonNull)
                .filter(item ->
                        Objects.equals(
                                item.getId(),
                                request.getOrderItemId()
                        )
                )
                .findFirst()
                .orElseThrow(() ->
                        new RuntimeException(
                                "This food item does not belong to this order"
                        )
                );

        if (reviewRepository.existsByOrderItemId(orderItem.getId())) {
            throw new RuntimeException(
                    "You have already reviewed this food item"
            );
        }

        if (orderItem.getRestaurant() == null
                || orderItem.getRestaurant().getId() == null) {
            throw new RuntimeException(
                    "Restaurant information is missing for this food item"
            );
        }

        Long restaurantId = orderItem.getRestaurant().getId();

        Review review = new Review(
                customerId,
                order.getId(),
                restaurantId,
                orderItem.getId(),
                request.getRating(),
                request.getFeedback().trim()
        );

        Review savedReview = reviewRepository.save(review);

        return convertToResponse(savedReview);
    }

    // =========================================================
    // VALIDATE RATING AND FEEDBACK
    // =========================================================

    private void validateRatingAndFeedback(
            Integer rating,
            String feedback
    ) {

        if (rating == null || rating < 1 || rating > 5) {
            throw new RuntimeException(
                    "Rating must be between 1 and 5"
            );
        }

        if (feedback == null
                || feedback.trim().length() < 3
                || feedback.trim().length() > 1000) {
            throw new RuntimeException(
                    "Feedback must contain between 3 and 1000 characters"
            );
        }
    }

    // =========================================================
    // CUSTOMER REVIEWS
    // =========================================================

    @Transactional(readOnly = true)
    public List<ReviewResponse> getCustomerReviews(Long customerId) {

        return reviewRepository
                .findByCustomerIdOrderByCreatedAtDesc(customerId)
                .stream()
                .map(this::convertToResponse)
                .collect(Collectors.toList());
    }

    // =========================================================
    // RESTAURANT REVIEWS
    // =========================================================

    @Transactional(readOnly = true)
    public List<ReviewResponse> getRestaurantReviews(Long restaurantId) {

        return reviewRepository
                .findByRestaurantIdOrderByCreatedAtDesc(restaurantId)
                .stream()
                .map(this::convertToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public long getRestaurantReviewCount(Long restaurantId) {

        return reviewRepository.countByRestaurantId(restaurantId);
    }

    @Transactional(readOnly = true)
    public double getRestaurantAverageRating(Long restaurantId) {

        Double average =
                reviewRepository.findAverageRatingByRestaurantId(
                        restaurantId
                );

        return average == null ? 0.0 : average;
    }

    // =========================================================
    // ORDER REVIEWS
    // =========================================================

    @Transactional(readOnly = true)
    public List<ReviewResponse> getOrderReviews(Long orderId) {

        return reviewRepository
                .findByOrderIdOrderByCreatedAtDesc(orderId)
                .stream()
                .map(this::convertToResponse)
                .collect(Collectors.toList());
    }

    // =========================================================
    // ADMIN REVIEWS
    // =========================================================

    @Transactional(readOnly = true)
    public List<ReviewResponse> getAllReviews() {

        return reviewRepository
                .findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::convertToResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public void deleteReviewByAdmin(Long reviewId) {

        Review review = reviewRepository
                .findById(reviewId)
                .orElseThrow(() ->
                        new RuntimeException("Review not found")
                );

        reviewRepository.delete(review);
    }

    // =========================================================
    // CHECK FOOD ITEM REVIEW
    // =========================================================

    @Transactional(readOnly = true)
    public boolean hasCustomerReviewedOrderItem(
            Long customerId,
            Long orderItemId
    ) {

        return reviewRepository.existsByCustomerIdAndOrderItemId(
                customerId,
                orderItemId
        );
    }

    @Transactional(readOnly = true)
    public boolean hasCustomerReviewedRestaurant(
            Long customerId,
            Long orderId,
            Long restaurantId
    ) {

        return reviewRepository
                .existsByCustomerIdAndOrderIdAndRestaurantId(
                        customerId,
                        orderId,
                        restaurantId
                );
    }

    // =========================================================
    // UPDATE REVIEW
    // =========================================================

    @Transactional
    public ReviewResponse updateReview(
            Long customerId,
            Long reviewId,
            ReviewRequest request
    ) {

        Review review = reviewRepository
                .findById(reviewId)
                .orElseThrow(() ->
                        new RuntimeException("Review not found")
                );

        if (!Objects.equals(review.getCustomerId(), customerId)) {
            throw new RuntimeException(
                    "You are not allowed to update this review"
            );
        }

        if (request == null) {
            throw new RuntimeException(
                    "Review details are required"
            );
        }

        validateRatingAndFeedback(
                request.getRating(),
                request.getFeedback()
        );

        review.setRating(request.getRating());
        review.setFeedback(request.getFeedback().trim());

        Review updatedReview = reviewRepository.save(review);

        return convertToResponse(updatedReview);
    }

    // =========================================================
    // CUSTOMER - DELETE OWN REVIEW
    // =========================================================

    @Transactional
    public void deleteReview(
            Long customerId,
            Long reviewId
    ) {

        Review review = reviewRepository
                .findById(reviewId)
                .orElseThrow(() ->
                        new RuntimeException("Review not found")
                );

        if (!Objects.equals(review.getCustomerId(), customerId)) {
            throw new RuntimeException(
                    "You are not allowed to delete this review"
            );
        }

        reviewRepository.delete(review);
    }

    // =========================================================
    // CONVERT ENTITY TO RESPONSE
    // =========================================================

    private ReviewResponse convertToResponse(Review review) {

        ReviewResponse response = new ReviewResponse();

        response.setId(review.getId());
        response.setOrderId(review.getOrderId());
        response.setOrderItemId(review.getOrderItemId());
        response.setRestaurantId(review.getRestaurantId());
        response.setCustomerId(review.getCustomerId());

        response.setRating(review.getRating());
        response.setFeedback(review.getFeedback());

        response.setCreatedAt(review.getCreatedAt());
        response.setUpdatedAt(review.getUpdatedAt());

        customerOrderRepository.findById(review.getOrderId())
                .ifPresent(order -> {

                    if (order.getCustomer() != null) {
                        response.setCustomerName(
                                order.getCustomer().getName()
                        );
                    }

                    if (order.getItems() != null) {

                        order.getItems().stream()
                                .filter(Objects::nonNull)
                                .filter(item ->
                                        Objects.equals(
                                                item.getId(),
                                                review.getOrderItemId()
                                        )
                                )
                                .findFirst()
                                .ifPresent(item -> {

                                    response.setFoodName(
                                            item.getFoodName()
                                    );

                                    response.setRestaurantName(
                                            item.getRestaurantName()
                                    );

                                    // Original menu food item ID
                                    if (item.getFoodItem() != null) {
                                        response.setFoodItemId(
                                                item.getFoodItem().getId()
                                        );
                                    }
                                });
                    }
                });

        return response;
    }
}
