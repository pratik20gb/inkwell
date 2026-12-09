package com.raj.inkwell;

import org.springframework.stereotype.Repository;

import java.util.List;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;



@Repository
public class PostRepository {
    private static final RowMapper<Post> MAPPER = (rs,rowNum)->
            new Post(rs.getLong("id"),rs.getString("title"),rs.getString("content"));
    private final JdbcClient jdbc;
    public PostRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<Post> findAll() {
        return jdbc.sql("SELECT id,title,content FROM posts ORDER BY id")
                .query(MAPPER)
                .list();
    }
    public Post findById(long id) {
        return jdbc.sql("SELECT id,title,content FROM posts WHERE id = ?")
                .param(id)
                .query(MAPPER)
                .optional()
                .orElse(null);
    }
    public Post create(String title,String content){
        return jdbc.sql("INSERT INTO posts (title,content)VALUES(?,?)RETURNING id,title, content")
                .param(title)
                .param(content)
                .query(MAPPER)
                .single();
    }
    public Post update(Long id, String title, String content) {
        return jdbc.sql("UPDATE posts SET title =?,content=?,updated_at =now()" + " WHERE id=? RETURNING id,title,content")
                .param(title)
                .param(content)
                .param(id)
                .query(MAPPER)
                .optional()
                .orElse(null);
    }
    public boolean delete(Long id) {
        int rows = jdbc.sql("DELETE FROM posts WHERE id  =?")
                .param(id)
                .update();
        return rows > 0;
    }

}
