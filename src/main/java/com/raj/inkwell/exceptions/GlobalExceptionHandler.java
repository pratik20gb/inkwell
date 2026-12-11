package com.raj.inkwell.exceptions;

import com.raj.inkwell.response.ErrorResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException ex) {
        Map<String,String> fieldErrors = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {fieldErrors.put(error.getField(), error.getDefaultMessage());}
        ErrorResponse body =new ErrorResponse(400,"Validation failed",fieldErrors);
        return ResponseEntity.badRequest().body(body);
    }
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> handleBadType(MethodArgumentTypeMismatchException ex) {
        ErrorResponse body = new ErrorResponse(400, "Invalid value for '" + ex.getName() + "'", Map.of());
        return ResponseEntity.badRequest().body(body);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleUnreadable(HttpMessageNotReadableException ex) {
        ErrorResponse body = new ErrorResponse(400, "Request body is missing or not valid JSON", Map.of());
        return ResponseEntity.badRequest().body(body);
    }
    @ExceptionHandler(EmailAlreadyUsedException.class)
    public ResponseEntity<ErrorResponse> handleEmailTaken(EmailAlreadyUsedException ex) {
        ErrorResponse body = new ErrorResponse(409, "Email is already registered", Map.of());
        return ResponseEntity.status(HttpStatus.CONFLICT).body(body);
    }
    @ExceptionHandler(InvalidCredentialsException.class)
    public ResponseEntity<ErrorResponse> handleBadLogin(InvalidCredentialsException ex) {
        ErrorResponse body = new ErrorResponse(401, "Invalid email or password", Map.of());
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(body);
    }
    @ExceptionHandler(NotPostOwnerException.class)
    public ResponseEntity<ErrorResponse> handleNotOwner(NotPostOwnerException ex) {
        ErrorResponse body = new ErrorResponse(403, "You can only change your own posts", Map.of());
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(body);
    }
}

