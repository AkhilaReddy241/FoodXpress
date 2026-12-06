
package com.example.FoodXpress_backend.repository;

import com.example.FoodXpress_backend.entity.CustomerRegistrationVerification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CustomerRegistrationVerificationRepository
        extends JpaRepository<CustomerRegistrationVerification, Long> {

    Optional<CustomerRegistrationVerification> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    void deleteByEmailIgnoreCase(String email);
}
