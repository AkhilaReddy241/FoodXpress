
package com.example.FoodXpress_backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "customer_registration_verifications")
public class CustomerRegistrationVerification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false, length = 10)
    private String phone;

    @Column(nullable = false)
    private String passwordHash;

    private String emailOtpHash;

    private LocalDateTime emailOtpExpiry;

    private LocalDateTime emailOtpSentAt;

    private Integer emailOtpAttempts = 0;

    private boolean emailVerified = false;

    private String phoneOtpHash;

    private LocalDateTime phoneOtpExpiry;

    private LocalDateTime phoneOtpSentAt;

    private Integer phoneOtpAttempts = 0;

    private boolean phoneVerified = false;

    private LocalDateTime createdAt;

    @PrePersist
    public void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public String getEmailOtpHash() {
        return emailOtpHash;
    }

    public void setEmailOtpHash(String emailOtpHash) {
        this.emailOtpHash = emailOtpHash;
    }

    public LocalDateTime getEmailOtpExpiry() {
        return emailOtpExpiry;
    }

    public void setEmailOtpExpiry(LocalDateTime emailOtpExpiry) {
        this.emailOtpExpiry = emailOtpExpiry;
    }

    public LocalDateTime getEmailOtpSentAt() {
        return emailOtpSentAt;
    }

    public void setEmailOtpSentAt(LocalDateTime emailOtpSentAt) {
        this.emailOtpSentAt = emailOtpSentAt;
    }

    public Integer getEmailOtpAttempts() {
        return emailOtpAttempts;
    }

    public void setEmailOtpAttempts(Integer emailOtpAttempts) {
        this.emailOtpAttempts = emailOtpAttempts;
    }

    public boolean isEmailVerified() {
        return emailVerified;
    }

    public void setEmailVerified(boolean emailVerified) {
        this.emailVerified = emailVerified;
    }

    public String getPhoneOtpHash() {
        return phoneOtpHash;
    }

    public void setPhoneOtpHash(String phoneOtpHash) {
        this.phoneOtpHash = phoneOtpHash;
    }

    public LocalDateTime getPhoneOtpExpiry() {
        return phoneOtpExpiry;
    }

    public void setPhoneOtpExpiry(LocalDateTime phoneOtpExpiry) {
        this.phoneOtpExpiry = phoneOtpExpiry;
    }

    public LocalDateTime getPhoneOtpSentAt() {
        return phoneOtpSentAt;
    }

    public void setPhoneOtpSentAt(LocalDateTime phoneOtpSentAt) {
        this.phoneOtpSentAt = phoneOtpSentAt;
    }

    public Integer getPhoneOtpAttempts() {
        return phoneOtpAttempts;
    }

    public void setPhoneOtpAttempts(Integer phoneOtpAttempts) {
        this.phoneOtpAttempts = phoneOtpAttempts;
    }

    public boolean isPhoneVerified() {
        return phoneVerified;
    }

    public void setPhoneVerified(boolean phoneVerified) {
        this.phoneVerified = phoneVerified;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
