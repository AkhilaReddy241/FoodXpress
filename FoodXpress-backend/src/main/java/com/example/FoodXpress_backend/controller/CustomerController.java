
package com.example.FoodXpress_backend.controller;

import com.example.FoodXpress_backend.dto.CustomerLoginRequest;
import com.example.FoodXpress_backend.dto.CustomerLoginResponse;
import com.example.FoodXpress_backend.dto.CustomerRegisterRequest;
import com.example.FoodXpress_backend.dto.CustomerRegisterResponse;
import com.example.FoodXpress_backend.dto.CustomerProfileResponse;
import com.example.FoodXpress_backend.dto.CustomerProfileUpdateRequest;
import com.example.FoodXpress_backend.dto.ForgotPasswordRequest;
import com.example.FoodXpress_backend.dto.VerifyResetOtpRequest;
import com.example.FoodXpress_backend.dto.ResetPasswordRequest;

import com.example.FoodXpress_backend.service.CustomerService;
import com.example.FoodXpress_backend.service.PasswordResetService;
import com.example.FoodXpress_backend.service.GoogleAuthService;
import com.example.FoodXpress_backend.service.CustomerRegistrationVerificationService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/customers")
@CrossOrigin(origins = {
        "http://localhost:5173",
        "https://food-xpress-rust.vercel.app",
        "https://food-xpress-2e93gm43y-akhilareddy241.vercel.app"
})
public class CustomerController {

    private final CustomerService customerService;
    private final PasswordResetService passwordResetService;
    private final GoogleAuthService googleAuthService;
    private final CustomerRegistrationVerificationService registrationVerificationService;

    public CustomerController(
            CustomerService customerService,
            PasswordResetService passwordResetService,
            GoogleAuthService googleAuthService,
            CustomerRegistrationVerificationService registrationVerificationService) {

        this.customerService = customerService;
        this.passwordResetService = passwordResetService;
        this.googleAuthService = googleAuthService;
        this.registrationVerificationService = registrationVerificationService;
    }

    // SEND REGISTRATION EMAIL OTP
    @PostMapping("/register/send-email-otp")
    public ResponseEntity<String> sendRegistrationEmailOtp(
            @Valid @RequestBody CustomerRegisterRequest request) {

        return ResponseEntity.ok(
                registrationVerificationService.sendEmailOtp(request)
        );
    }

    // VERIFY REGISTRATION EMAIL OTP
    @PostMapping("/register/verify-email-otp")
    public ResponseEntity<String> verifyRegistrationEmailOtp(
            @RequestBody VerifyRegistrationEmailOtpRequest request) {

        return ResponseEntity.ok(
                registrationVerificationService.verifyEmailOtp(
                        request.email(),
                        request.otp()
                )
        );
    }

    public record VerifyRegistrationEmailOtpRequest(
            String email,
            String otp
    ) {
    }

    // CUSTOMER REGISTRATION
    @PostMapping("/register")
    public ResponseEntity<CustomerRegisterResponse> register(
            @Valid @RequestBody CustomerRegisterRequest request) {

        CustomerRegisterResponse response =
                customerService.register(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    // CUSTOMER LOGIN
    @PostMapping("/login")
    public CustomerLoginResponse login(
            @Valid @RequestBody CustomerLoginRequest request) {

        return customerService.login(request);
    }

    // GOOGLE LOGIN
    @PostMapping("/google-login")
    public CustomerLoginResponse googleLogin(
            @RequestBody GoogleLoginRequest request) {

        if (request == null
                || request.googleIdToken() == null
                || request.googleIdToken().isBlank()) {

            throw new IllegalArgumentException(
                    "Google ID token is required."
            );
        }

        return googleAuthService.loginCustomerWithGoogle(
                request.googleIdToken()
        );
    }

    // GET CUSTOMER PROFILE
    @GetMapping("/profile")
    public CustomerProfileResponse getProfile(
            Authentication authentication) {

        Long customerId = getCustomerId(authentication);

        return customerService.getProfile(customerId);
    }

    // UPDATE CUSTOMER PROFILE
    @PutMapping("/profile")
    public CustomerProfileResponse updateProfile(
            @Valid @RequestBody CustomerProfileUpdateRequest request,
            Authentication authentication) {

        Long customerId = getCustomerId(authentication);

        return customerService.updateProfile(customerId, request);
    }

    // CUSTOMER LOGOUT
    @PostMapping("/logout")
    public ResponseEntity<Void> logout() {
        return ResponseEntity.noContent().build();
    }

    // DELETE CUSTOMER ACCOUNT
    @DeleteMapping("/account")
    public ResponseEntity<String> deleteAccount(
            Authentication authentication) {

        Long customerId = getCustomerId(authentication);

        customerService.deleteAccount(customerId);

        return ResponseEntity.ok(
                "Your Food Xpress account has been deleted successfully."
        );
    }

    // FORGOT PASSWORD
    @PostMapping("/forgot-password")
    public ResponseEntity<String> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request) {

        return ResponseEntity.ok(
                passwordResetService.sendOtp(request.email())
        );
    }

    // VERIFY FORGOT PASSWORD OTP
    @PostMapping("/verify-reset-otp")
    public ResponseEntity<String> verifyResetOtp(
            @Valid @RequestBody VerifyResetOtpRequest request) {

        return ResponseEntity.ok(
                passwordResetService.verifyOtp(
                        request.email(),
                        request.otp()
                )
        );
    }

    // RESET PASSWORD
    @PostMapping("/reset-password")
    public ResponseEntity<String> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request) {

        return ResponseEntity.ok(
                passwordResetService.resetPassword(
                        request.email(),
                        request.otp(),
                        request.newPassword()
                )
        );
    }

    private Long getCustomerId(Authentication authentication) {

        if (authentication != null
                && authentication.isAuthenticated()
                && authentication.getPrincipal() instanceof Number number) {

            return number.longValue();
        }

        throw new org.springframework.web.server.ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Please log in first."
        );
    }

    public record GoogleLoginRequest(String googleIdToken) {
    }
}
