package com.raj.inkwell.services;

import java.util.List;

import com.raj.inkwell.Post;
import com.raj.inkwell.auth.AuthUser;
import com.raj.inkwell.exceptions.NotPostOwnerException;
import com.raj.inkwell.repositories.PostRepository;
import com.raj.inkwell.request.PostRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PostService {

    private final PostRepository repository;

    public PostService(PostRepository repository) {
        this.repository = repository;
    }

    public List<Post> getAllPosts() {
        return repository.findAll(Sort.by("id"));
    }

    public Post getPostById(Long id) {
        return repository.findById(id).orElse(null);
    }

    public Post createPost(PostRequest request, AuthUser user) {
        return repository.save(new Post(null, request.title(), request.content(), user.id()));
    }

    @Transactional
    public Post updatePost(Long id, PostRequest request, AuthUser user) {
        Post post = repository.findById(id).orElse(null);
        if (post == null) {
            return null;
        }
        if (!post.getAuthorId().equals(user.id())) {
            throw new NotPostOwnerException();
        }
        post.setTitle(request.title());
        post.setContent(request.content());
        return post;
    }

    public boolean deletePost(Long id, AuthUser user) {
        Post post = repository.findById(id).orElse(null);
        if (post == null) {
            return false;
        }
        if (!post.getAuthorId().equals(user.id())) {
            throw new NotPostOwnerException();
        }
        repository.delete(post);
        return true;
    }
}