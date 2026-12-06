
package com.example.FoodXpress_backend.service;

import com.example.FoodXpress_backend.dto.CustomerLoginRequest;
import com.example.FoodXpress_backend.dto.CustomerLoginResponse;
import com.example.FoodXpress_backend.dto.CustomerRegisterRequest;
import com.example.FoodXpress_backend.dto.CustomerRegisterResponse;
import com.example.FoodXpress_backend.dto.CustomerProfileResponse;
import com.example.FoodXpress_backend.dto.CustomerProfileUpdateRequest;

import com.example.FoodXpress_backend.entity.Customer;
import com.example.FoodXpress_backend.entity.CustomerRegistrationVerification;

import com.example.FoodXpress_backend.repository.CustomerRepository;
import com.example.FoodXpress_backend.repository.CustomerRegistrationVerificationRepository;

import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CustomerService {

    private final CustomerRepository customerRepository;
    private final CustomerRegistrationVerificationRepository verificationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public CustomerService(
            CustomerRepository customerRepository,
            CustomerRegistrationVerificationRepository verificationRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {

        this.customerRepository = customerRepository;
        this.verificationRepository = verificationRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    // CUSTOMER REGISTRATION - EMAIL OTP MUST BE VERIFIED
    @Transactional
    public CustomerRegisterResponse register(CustomerRegisterRequest request) {

        if (!request.password().equals(request.confirmPassword())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Passwords do not match.");
        }

        String email = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        String phone = request.phone().trim();
        String name = request.name().trim();

        if (customerRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email is already registered.");
        }

        CustomerRegistrationVerification verification =
                verificationRepository.findByEmailIgnoreCase(email)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.BAD_REQUEST,
                                "Please verify your email OTP before registering."));

        if (!verification.isEmailVerified()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Please verify your email OTP before creating your account.");
        }

        if (!verification.getPhone().equals(phone)
                || !verification.getName().equals(name)
                || !passwordEncoder.matches(
                        request.password(),
                        verification.getPasswordHash())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Registration details do not match the verified details. Please request a new OTP.");
        }

        Customer customer = new Customer(
                name,
                email,
                phone,
                verification.getPasswordHash());

        customer.setActive(true);
        customer.setDeleted(false);

        Customer saved = customerRepository.save(customer);

        // Remove temporary registration details after successful registration.
        verificationRepository.delete(verification);

        String token = jwtService.generateToken(
                saved.getId(),
                saved.getEmail());

        return new CustomerRegisterResponse(
                saved.getId(),
                saved.getName(),
                saved.getEmail(),
                saved.getPhone(),
                "Customer registered successfully",
                token);
    }

    // CUSTOMER LOGIN
    @Transactional(readOnly = true)
    public CustomerLoginResponse login(CustomerLoginRequest request) {

        String email = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        Customer customer = customerRepository
                .findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Invalid email or password"));

        if (!passwordEncoder.matches(
                request.password(),
                customer.getPasswordHash())) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid email or password");
        }

        if (customer.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This customer account has been deleted and cannot be used.");
        }

        if (!customer.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Your account has been blocked by Food Xpress Admin. Please contact support.");
        }

        String token = jwtService.generateToken(
                customer.getId(),
                customer.getEmail());

        return new CustomerLoginResponse(
                customer.getId(),
                customer.getName(),
                customer.getEmail(),
                customer.getPhone(),
                "Login successful",
                token);
    }

    // GET CUSTOMER PROFILE
    @Transactional(readOnly = true)
    public CustomerProfileResponse getProfile(Long customerId) {

        Customer customer = getActiveCustomer(customerId);

        return new CustomerProfileResponse(
                customer.getId(),
                customer.getName(),
                customer.getEmail(),
                customer.getPhone());
    }

    // UPDATE CUSTOMER PROFILE
    @Transactional
    public CustomerProfileResponse updateProfile(
            Long customerId,
            CustomerProfileUpdateRequest request) {

        Customer customer = getActiveCustomer(customerId);

        customer.setName(request.name().trim());
        customer.setPhone(request.phone().trim());

        Customer saved = customerRepository.save(customer);

        return new CustomerProfileResponse(
                saved.getId(),
                saved.getName(),
                saved.getEmail(),
                saved.getPhone());
    }

    // SOFT DELETE CUSTOMER ACCOUNT
    @Transactional
    public void deleteAccount(Long customerId) {

        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Customer account not found."));

        if (customer.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.GONE,
                    "This customer account has already been deleted.");
        }

        customer.setDeleted(true);
        customer.setActive(false);

        customerRepository.save(customer);
    }

    // GET ACTIVE CUSTOMER
    private Customer getActiveCustomer(Long customerId) {

        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Customer profile not found."));

        if (customer.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This customer account has been deleted.");
        }

        if (!customer.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Your account has been blocked by Food Xpress Admin. Please contact support.");
        }

        return customer;
    }
}
