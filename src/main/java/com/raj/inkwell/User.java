package com.raj.inkwell;

import com.raj.inkwell.auth.Role;
import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name="users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String email;

    @Column(name="display_name")
    private String displayName;

    @Column(name="password_hash")
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    private Role role=Role.AUTHOR;

    @Column(name="created_at",insertable = false,updatable = false)
    private Instant createdAt;

    protected User(){}

    public User(String email,String displayName,String passwordHash){
        this.email=email;
        this.displayName=displayName;
        this.passwordHash=passwordHash;
    }

    public Long getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public Role getRole() {
        return role;
    }
}
