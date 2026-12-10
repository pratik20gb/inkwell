package com.raj.inkwell.controller;


import com.raj.inkwell.*;
import com.raj.inkwell.auth.AuthUser;
import com.raj.inkwell.request.LoginRequest;
import com.raj.inkwell.request.RegisterRequest;
import com.raj.inkwell.response.LoginResponse;
import com.raj.inkwell.response.UserResponse;
import com.raj.inkwell.services.JwtService;
import com.raj.inkwell.services.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserService service;

    private final JwtService jwtService;

    public AuthController(UserService service, JwtService jwtService) {
        this.service = service;
        this.jwtService = jwtService;
    }
    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        User user = service.login(request);
        return new LoginResponse(jwtService.createToken(user), UserResponse.from(user));
    }
    @PostMapping("/register")
    public ResponseEntity<UserResponse> register(@Valid @RequestBody RegisterRequest request) {
        User user = service.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(UserResponse.from(user));
    }
    @GetMapping("/me")
    public AuthUser me(@AuthenticationPrincipal AuthUser user) {
        return user;
    }
}
