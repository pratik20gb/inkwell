package com.raj.inkwell.response;

import com.raj.inkwell.auth.Role;
import com.raj.inkwell.User;

public record UserResponse(Long id, String email, String displayName, Role role) {

    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getEmail(),
                user.getDisplayName(), user.getRole());
    }
}