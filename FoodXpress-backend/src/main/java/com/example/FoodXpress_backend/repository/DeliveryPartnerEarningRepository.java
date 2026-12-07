
package com.example.FoodXpress_backend.repository;

import com.example.FoodXpress_backend.entity.DeliveryPartnerEarning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface DeliveryPartnerEarningRepository
        extends JpaRepository<DeliveryPartnerEarning, Long> {

    List<DeliveryPartnerEarning>
    findByDeliveryPartner_IdOrderByEarnedAtDesc(Long partnerId);

    Optional<DeliveryPartnerEarning>
    findByCustomerOrder_Id(Long orderId);

    boolean existsByCustomerOrder_Id(Long orderId);

    @Query("""
        SELECT COALESCE(SUM(e.earningAmount), 0)
        FROM DeliveryPartnerEarning e
        WHERE e.deliveryPartner.id = :partnerId
        """)
    BigDecimal getTotalEarnings(@Param("partnerId") Long partnerId);

    @Query("""
        SELECT COALESCE(SUM(e.earningAmount), 0)
        FROM DeliveryPartnerEarning e
        WHERE e.deliveryPartner.id = :partnerId
          AND e.payoutStatus = 'PENDING'
        """)
    BigDecimal getPendingPayout(@Param("partnerId") Long partnerId);

    @Query("""
        SELECT COALESCE(SUM(e.earningAmount), 0)
        FROM DeliveryPartnerEarning e
        WHERE e.deliveryPartner.id = :partnerId
          AND e.payoutStatus = 'PAID'
        """)
    BigDecimal getPaidPayout(@Param("partnerId") Long partnerId);

    @Query("""
        SELECT e
        FROM DeliveryPartnerEarning e
        JOIN FETCH e.deliveryPartner p
        JOIN FETCH e.customerOrder o
        WHERE e.payoutStatus = 'PENDING'
          AND e.earningAmount > 0
          AND o.status = 'DELIVERED'
          AND o.paymentStatus = 'PAID'
          AND (
              (
                  UPPER(e.paymentMethod) IN ('COD', 'CASH_ON_DELIVERY')
                  AND e.codSettlementStatus = 'SETTLED'
              )
              OR UPPER(e.paymentMethod) NOT IN ('COD', 'CASH_ON_DELIVERY')
          )
        ORDER BY e.earnedAt ASC
        """)
    List<DeliveryPartnerEarning> findEligiblePendingPayouts();

    // TiDB-compatible row locking query
    @Query(
        value = """
            SELECT *
            FROM delivery_partner_earnings
            WHERE id = :earningId
            FOR UPDATE
            """,
        nativeQuery = true
    )
    Optional<DeliveryPartnerEarning> findByIdForUpdate(
            @Param("earningId") Long earningId
    );
}
