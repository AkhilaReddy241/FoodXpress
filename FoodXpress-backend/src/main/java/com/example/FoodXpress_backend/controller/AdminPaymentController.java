
package com.example.FoodXpress_backend.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.FoodXpress_backend.dto.AdminPaymentResponse;
import com.example.FoodXpress_backend.entity.Customer;
import com.example.FoodXpress_backend.entity.CustomerOrder;
import com.example.FoodXpress_backend.repository.CustomerOrderRepository;

@RestController
@RequestMapping("/api/admin")
public class AdminPaymentController {

    private final CustomerOrderRepository customerOrderRepository;

    public AdminPaymentController(
            CustomerOrderRepository customerOrderRepository) {

        this.customerOrderRepository = customerOrderRepository;
    }

    // =========================
    // ADMIN PAYMENT ANALYTICS
    // =========================

    @GetMapping("/payments")
    @Transactional(readOnly = true)
    public ResponseEntity<List<AdminPaymentResponse>> getAllPayments() {

        List<AdminPaymentResponse> payments =
                customerOrderRepository
                        .findAllOrdersWithDetails()
                        .stream()
                        .map(this::toPaymentResponse)
                        .toList();

        return ResponseEntity.ok(payments);
    }

    // =========================
    // CONVERT ORDER TO PAYMENT
    // =========================

    private AdminPaymentResponse toPaymentResponse(
            CustomerOrder order) {

        Customer customer = order.getCustomer();

        String paymentId = order.getRazorpayPaymentId();

        if (paymentId != null && paymentId.isBlank()) {
            paymentId = null;
        }

        return new AdminPaymentResponse(

                paymentId,

                order.getId(),

                customer == null
                        ? "Customer"
                        : customer.getName(),

                order.getOrderDate(),

                order.getPaymentMethod(),

                order.getPaymentStatus(),

                order.getTotalAmount(),

                order.getRazorpayOrderId(),

                order.getRazorpayPaymentId(),

                order.getRefundId(),

                order.getRefundStatus(),

                order.getRefundDate()
        );
    }
}
