
package com.example.FoodXpress_backend.repository;

import com.example.FoodXpress_backend.entity.RestaurantPayout;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Optional;

public interface RestaurantPayoutRepository
        extends JpaRepository<RestaurantPayout, Long> {

    // Check whether a payout already exists for this restaurant and order.
    boolean existsByRestaurant_IdAndCustomerOrder_Id(
            Long restaurantId,
            Long orderId
    );

    // Admin: view payouts by status.
    List<RestaurantPayout> findByStatusOrderByCreatedAtDesc(
            String status
    );

    // Admin: view all payout history.
    List<RestaurantPayout> findAllByOrderByCreatedAtDesc();

    // Restaurant: view its own payout history.
    List<RestaurantPayout> findByRestaurant_IdOrderByCreatedAtDesc(
            Long restaurantId
    );

    // Lock a payout during approval or payment recording.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT p
            FROM RestaurantPayout p
            WHERE p.id = :payoutId
            """)
    Optional<RestaurantPayout> findByIdForUpdate(
            @Param("payoutId") Long payoutId
    );
}
