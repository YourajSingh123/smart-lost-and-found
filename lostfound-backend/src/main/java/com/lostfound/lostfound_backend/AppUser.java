package com.lostfound.lostfound_backend;

import java.time.LocalDateTime;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "users")
@Data

public class AppUser {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(insertable = false, updatable = false)
    private LocalDateTime createdAt;
    private Long id;
    private String name;
    private String email;
    private String passwordHash;
    private String role = "USER";
}