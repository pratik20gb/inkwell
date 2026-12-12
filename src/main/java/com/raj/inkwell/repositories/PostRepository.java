package com.raj.inkwell.repositories;

import com.raj.inkwell.Post;
import com.raj.inkwell.PostStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PostRepository extends JpaRepository<Post, Long> {
    List<Post> findByStatusOrderById(PostStatus status);

    List<Post> findByAuthorIdOrderById(Long authorId);
}