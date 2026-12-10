package com.raj.inkwell;

public record LoginResponse(String token, UserResponse user) {
}