package com.raj.inkwell.services;

import com.raj.inkwell.*;
import com.raj.inkwell.exceptions.EmailAlreadyUsedException;
import com.raj.inkwell.exceptions.InvalidCredentialsException;
import com.raj.inkwell.repositories.UserRepository;
import com.raj.inkwell.request.LoginRequest;
import com.raj.inkwell.request.RegisterRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class UserService {

    private final UserRepository repository;
    private final PasswordEncoder encoder;
    private final String dummyHash;
    public UserService(UserRepository repository, PasswordEncoder encoder) {
        this.repository = repository;
        this.encoder = encoder;
        this.dummyHash =encoder.encode("not-a-real=password");
    }

    public User register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();

        if (repository.existsByEmail(email)) {
            throw new EmailAlreadyUsedException();
        }

        User user = new User(email, request.displayName().trim(),
                encoder.encode(request.password()));
        return repository.save(user);
    }
    public User login(LoginRequest request) {
        String email = request.email().trim().toLowerCase();
        User user = repository.findByEmail(email).orElse(null);

        String hash = (user == null) ? dummyHash : user.getPasswordHash();
        boolean passwordOk = encoder.matches(request.password(), hash);

        if (user == null || !passwordOk) {
            throw new InvalidCredentialsException();
        }
        return user;
    }
}