package com.raj.inkwell.repositories;

import com.raj.inkwell.Post;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PostRepository extends JpaRepository<Post, Long> {
}