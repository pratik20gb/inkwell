package com.raj.inkwell.response;

public record LoginResponse(String token, UserResponse user) {
}