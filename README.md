# Inkwell

![Java](https://img.shields.io/badge/Java-25-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F?logo=springboot&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Spring Data JPA](https://img.shields.io/badge/Spring%20Data%20JPA-Hibernate-59666C)
![Flyway](https://img.shields.io/badge/Flyway-Migrations-CC0200)

A full-stack blog platform built with **Java 25**, **Spring Boot**, **PostgreSQL**, **Flyway**, and **Spring Data JPA**, paired with a zero-build editorial Markdown web client served directly by the application.

---

## Overview

Inkwell provides a RESTful JSON API for managing blog posts alongside a distraction-free reading and writing interface. The codebase emphasizes clean layering, explicit schema management via Flyway, server-side input validation, uniform error contracts, and security-conscious client rendering.

### Key Capabilities

- **RESTful Post Management (`/api/posts`)**: Full CRUD lifecycle (`GET`, `POST`, `PUT`, `DELETE`) backed by PostgreSQL 16 and Spring Data JPA.
- **Schema-First Persistence**: Versioned SQL migrations via Flyway (`V1__create_posts.sql`) paired with `spring.jpa.hibernate.ddl-auto=validate` to enforce schema alignment at startup.
- **Strict Validation & Error Handling**: Jakarta Bean Validation on request DTOs (`PostRequest`) and centralized `@RestControllerAdvice` responses (`ErrorResponse`) with field-level error maps.
- **Editorial Web Client**: Zero-build modular ES6 SPA (`src/main/resources/static/`) featuring:
  - Light (*Archival Paper*) and dark (*Night Ink*) themes with persistent preference.
  - Instant search filtering, reading-time estimation, and scroll reading progress.
  - Distraction-free Write/Preview Markdown studio with character counter (`200` max) and inline validation mapping.
  - Custom XSS-safe Markdown renderer (HTML escaping prior to parsing, URL scheme allowlisting, and delegated code-block copy actions).

---

## Architecture

```mermaid
flowchart LR
    subgraph Client["Web Client (src/main/resources/static)"]
        SPA["ES6 Hash SPA (#/, #/write, #/posts/:id)"]
        MD["XSS-Safe Markdown Renderer"]
    end

    subgraph Backend["Spring Boot 4.2 (:8080)"]
        Ctrl["PostController (/api/posts)"]
        Advice["GlobalExceptionHandler"]
        Svc["PostService (@Transactional)"]
        Repo["PostRepository (JpaRepository)"]
    end

    subgraph Database["PostgreSQL 16 (:5432)"]
        Flyway["Flyway (V1__create_posts.sql)"]
        Posts[("posts table")]
    end

    SPA -->|"JSON over HTTP"| Ctrl
    SPA --- MD
    Ctrl --> Svc --> Repo --> Posts
    Ctrl -.->|"400 ErrorResponse"| Advice
    Flyway --> Posts
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Language & Runtime | Java 25 (JVM default timezone configured to UTC) |
| Web & Validation | Spring Boot 4.2 (`spring-boot-starter-webmvc`, `spring-boot-starter-validation`) |
| Persistence | Spring Data JPA (Hibernate `ddl-auto=validate`), PostgreSQL 16 |
| Migrations | Flyway (`flyway-database-postgresql`) |
| Frontend | Vanilla HTML5, CSS Design Tokens, Modular ES6 JavaScript |
| Local Infrastructure | Docker Compose (`postgres:16`), Maven Wrapper (`mvnw` / `mvnw.cmd`) |
| Planned Roadmap | Spring Security, JWT authentication, ownership/IDOR checks, Testcontainers, GitHub Actions CI |

---

## Getting Started

### Prerequisites

- **JDK 25**
- **Docker** & **Docker Compose** (for PostgreSQL 16)
- **Git** (Maven is bundled via the project wrapper)

### 1. Clone the repository

```bash
git clone https://github.com/pratik20gb/inkwell.git
cd inkwell
```

### 2. Configure environment variables and start PostgreSQL

`docker-compose.yaml` expects `POSTGRES_PASSWORD` in your environment or a local `.env` file (excluded from Git via `.gitignore`):

```dotenv
POSTGRES_PASSWORD=your_local_password
```

Start the PostgreSQL 16 container:

```bash
docker compose up -d
```

> If `POSTGRES_PASSWORD` is unset when running the Spring Boot app, `application.properties` falls back to its local development default (`my_db_passwd`), which must match the password used when initializing the Docker volume.

### 3. Run the application

```powershell
# Windows (PowerShell / CMD)
.\mvnw.cmd spring-boot:run
```

```bash
# macOS / Linux
./mvnw spring-boot:run
```

Flyway automatically applies pending migrations on startup, and the application serves both the web UI and REST API at **`http://localhost:8080`**.

### 4. Run tests

```powershell
# Windows
.\mvnw.cmd test
```

```bash
# macOS / Linux
./mvnw test
```

---

## API Reference

Base path: `/api/posts`

| Method | Endpoint | Description | Request Body | Responses |
|---|---|---|---|---|
| `GET` | `/api/posts` | List all posts (ordered by `id`) | — | `200 OK` |
| `GET` | `/api/posts/{id}` | Retrieve a single post by ID | — | `200 OK`, `404 Not Found`, `400 Bad Request` |
| `POST` | `/api/posts` | Create a new post | `PostRequest` | `201 Created`, `400 Bad Request` |
| `PUT` | `/api/posts/{id}` | Update an existing post | `PostRequest` | `200 OK`, `404 Not Found`, `400 Bad Request` |
| `DELETE` | `/api/posts/{id}` | Delete a post by ID | — | `204 No Content`, `404 Not Found`, `400 Bad Request` |

### Schemas

#### `PostRequest`
- `title` (`string`, required): `@NotBlank`, `@Size(max = 200)`
- `content` (`string`, required): `@NotBlank`

#### `Post` Response (`200` / `201`)
```json
{
  "id": 1,
  "title": "My first post",
  "content": "Hello, this is my first blog post."
}
```

#### `ErrorResponse` (`400 Bad Request`)
Returned by `GlobalExceptionHandler` for bean validation failures, malformed JSON payloads, and invalid path parameter types:

```json
{
  "status": 400,
  "message": "Validation failed",
  "errors": {
    "title": "Title is required",
    "content": "Content is required"
  }
}
```

### Example Requests

On Windows PowerShell, use `curl.exe` instead of `curl`. Sample JSON payloads (`newPost.json`, `update.json`, `bad.json`) are included in the repository root.

```bash
# List all posts
curl http://localhost:8080/api/posts

# Create a post
curl -X POST http://localhost:8080/api/posts \
  -H "Content-Type: application/json" \
  -d @newPost.json

# Update post #1
curl -X PUT http://localhost:8080/api/posts/1 \
  -H "Content-Type: application/json" \
  -d @update.json

# Trigger validation error (400)
curl -X POST http://localhost:8080/api/posts \
  -H "Content-Type: application/json" \
  -d @bad.json

# Delete post #1
curl -X DELETE http://localhost:8080/api/posts/1
```

---

## Database Schema

Managed by Flyway in `src/main/resources/db/migration/V1__create_posts.sql`:

```sql
CREATE TABLE posts(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title VARCHAR(200) NOT NULL CHECK (length(trim(title))>0),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## Project Structure

```text
inkwell/
├── docker-compose.yaml                             # PostgreSQL 16 local service definition
├── pom.xml                                         # Maven configuration (Java 25, Spring Boot 4.2)
├── newPost.json / update.json / bad.json           # Sample curl request payloads
└── src/
    ├── main/
    │   ├── java/com/raj/inkwell/
    │   │   ├── InkwellApplication.java             # Application entry point (UTC timezone)
    │   │   ├── PostController.java                 # REST endpoints under /api/posts
    │   │   ├── PostService.java                    # Transactional service layer
    │   │   ├── PostRepository.java                 # Spring Data JPA repository
    │   │   ├── Post.java                           # JPA entity mapped to posts table
    │   │   ├── PostRequest.java                    # Validated request record DTO
    │   │   ├── GlobalExceptionHandler.java         # Centralized 400 error handling
    │   │   └── ErrorResponse.java                  # Standard error payload record
    │   └── resources/
    │       ├── application.properties              # Datasource & JPA validation settings
    │       ├── db/migration/
    │       │   └── V1__create_posts.sql            # Initial posts schema migration
    │       └── static/                             # Zero-build Editorial SPA
    │           ├── index.html                      # App shell & theme pre-paint bootstrap
    │           ├── css/                            # Design tokens, base, components, prose styles
    │           └── js/
    │               ├── main.js                     # Bootstrap & keyboard shortcuts
    │               ├── router.js                   # Hash router with unsaved-changes guard
    │               ├── api/                        # Fetch wrapper & /api/posts client
    │               ├── components/                 # Theme, toast, modal, Markdown studio
    │               ├── utils/                      # XSS-safe Markdown parser, text stats, DOM
    │               └── views/                      # Feed, Reader, and Write/Edit views
    └── test/java/com/raj/inkwell/
        └── InkwellApplicationTests.java            # Spring Boot context load test
```

---

## Security Practices & Roadmap

### Current Controls
- **Input Validation**: Enforces non-blank titles/content and maximum title length (`200`) at both the API boundary (`@Valid`) and PostgreSQL schema (`CHECK` constraint).
- **Safe Error Surfaces**: `GlobalExceptionHandler` normalizes malformed input, type mismatches, and validation failures into structured `ErrorResponse` payloads without exposing stack traces.
- **Parameterized Queries**: Spring Data JPA / Hibernate bind parameters safely.
- **Client XSS Defense**: The Markdown renderer escapes raw HTML entities prior to parsing and restricts link/image targets to safe schemes (`http:`, `https:`, `mailto:`, `/`, `#`).
- **Secret Hygiene**: Database credentials are parameterized via `POSTGRES_PASSWORD` and `.env` files are excluded from version control.

### Planned Milestones
- Authentication and stateless session/JWT support via Spring Security.
- User-scoped post ownership and authorization checks (IDOR prevention).
- Automated integration testing with Testcontainers and CI checks via GitHub Actions.

---

## Author

**Pratik Raj** — [GitHub](https://github.com/pratik20gb)
