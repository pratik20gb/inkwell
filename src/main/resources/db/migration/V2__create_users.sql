CREATE TABLE users(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY ,
    email VARCHAR(250) NOT NULL UNIQUE ,
    display_name VARCHAR(80) NOT NULL CHECK ( length(trim(display_name))>0 ),
    password_hash VARCHAR(100) NOT NULL ,
    role VARCHAR(20) NOT NULL DEFAULT 'AUTHOR'
                  CHECK ( role IN ('AUTHOR','EDITOR') ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);