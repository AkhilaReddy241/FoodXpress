
package com.example.FoodXpress_backend.repository;

import com.example.FoodXpress_backend.entity.Review;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ReviewRepository extends JpaRepository<Review, Long> {

    // Existing restaurant-level methods retained for compatibility.
    boolean existsByCustomerIdAndOrderIdAndRestaurantId(
            Long customerId,
            Long orderId,
            Long restaurantId
    );

    Optional<Review> findByCustomerIdAndOrderIdAndRestaurantId(
            Long customerId,
            Long orderId,
            Long restaurantId
    );

    // New food-item-level review methods.
    boolean existsByOrderItemId(Long orderItemId);

    boolean existsByCustomerIdAndOrderItemId(
            Long customerId,
            Long orderItemId
    );

    Optional<Review> findByOrderItemId(Long orderItemId);

    Optional<Review> findByCustomerIdAndOrderItemId(
            Long customerId,
            Long orderItemId
    );

    List<Review> findByOrderItemIdInOrderByCreatedAtDesc(
            List<Long> orderItemIds
    );

    // Customer reviews.
    List<Review> findByCustomerIdOrderByCreatedAtDesc(Long customerId);

    // Restaurant reviews.
    List<Review> findByRestaurantIdOrderByCreatedAtDesc(Long restaurantId);

    // Order reviews.
    List<Review> findByOrderIdOrderByCreatedAtDesc(Long orderId);

    // Admin reviews.
    List<Review> findAllByOrderByCreatedAtDesc();

    // Restaurant statistics.
    long countByRestaurantId(Long restaurantId);

    long countByRating(Integer rating);

    @Query("""
        SELECT AVG(r.rating)
        FROM Review r
        WHERE r.restaurantId = :restaurantId
    """)
    Double findAverageRatingByRestaurantId(
            @Param("restaurantId") Long restaurantId
    );
}
