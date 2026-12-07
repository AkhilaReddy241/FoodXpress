
package com.example.FoodXpress_backend.repository;

import com.example.FoodXpress_backend.entity.RestaurantPayout;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface RestaurantPayoutRepository
        extends JpaRepository<RestaurantPayout, Long> {

    boolean existsByRestaurant_IdAndCustomerOrder_Id(
            Long restaurantId,
            Long orderId
    );

    List<RestaurantPayout> findByStatusOrderByCreatedAtDesc(
            String status
    );

    List<RestaurantPayout> findAllByOrderByCreatedAtDesc();

    List<RestaurantPayout> findByRestaurant_IdOrderByCreatedAtDesc(
            Long restaurantId
    );

    // MySQL-native row lock for payout approval and payment recording.
    @Query(
        value = """
            SELECT *
            FROM restaurant_payouts
            WHERE id = :payoutId
            FOR UPDATE
            """,
        nativeQuery = true
    )
    Optional<RestaurantPayout> findByIdForUpdate(
            @Param("payoutId") Long payoutId
    );
}
