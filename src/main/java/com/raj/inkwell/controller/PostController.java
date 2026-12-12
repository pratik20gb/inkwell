package com.raj.inkwell.controller;

import java.util.List;

import com.raj.inkwell.Post;
import com.raj.inkwell.auth.AuthUser;
import com.raj.inkwell.request.PostRequest;
import com.raj.inkwell.services.PostService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/posts")
public class PostController {

    private final PostService service;

    public PostController(PostService service) {
        this.service = service;
    }

    @GetMapping
    public List<Post> getAllPosts() {
        return service.getPublishedPosts();
    }
    @GetMapping("/mine")
    public List<Post> getMyPosts(@AuthenticationPrincipal AuthUser user) {
        return service.getMyPosts(user);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Post> getPostById(@PathVariable Long id ,
                                            @AuthenticationPrincipal AuthUser user
    ) {
        Post post = service.getPostById(id,user);
        if (post == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(post);
    }

    @PostMapping
    public ResponseEntity<Post> createPost(@Valid @RequestBody PostRequest request,
                                           @AuthenticationPrincipal AuthUser user) {
        Post post = service.createPost(request, user);
        return ResponseEntity.status(HttpStatus.CREATED).body(post);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Post> updatePost(@PathVariable Long id,
                                           @Valid @RequestBody PostRequest request,
                                           @AuthenticationPrincipal AuthUser user) {
        Post post = service.updatePost(id, request, user);
        if (post == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(post);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePost(@PathVariable Long id,
                                           @AuthenticationPrincipal AuthUser user) {
        boolean deleted = service.deletePost(id, user);
        if (!deleted) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.noContent().build();
    }
    @PostMapping("/{id}/publish")
    public ResponseEntity<Post> publish(@PathVariable Long id, @AuthenticationPrincipal AuthUser user) {
        return respond(service.publish(id, user));
    }

    @PostMapping("/{id}/unpublish")
    public ResponseEntity<Post> unpublish(@PathVariable Long id, @AuthenticationPrincipal AuthUser user) {
        return respond(service.unpublish(id, user));
    }

    private ResponseEntity<Post> respond(Post post) {
        if (post == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(post);
    }
}