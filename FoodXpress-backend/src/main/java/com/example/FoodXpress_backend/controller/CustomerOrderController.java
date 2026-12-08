
package com.example.FoodXpress_backend.controller;

import com.example.FoodXpress_backend.dto.CustomerOrderResponse;
import com.example.FoodXpress_backend.dto.PlaceOrderRequest;
import com.example.FoodXpress_backend.dto.RazorpayOrderResponse;
import com.example.FoodXpress_backend.dto.VerifyRazorpayPaymentRequest;
import com.example.FoodXpress_backend.service.CustomerOrderService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/orders")
@CrossOrigin(origins = {
    "http://localhost:5173",
    "https://food-xpress-rust.vercel.app",
    "https://food-xpress-2e93gm43y-akhilareddy241.vercel.app"
})
public class CustomerOrderController {

    private final CustomerOrderService orderService;

    public CustomerOrderController(CustomerOrderService orderService) {
        this.orderService = orderService;
    }

    // ========================================================
    // PLACE CUSTOMER ORDER
    // ========================================================

    @PostMapping
public ResponseEntity<CustomerOrderResponse> placeOrder(
        @Valid @RequestBody(required = false) PlaceOrderRequest request,
        Authentication authentication) {

    try {
        Long customerId = getCustomerId(authentication);

        System.out.println("========== PLACE ORDER DEBUG ==========");
        System.out.println("Customer ID: " + customerId);
        System.out.println("Request: " + request);

        CustomerOrderResponse response =
                orderService.placeOrder(customerId, request);

        System.out.println("Order created successfully: " + response.orderId());
        System.out.println("=======================================");

        return ResponseEntity.status(HttpStatus.CREATED).body(response);

    } catch (Exception exception) {

        System.err.println("========== PLACE ORDER FAILED ==========");
        exception.printStackTrace();
        System.err.println("========================================");

        throw exception;
    }
}

    // ========================================================
    // GET ALL CUSTOMER ORDERS
    // ========================================================

    @GetMapping
    public List<CustomerOrderResponse> getMyOrders(
            Authentication authentication) {

        return orderService.getCustomerOrders(
                getCustomerId(authentication)
        );
    }

    // ========================================================
    // GET ONE CUSTOMER ORDER
    // ========================================================

    @GetMapping("/{orderId}")
    public CustomerOrderResponse getMyOrder(
            @PathVariable Long orderId,
            Authentication authentication) {

        return orderService.getOrder(
                getCustomerId(authentication),
                orderId
        );
    }

    // ========================================================
    // GET CUSTOMER LIVE ORDER TRACKING
    // ========================================================

    @GetMapping("/{orderId}/tracking")
    public ResponseEntity<Map<String, Object>> getOrderTracking(
            @PathVariable Long orderId,
            Authentication authentication) {

        Map<String, Object> tracking =
                orderService.getTracking(
                        getCustomerId(authentication),
                        orderId
                );

        return ResponseEntity.ok(tracking);
    }

    // ========================================================
    // CREATE RAZORPAY CHECKOUT ORDER
    // ========================================================

    @PostMapping("/{orderId}/razorpay-order")
    public RazorpayOrderResponse createRazorpayOrder(
            @PathVariable Long orderId,
            Authentication authentication) {

        return orderService.createRazorpayOrder(
                getCustomerId(authentication),
                orderId
        );
    }

    // ========================================================
    // VERIFY RAZORPAY PAYMENT
    // ========================================================

    @PostMapping("/{orderId}/verify-payment")
    public CustomerOrderResponse verifyRazorpayPayment(
            @PathVariable Long orderId,
            @Valid @RequestBody VerifyRazorpayPaymentRequest request,
            Authentication authentication) {

        return orderService.verifyRazorpayPayment(
                getCustomerId(authentication),
                orderId,
                request
        );
    }

    // ========================================================
    // CANCEL CUSTOMER ORDER
    // ========================================================

    @PostMapping("/{orderId}/cancel")
    public CustomerOrderResponse cancelOrder(
            @PathVariable Long orderId,
            @RequestParam(required = false) String reason,
            Authentication authentication) {

        return orderService.cancelOrder(
                getCustomerId(authentication),
                orderId,
                reason
        );
    }

    // ========================================================
    // OLD PAY ENDPOINT
    // ========================================================

    @PostMapping("/{orderId}/pay")
    public CustomerOrderResponse payOrder(
            @PathVariable Long orderId,
            Authentication authentication) {

        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Use the Razorpay checkout and payment verification endpoints."
        );
    }

    // ========================================================
    // GET AUTHENTICATED CUSTOMER ID
    // ========================================================

    private Long getCustomerId(
            Authentication authentication) {

        if (authentication != null
                && authentication.isAuthenticated()
                && authentication.getPrincipal() instanceof Number number) {

            return number.longValue();
        }

        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Please log in before accessing your orders."
        );
    }
}
