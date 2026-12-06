
package com.example.FoodXpress_backend.controller;

import com.example.FoodXpress_backend.dto.AddCartItemRequest;
import com.example.FoodXpress_backend.dto.CartResponse;
import com.example.FoodXpress_backend.dto.CouponRequest;
import com.example.FoodXpress_backend.dto.CouponResponse;
import com.example.FoodXpress_backend.dto.CustomerCouponResponse;
import com.example.FoodXpress_backend.dto.UpdateCartItemRequest;
import com.example.FoodXpress_backend.service.CartService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/cart")
@CrossOrigin(origins = {
        "http://localhost:5173",
        "https://food-xpress-rust.vercel.app",
        "https://food-xpress-2e93gm43y-akhilareddy241.vercel.app"
})
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @GetMapping
    public CartResponse getCart(Authentication authentication) {
        return cartService.getCart(getCustomerId(authentication));
    }

    @GetMapping("/coupons")
    public List<CustomerCouponResponse> getAvailableCoupons(
            Authentication authentication) {

        return cartService.getAvailableCoupons(
                getCustomerId(authentication));
    }

    @PostMapping("/items")
    public ResponseEntity<CartResponse> addItem(
            Authentication authentication,
            @Valid @RequestBody AddCartItemRequest request) {

        CartResponse response = cartService.addItem(
                getCustomerId(authentication), request);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/replace")
    public ResponseEntity<CartResponse> replaceCart(
            Authentication authentication,
            @Valid @RequestBody AddCartItemRequest request) {

        CartResponse response = cartService.replaceCartWithItem(
                getCustomerId(authentication), request);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/items/{cartItemId}")
    public CartResponse updateItem(
            Authentication authentication,
            @PathVariable Long cartItemId,
            @Valid @RequestBody UpdateCartItemRequest request) {

        return cartService.updateItem(
                getCustomerId(authentication), cartItemId, request);
    }

    @DeleteMapping("/items/{cartItemId}")
    public CartResponse removeItem(
            Authentication authentication,
            @PathVariable Long cartItemId) {

        return cartService.removeItem(
                getCustomerId(authentication), cartItemId);
    }

    @DeleteMapping
    public CartResponse clearCart(Authentication authentication) {
        return cartService.clearCart(getCustomerId(authentication));
    }

    @PostMapping("/coupon")
    public CouponResponse applyCoupon(
            Authentication authentication,
            @Valid @RequestBody CouponRequest request) {

        return cartService.applyCoupon(
                getCustomerId(authentication), request);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleResponseStatusException(
            ResponseStatusException exception,
            HttpServletRequest request) {

        HttpStatus status = HttpStatus.valueOf(
                exception.getStatusCode().value());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", status.value());
        body.put("error", status.getReasonPhrase());
        body.put("message", exception.getReason() != null
                ? exception.getReason()
                : status.getReasonPhrase());
        body.put("path", request.getRequestURI());

        return ResponseEntity.status(status).body(body);
    }

    private Long getCustomerId(Authentication authentication) {

        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof Number)) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please log in before accessing your cart.");
        }

        return ((Number) authentication.getPrincipal()).longValue();
    }
}
