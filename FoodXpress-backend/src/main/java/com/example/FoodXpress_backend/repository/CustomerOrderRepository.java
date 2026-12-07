
package com.example.FoodXpress_backend.repository;

import com.example.FoodXpress_backend.entity.CustomerOrder;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CustomerOrderRepository
        extends JpaRepository<CustomerOrder, Long> {

    // ============================================================
    // CUSTOMER ORDERS
    // ============================================================

    List<CustomerOrder> findByCustomer_IdOrderByOrderDateDesc(
            Long customerId
    );

    Optional<CustomerOrder> findByIdAndCustomer_Id(
            Long orderId,
            Long customerId
    );

    // Lock customer order using native SQL
    @Query(value = """
        SELECT *
        FROM customer_orders
        WHERE id = :orderId
          AND customer_id = :customerId
        FOR UPDATE
        """, nativeQuery = true)
    Optional<CustomerOrder> findCustomerOrderForUpdate(
            @Param("orderId") Long orderId,
            @Param("customerId") Long customerId
    );

    // ============================================================
    // RESTAURANT OWNER ORDERS
    // ============================================================

    @Query("""
        SELECT DISTINCT o
        FROM CustomerOrder o
        JOIN FETCH o.items i
        JOIN FETCH i.restaurant r
        LEFT JOIN FETCH o.customer
        LEFT JOIN FETCH o.deliveryPartner
        WHERE r.restaurantOwner.id = :ownerId
        ORDER BY o.orderDate DESC
        """)
    List<CustomerOrder> findOrdersForRestaurantOwner(
            @Param("ownerId") Long ownerId
    );

    @Query("""
        SELECT DISTINCT o
        FROM CustomerOrder o
        JOIN FETCH o.items i
        JOIN FETCH i.restaurant r
        LEFT JOIN FETCH o.customer
        LEFT JOIN FETCH o.deliveryPartner
        WHERE o.id = :orderId
          AND r.restaurantOwner.id = :ownerId
        """)
    Optional<CustomerOrder> findOrderForRestaurantOwner(
            @Param("orderId") Long orderId,
            @Param("ownerId") Long ownerId
    );

    // ============================================================
    // ADMIN: GET ALL ORDERS
    // ============================================================

    @Query("""
        SELECT DISTINCT o
        FROM CustomerOrder o
        LEFT JOIN FETCH o.customer
        LEFT JOIN FETCH o.items i
        LEFT JOIN FETCH i.restaurant
        ORDER BY o.orderDate DESC
        """)
    List<CustomerOrder> findAllOrdersWithDetails();

    // ============================================================
    // ADMIN: GET ORDER BY ID
    // ============================================================

    @Query("""
        SELECT DISTINCT o
        FROM CustomerOrder o
        LEFT JOIN FETCH o.customer
        LEFT JOIN FETCH o.items i
        LEFT JOIN FETCH i.restaurant
        WHERE o.id = :orderId
        """)
    Optional<CustomerOrder> findOrderWithDetailsById(
            @Param("orderId") Long orderId
    );

    // ============================================================
    // DELIVERY PARTNER: AVAILABLE ORDERS
    // ============================================================

    @Query("""
        SELECT DISTINCT o
        FROM CustomerOrder o
        LEFT JOIN FETCH o.customer
        LEFT JOIN FETCH o.items i
        LEFT JOIN FETCH i.restaurant
        WHERE o.deliveryPartner IS NULL
          AND UPPER(o.status) = 'OUT_FOR_DELIVERY'
          AND (
              UPPER(o.paymentStatus) = 'PAID'
              OR (
                  UPPER(COALESCE(o.paymentMethod, '')) IN
                      ('COD', 'CASH_ON_DELIVERY')
                  AND UPPER(o.paymentStatus) = 'PENDING'
              )
          )
          AND NOT EXISTS (
              SELECT r.id
              FROM DeliveryPartnerOrderRejection r
              WHERE r.customerOrder.id = o.id
                AND r.deliveryPartner.id = :partnerId
          )
        ORDER BY o.orderDate ASC
        """)
    List<CustomerOrder> findAvailableDeliveryOrders(
            @Param("partnerId") Long partnerId
    );

    // ============================================================
    // LOCK AVAILABLE ORDER BEFORE ACCEPTING OR REJECTING
    // Native SQL avoids Hibernate generating FOR UPDATE OF alias
    // ============================================================

    @Query(value = """
        SELECT *
        FROM customer_orders
        WHERE id = :orderId
          AND delivery_partner_id IS NULL
          AND UPPER(status) = 'OUT_FOR_DELIVERY'
          AND (
              UPPER(payment_status) = 'PAID'
              OR (
                  UPPER(COALESCE(payment_method, '')) IN
                      ('COD', 'CASH_ON_DELIVERY')
                  AND UPPER(payment_status) = 'PENDING'
              )
          )
        FOR UPDATE
        """, nativeQuery = true)
    Optional<CustomerOrder> findAvailableDeliveryOrderForUpdate(
            @Param("orderId") Long orderId
    );

    // ============================================================
    // DELIVERY PARTNER: ALL ASSIGNED ORDERS
    // ============================================================

    @Query("""
        SELECT DISTINCT o
        FROM CustomerOrder o
        LEFT JOIN FETCH o.customer
        LEFT JOIN FETCH o.items i
        LEFT JOIN FETCH i.restaurant
        WHERE o.deliveryPartner.id = :partnerId
        ORDER BY o.orderDate DESC
        """)
    List<CustomerOrder> findDeliveryPartnerOrders(
            @Param("partnerId") Long partnerId
    );

    // ============================================================
    // DELIVERY PARTNER: ACTIVE DELIVERIES
    // ============================================================

    @Query("""
        SELECT DISTINCT o
        FROM CustomerOrder o
        LEFT JOIN FETCH o.customer
        LEFT JOIN FETCH o.items i
        LEFT JOIN FETCH i.restaurant
        WHERE o.deliveryPartner.id = :partnerId
          AND UPPER(o.status) NOT IN ('DELIVERED', 'CANCELLED')
        ORDER BY o.orderDate DESC
        """)
    List<CustomerOrder> findActiveDeliveries(
            @Param("partnerId") Long partnerId
    );

    // ============================================================
    // DELIVERY PARTNER: DELIVERY HISTORY
    // ============================================================

    @Query("""
        SELECT DISTINCT o
        FROM CustomerOrder o
        LEFT JOIN FETCH o.customer
        LEFT JOIN FETCH o.items i
        LEFT JOIN FETCH i.restaurant
        WHERE o.deliveryPartner.id = :partnerId
          AND UPPER(o.status) IN ('DELIVERED', 'CANCELLED')
        ORDER BY o.orderDate DESC
        """)
    List<CustomerOrder> findDeliveryHistory(
            @Param("partnerId") Long partnerId
    );

    // ============================================================
    // DELIVERY PARTNER: COMPLETED DELIVERIES
    // ============================================================

    List<CustomerOrder>
    findByDeliveryPartner_IdAndStatusOrderByOrderDateDesc(
            Long partnerId,
            String status
    );

    // ============================================================
    // DELIVERY PARTNER: LOCK ASSIGNED ORDER BEFORE STATUS UPDATE
    // ============================================================

    @Query(value = """
        SELECT *
        FROM customer_orders
        WHERE id = :orderId
          AND delivery_partner_id = :partnerId
        FOR UPDATE
        """, nativeQuery = true)
    Optional<CustomerOrder> findAssignedOrderForUpdate(
            @Param("orderId") Long orderId,
            @Param("partnerId") Long partnerId
    );

    // ============================================================
    // RESTAURANT COMMISSION: COMPLETED ORDER COUNT
    // ============================================================

    @Query("""
        SELECT COUNT(DISTINCT o.id)
        FROM CustomerOrder o
        JOIN o.items i
        WHERE i.restaurant.id = :restaurantId
          AND UPPER(o.status) = 'DELIVERED'
        """)
    long countCompletedOrdersForRestaurant(
            @Param("restaurantId") Long restaurantId
    );
}
