
package com.example.FoodXpress_backend.security;

import com.example.FoodXpress_backend.entity.Admin;
import com.example.FoodXpress_backend.entity.Customer;
import com.example.FoodXpress_backend.entity.DeliveryPartner;
import com.example.FoodXpress_backend.repository.AdminRepository;
import com.example.FoodXpress_backend.repository.CustomerRepository;
import com.example.FoodXpress_backend.repository.DeliveryPartnerRepository;
import com.example.FoodXpress_backend.service.JwtService;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log =
            LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtService jwtService;
    private final AdminRepository adminRepository;
    private final CustomerRepository customerRepository;
    private final DeliveryPartnerRepository deliveryPartnerRepository;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            AdminRepository adminRepository,
            CustomerRepository customerRepository,
            DeliveryPartnerRepository deliveryPartnerRepository) {

        this.jwtService = jwtService;
        this.adminRepository = adminRepository;
        this.customerRepository = customerRepository;
        this.deliveryPartnerRepository = deliveryPartnerRepository;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {

        String path = request.getServletPath();
        String method = request.getMethod();

        if ("OPTIONS".equalsIgnoreCase(method)) {
            return true;
        }

        if ("POST".equalsIgnoreCase(method)) {

            return path.equals("/api/customers/register")
                    || path.equals("/api/customers/login")
                    || path.equals("/api/customers/forgot-password")
                    || path.equals("/api/customers/verify-reset-otp")
                    || path.equals("/api/customers/reset-password")

                    || path.equals("/api/restaurant-owners/register")
                    || path.equals("/api/restaurant-owners/login")
                    || path.equals("/api/restaurant-owners/forgot-password")
                    || path.equals("/api/restaurant-owners/verify-reset-otp")
                    || path.equals("/api/restaurant-owners/reset-password")

                    || path.equals("/api/admin/login")
                    || path.equals("/api/admin/login/send-otp")
                    || path.equals("/api/admin/login/verify-otp")
                    || path.equals("/api/admin/forgot-password")
                    || path.equals("/api/admin/verify-reset-otp")
                    || path.equals("/api/admin/reset-password")

                    || path.equals("/api/delivery-partners/register")
                    || path.equals("/api/delivery-partners/login");
        }

        if ("GET".equalsIgnoreCase(method)) {

            return path.equals("/api/restaurants")
                    || path.equals("/api/restaurants/cuisines")
                    || path.equals("/api/cuisines")
                    || path.startsWith("/api/cuisines/");
        }

        return false;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain)
            throws ServletException, IOException {

        String header = request.getHeader("Authorization");

        if (header == null || !header.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = header.substring(7);

        Claims claims;
        Long userId;
        String role;

        try {

            claims = jwtService.extractClaims(token);

            String subject = claims.getSubject();
            role = claims.get("role", String.class);

            if (subject == null
                    || subject.isBlank()
                    || role == null
                    || role.isBlank()) {

                writeError(response, 401, "JWT is missing required claims");
                return;
            }

            userId = Long.valueOf(subject);

        } catch (JwtException | IllegalArgumentException exception) {

            SecurityContextHolder.clearContext();

            log.warn(
                    "JWT validation failed for path {}. Reason type: {}",
                    request.getServletPath(),
                    exception.getClass().getSimpleName()
            );

            if (!response.isCommitted()) {
                writeError(response, 401, "Invalid or expired JWT");
            }

            return;
        }

        String path = request.getServletPath();
        String method = request.getMethod();

        boolean adminEndpoint =
                path.equals("/api/admin")
                        || path.startsWith("/api/admin/")
                        || path.equals("/api/reviews/admin")
                        || path.startsWith("/api/reviews/admin/");

        boolean restaurantReviewReadEndpoint =
                "GET".equalsIgnoreCase(method)
                        && path.matches(
                                "^/api/reviews/restaurant/\\d+(?:/(?:average|count))?/?$"
                        );

        boolean ownerFoodEndpoint =
                path.equals("/api/restaurant-owner/food-items")
                        || path.startsWith("/api/restaurant-owner/food-items/");

        boolean deliveryPartnerEndpoint =
                path.equals("/api/delivery-partners")
                        || path.startsWith("/api/delivery-partners/");

        boolean deliveryChatEndpoint =
                path.equals("/api/chat/delivery/conversations")
                        || path.startsWith("/api/chat/delivery/");

        boolean chatMessagesEndpoint =
                path.startsWith("/api/chat/conversations/");

        boolean chatImageUploadEndpoint =
                path.equals("/api/chat/upload-image");

        boolean sharedChatEndpoint =
                deliveryChatEndpoint
                        || chatMessagesEndpoint
                        || chatImageUploadEndpoint;

        if (adminEndpoint && !"ADMIN".equals(role)) {

            SecurityContextHolder.clearContext();
            writeError(response, 403, "Admin access required");
            return;
        }

        if (ownerFoodEndpoint && !"RESTAURANT_OWNER".equals(role)) {

            SecurityContextHolder.clearContext();
            writeError(response, 403, "Restaurant owner access required");
            return;
        }

        if (restaurantReviewReadEndpoint
                && !"RESTAURANT_OWNER".equals(role)
                && !"CUSTOMER".equals(role)
                && !"ADMIN".equals(role)) {

            SecurityContextHolder.clearContext();
            writeError(response, 403, "Access to restaurant reviews is not allowed");
            return;
        }

        if (deliveryPartnerEndpoint
                && !"DELIVERY_PARTNER".equals(role)) {

            SecurityContextHolder.clearContext();
            writeError(response, 403, "Delivery partner access required");
            return;
        }

        if ("DELIVERY_PARTNER".equals(role)
                && !deliveryPartnerEndpoint
                && !sharedChatEndpoint) {

            SecurityContextHolder.clearContext();
            writeError(
                    response,
                    403,
                    "Delivery partner access is restricted to Delivery Partner endpoints and chat"
            );
            return;
        }

        if ("ADMIN".equals(role)
                && !adminEndpoint
                && !restaurantReviewReadEndpoint) {

            SecurityContextHolder.clearContext();
            writeError(
                    response,
                    403,
                    "Admin access is restricted to Admin endpoints"
            );
            return;
        }

        if (!"ADMIN".equals(role)
                && !"RESTAURANT_OWNER".equals(role)
                && !"CUSTOMER".equals(role)
                && !"DELIVERY_PARTNER".equals(role)) {

            SecurityContextHolder.clearContext();
            writeError(response, 403, "Unsupported user role");
            return;
        }

        // Verify admin account exists and is active.
        if ("ADMIN".equals(role)) {

            Admin admin = adminRepository.findById(userId).orElse(null);

            if (admin == null) {

                SecurityContextHolder.clearContext();
                writeError(response, 401, "Admin account not found");
                return;
            }

            if (!admin.isActive()) {

                SecurityContextHolder.clearContext();
                writeError(response, 403, "Your admin account is inactive");
                return;
            }
        }

        // Verify customer account.
        if ("CUSTOMER".equals(role)) {

            Customer customer = customerRepository
                    .findById(userId)
                    .orElse(null);

            if (customer == null) {

                SecurityContextHolder.clearContext();
                writeError(response, 401, "Customer account not found");
                return;
            }

            if (!customer.isActive()) {

                SecurityContextHolder.clearContext();
                writeError(
                        response,
                        403,
                        "Your account has been blocked by Food Xpress Admin. Please contact support."
                );
                return;
            }
        }

        // Verify delivery partner account.
        if ("DELIVERY_PARTNER".equals(role)) {

            DeliveryPartner deliveryPartner =
                    deliveryPartnerRepository.findById(userId).orElse(null);

            if (deliveryPartner == null) {

                SecurityContextHolder.clearContext();
                writeError(response, 401, "Delivery partner account not found");
                return;
            }

            if (!deliveryPartner.isActive()) {

                SecurityContextHolder.clearContext();
                writeError(
                        response,
                        403,
                        "Your delivery partner account is inactive. Please contact Food Xpress Admin."
                );
                return;
            }
        }

        String authority = "ROLE_" + role;

        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(
                        userId,
                        null,
                        List.of(new SimpleGrantedAuthority(authority))
                );

        authentication.setDetails(
                new WebAuthenticationDetailsSource().buildDetails(request)
        );

        SecurityContextHolder.getContext().setAuthentication(authentication);

        filterChain.doFilter(request, response);
    }

    private void writeError(
            HttpServletResponse response,
            int status,
            String message)
            throws IOException {

        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");

        response.getWriter().write(
                "{\"status\":" + status
                        + ",\"message\":\""
                        + message
                        + "\"}"
        );
    }
}
