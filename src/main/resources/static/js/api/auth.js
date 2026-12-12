import { request } from "./client.js";

/**
 * @typedef {Object} UserResponse
 * @property {number} id
 * @property {string} email
 * @property {string} displayName
 * @property {string} role
 */

/**
 * @typedef {Object} LoginResponse
 * @property {string} token
 * @property {UserResponse} user
 */

/**
 * @typedef {Object} AuthUser
 * @property {number} id
 * @property {string} role
 */

export function login(credentials) {
    return request("/api/auth/login", {
        method: "POST",
        body: credentials,
        skipAuthRedirect: true
    });
}

export function register(payload) {
    return request("/api/auth/register", {
        method: "POST",
        body: payload,
        skipAuthRedirect: true
    });
}

export function getMe(options = {}) {
    return request("/api/auth/me", options);
}
