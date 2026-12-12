package com.raj.inkwell.services;

import java.util.List;

import com.raj.inkwell.Post;
import com.raj.inkwell.PostStatus;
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

    public List<Post> getPublishedPosts() {
        return repository.findByStatusOrderById(PostStatus.PUBLISHED);
    }

    public List<Post> getMyPosts(AuthUser authUser) {
        return repository.findByAuthorIdOrderById(authUser.id());
    }


    public Post getPostById(Long id,AuthUser user) {
        Post post =  repository.findById(id).orElse(null);
        if(post==null || !canSee(post,user)){
            return null;
        }
        return  post;
    }

    public Post createPost(PostRequest request, AuthUser user) {
        return repository.save(new Post(null, request.title(), request.content(), user.id()));
    }

    @Transactional
    public Post updatePost(Long id, PostRequest request, AuthUser user) {
        Post post = repository.findById(id).orElse(null);
        if (post == null || !canSee(post,user)) {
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
        if (post == null || !canSee(post,user)) {
            return false;
        }
        if (!post.getAuthorId().equals(user.id())) {
            throw new NotPostOwnerException();
        }
        repository.delete(post);
        return true;
    }
    @Transactional
    public Post publish(Long id, AuthUser user) {
        return changeStatus(id, user, PostStatus.PUBLISHED);
    }

    @Transactional
    public Post unpublish(Long id, AuthUser user) {
        return changeStatus(id, user, PostStatus.DRAFT);
    }

    private Post changeStatus(Long id, AuthUser user, PostStatus status) {
        Post post = repository.findById(id).orElse(null);
        if (post == null || !canSee(post, user)) {
            return null;
        }
        if (!post.getAuthorId().equals(user.id())) {
            throw new NotPostOwnerException();
        }
        post.setStatus(status);
        return post;
    }

    // Published posts are public. Drafts are visible only to their author.
    private boolean canSee(Post post, AuthUser user) {
        if (post.getStatus() == PostStatus.PUBLISHED) {
            return true;
        }
        return user != null && post.getAuthorId().equals(user.id());
    }
}