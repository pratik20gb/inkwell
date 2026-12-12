# Inkwell

![Java](https://img.shields.io/badge/Java-25-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F?logo=springboot&logoColor=white)
![Spring Security](https://img.shields.io/badge/Spring%20Security-JWT-6DB33F?logo=springsecurity&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Flyway](https://img.shields.io/badge/Flyway-V1--V4-CC0200)
![API Tests](https://img.shields.io/badge/API%20Tests-43%2F43%20passing-2EA043)

Full-stack publishing platform built with **Java 25**, **Spring Boot 4.2**, **Spring Security (JWT)**, **Spring Data JPA**, **PostgreSQL 16**, and **Flyway**, paired with a zero-build Markdown web client served directly by the backend.

![Inkwell Posts Feed](docs/screenshots/inkwell-feed.png)

---

## Features

- **JWT Authentication & Accounts**: User registration with BCrypt password hashing, login issuing HS256 JWTs, timing-safe unknown-email checks (dummy hash comparison), and `GET /api/auth/me` token verification.
- **Draft & Publish Lifecycle**: Posts start as private `DRAFT` records and transition via explicit `POST /api/posts/{id}/publish` and `POST /api/posts/{id}/unpublish` endpoints.
- **Author Ownership & Privacy**:
  - Public `GET /api/posts` returns only `PUBLISHED` posts.
  - Authenticated `GET /api/posts/mine` returns the current user's drafts and published posts.
  - Private drafts return `404` to non-owners (avoiding ID enumeration), while modifying another user's published post returns `403`.
- **Validation & Uniform Error Contracts**: Jakarta Bean Validation on request DTOs (`PostRequest`, `RegisterRequest`, `LoginRequest`), ignoring extra JSON fields to block mass-assignment (`authorId`, `status`), and centralized `@RestControllerAdvice` responses (`ErrorResponse`).
- **Schema-First Persistence**: Versioned Flyway migrations (`V1` through `V4`) verified on startup with Hibernate `ddl-auto=validate`.
- **Zero-Build Web Client**: Native ES6 module SPA in `src/main/resources/static/` featuring light/dark themes, live search (`/`), Markdown Write/Preview studio, owner-only controls, accessible modals/toasts, and an XSS-safe Markdown renderer (HTML-escaped before parsing with strict URL scheme allowlisting).
- **Automated API Test Suite**: 43 end-to-end tests in `api-tests/run-tests.js` using Node.js built-in `fetch` (zero npm packages).

---

## Architecture

For a detailed, plain-language walkthrough of every file, layer, and request flow, see **[ARCHITECTURE.md](ARCHITECTURE.md)**.

```mermaid
flowchart LR
    Browser["Browser (ES6 Hash SPA)"]
    Security["Spring Security + JwtAuthFilter"]
    Ctrl["Controllers (AuthController, PostController)"]
    Svc["Services (UserService, PostService, JwtService)"]
    Repo["Repositories (JpaRepository)"]
    DB[("PostgreSQL 16")]
    Flyway["Flyway (V1 to V4)"]

    Browser -->|"HTTP + JSON (Bearer JWT)"| Security
    Security --> Ctrl --> Svc --> Repo --> DB
    Flyway -->|"Versioned schema on boot"| DB
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Language & Runtime | Java 25 (JVM default timezone set to UTC) |
| Backend Framework | Spring Boot 4.2 (`webmvc`, `validation`, `data-jpa`, `security`) |
| Authentication | Stateless HS256 JWT (`jjwt`) + BCrypt password hashing |
| Database & Migrations | PostgreSQL 16 (Docker Compose) + Flyway (`V1` to `V4`) |
| Frontend | Vanilla HTML5, CSS design tokens, Modular ES6 JavaScript |
| Testing | Node.js 18+ built-in `fetch` (`api-tests/run-tests.js`, 43 checks) |
| Build Tooling | Maven Wrapper (`mvnw` / `mvnw.cmd`) |

---

## Getting Started

### Prerequisites

- **JDK 25**
- **Docker** & **Docker Compose**
- **Node.js 18+** *(optional, for running the API test suite)*

### 1. Clone the repository

```bash
git clone https://github.com/pratik20gb/inkwell.git
cd inkwell
```

### 2. Configure environment variables and start PostgreSQL

Create a `.env` file in the project root (ignored by Git):

```dotenv
POSTGRES_PASSWORD=your_local_password
```

Optional: set `JWT_SECRET` (at least 32 bytes) so login tokens stay valid across app restarts. If omitted, `JwtService` generates a random in-memory HS256 key on startup.

Start PostgreSQL 16:

```bash
docker compose up -d
```

### 3. Run the application

```powershell
# Windows (PowerShell / CMD)
.\mvnw.cmd spring-boot:run
```

```bash
# macOS / Linux
./mvnw spring-boot:run
```

Flyway runs pending migrations automatically on startup, and both the web UI and REST API are served at **`http://localhost:8080`**.

---

## API Reference

### Auth Endpoints (`/api/auth`)

| Method | Endpoint | Auth | Description | Responses |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a new `AUTHOR` account | `201`, `400`, `409` |
| `POST` | `/api/auth/login` | Public | Authenticate and receive a JWT + user object | `200`, `400`, `401` |
| `GET` | `/api/auth/me` | Bearer JWT | Return current authenticated `{ id, role }` | `200`, `401` |

### Post Endpoints (`/api/posts`)

| Method | Endpoint | Auth | Description | Responses |
|---|---|---|---|---|
| `GET` | `/api/posts` | Public | List all `PUBLISHED` posts | `200` |
| `GET` | `/api/posts/mine` | Bearer JWT | List current user's drafts and published posts | `200`, `401` |
| `GET` | `/api/posts/{id}` | Optional JWT | Get a published post, or your own draft | `200`, `400`, `404` |
| `POST` | `/api/posts` | Bearer JWT | Create a new post (always starts as `DRAFT`) | `201`, `400`, `401` |
| `PUT` | `/api/posts/{id}` | Owner JWT | Update title and content | `200`, `400`, `401`, `403`, `404` |
| `DELETE` | `/api/posts/{id}` | Owner JWT | Delete a post | `204`, `401`, `403`, `404` |
| `POST` | `/api/posts/{id}/publish` | Owner JWT | Set post status to `PUBLISHED` | `200`, `401`, `403`, `404` |
| `POST` | `/api/posts/{id}/unpublish` | Owner JWT | Set post status back to `DRAFT` | `200`, `401`, `403`, `404` |

### Permission Matrix

| Action | Signed Out | Another User | Author |
|---|---|---|---|
| Read published post | `200` | `200` | `200` |
| Read draft post | `404` | `404` | `200` |
| Modify / publish draft | `401` | `404` | `200` / `204` |
| Modify / unpublish published post | `401` | `403` | `200` / `204` |

### Standard Error Response

All validation, auth, ownership, type-mismatch, and malformed JSON errors return:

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

---

## Automated API Tests

With the Spring Boot server running at `http://localhost:8080`:

```bash
node api-tests/run-tests.js
```

The script creates two fresh timestamped users on each run, redacts passwords and tokens in output, and runs 43 checks covering registration/login, JWT tampering, draft privacy, `/api/posts/mine`, publish/unpublish lifecycle, cross-user `403`/`404` enforcement, mass-assignment defense, and invalid inputs. Latest verified run: **`43/43 passed`**.

---

## Database Migrations

| Version | File | Summary |
|---|---|---|
| `V1` | `V1__create_posts.sql` | Creates `posts` (`id`, `title`, `content`, `created_at`, `updated_at`) |
| `V2` | `V2__create_users.sql` | Creates `users` (`id`, `email`, `display_name`, `password_hash`, `role`, `created_at`) |
| `V3` | `V3__add_post_author.sql` | Adds `author_id` foreign key and index `idx_posts_author` |
| `V4` | `V4__add_post_status.sql` | Adds `status` (`DRAFT` / `PUBLISHED`) defaulting to `DRAFT` |

---

## Project Structure

```text
inkwell/
├── api-tests/
│   └── run-tests.js                # 43 automated end-to-end API tests
├── docs/
│   └── screenshots/
│       └── inkwell-feed.png        # App screenshot
├── ARCHITECTURE.md                 # Plain-language deep dive into the full stack
├── docker-compose.yaml             # PostgreSQL 16 local service
├── pom.xml                         # Maven config (Java 25, Spring Boot 4.2)
└── src/
    ├── main/
    │   ├── java/com/raj/inkwell/
    │   │   ├── InkwellApplication.java
    │   │   ├── Post.java / PostStatus.java / User.java
    │   │   ├── auth/               # SecurityConfig, JwtAuthFilter, PasswordConfig, AuthUser, Role
    │   │   ├── controller/         # AuthController, PostController
    │   │   ├── services/           # UserService, PostService, JwtService
    │   │   ├── repositories/       # UserRepository, PostRepository
    │   │   ├── request/            # RegisterRequest, LoginRequest, PostRequest
    │   │   ├── response/           # UserResponse, LoginResponse, ErrorResponse
    │   │   └── exceptions/         # GlobalExceptionHandler + custom exceptions
    │   └── resources/
    │       ├── application.properties
    │       ├── db/migration/       # Flyway V1 through V4
    │       └── static/             # Zero-build ES6 frontend (index.html, css/, js/)
    └── test/java/com/raj/inkwell/
        └── InkwellApplicationTests.java
```

---

## Configuration

| Property | Env Variable | Default | Purpose |
|---|---|---|---|
| `spring.datasource.url` | - | `jdbc:postgresql://localhost:5432/inkwell` | PostgreSQL JDBC URL |
| `spring.datasource.username` | - | `inkwell` | Database username |
| `spring.datasource.password` | `POSTGRES_PASSWORD` | `my_db_passwd` | Database password |
| `spring.jpa.hibernate.ddl-auto` | - | `validate` | Verifies entities match Flyway schema |
| `app.jwt.secret` | `JWT_SECRET` | *(random per boot)* | 32+ byte HMAC key for HS256 JWTs |
| `app.jwt.expiry-minutes` | - | `60` | JWT expiration time in minutes |

---

## Author

**Pratik Raj** | [GitHub](https://github.com/pratik20gb)
