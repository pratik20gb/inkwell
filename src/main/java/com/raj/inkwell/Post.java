package com.raj.inkwell;


import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name="posts")
public class Post {

    @Id
    @GeneratedValue(strategy= GenerationType.IDENTITY)
    private Long id;

    private String title;
    private String content;

    @Column(name="created_at",insertable = false,updatable = false)
    private Instant createdAt;

    @Column(name="updated_at",insertable = false)
    private Instant updatedAt;

    protected Post() {}

    public Post(Long id, String title, String content) {
        this.id = id;
        this.title = title;
        this.content = content;

    }
    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getContent() {
        return content;
    }
    public void setTitle(String title) {
        this.title = title;
    }

    public void setContent(String content) {
        this.content = content;
    }

    @PreUpdate
    void touch(){
        this.updatedAt = Instant.now();
    }

}
