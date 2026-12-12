import { request } from "./client.js";

/**
 * @typedef {Object} Post
 * @property {number} id
 * @property {string} title
 * @property {string} content
 * @property {number} [authorId]
 * @property {"DRAFT"|"PUBLISHED"} [status]
 * @property {string} [createdAt]
 * @property {string} [updatedAt]
 */

/**
 * @typedef {Object} PostRequest
 * @property {string} title
 * @property {string} content
 */

export function listPosts(options = {}) {
    return request("/api/posts", options);
}

export function listMyPosts(options = {}) {
    return request("/api/posts/mine", options);
}

export function getPost(id, options = {}) {
    return request(`/api/posts/${encodeURIComponent(String(id))}`, options);
}

export function createPost(postRequest) {
    return request("/api/posts", {
        method: "POST",
        body: postRequest
    });
}

export function updatePost(id, postRequest) {
    return request(`/api/posts/${encodeURIComponent(String(id))}`, {
        method: "PUT",
        body: postRequest
    });
}

export function deletePost(id) {
    return request(`/api/posts/${encodeURIComponent(String(id))}`, {
        method: "DELETE"
    });
}

export function publishPost(id) {
    return request(`/api/posts/${encodeURIComponent(String(id))}/publish`, {
        method: "POST"
    });
}

export function unpublishPost(id) {
    return request(`/api/posts/${encodeURIComponent(String(id))}/unpublish`, {
        method: "POST"
    });
}
