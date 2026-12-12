# Inkwell

A small blog platform built from scratch with Java and Spring Boot. Authors register, log in, write posts as drafts, and publish them. Visitors read published posts without an account.

**Project #001** at [anovid.com](https://anovid.com). Project page: [inkwell.anovid.com](https://inkwell.anovid.com).

## Features

- Register and log in (passwords stored as BCrypt hashes, never in plain text)
- Stateless authentication with signed JWTs that expire after 60 minutes
- Posts start as **drafts**, visible only to their author
- Authors **publish** and **unpublish** their own posts
- Only the author can edit or delete a post (checked on the server)
- Input validation with one consistent JSON error format
- PostgreSQL storage with versioned Flyway migrations
- Plain HTML, CSS and JavaScript front end served by the same app

## Tech stack

| Area | Tools |
|---|---|
| Language | Java |
| Framework | Spring Boot (Web, Security, Data JPA, Validation) |
| Database | PostgreSQL 16, Flyway |
| Auth | JWT (jjwt), BCrypt |
| Front end | HTML, CSS, vanilla JavaScript |
| Local setup | Docker Compose |

## Run it locally

You need a JDK, Git and Docker.

```bash
git clone https://github.com/pratik20gb/inkwell-api.git
cd inkwell-api
```

**1. Create a `.env` file** (it is git-ignored) with a database password:

```
POSTGRES_PASSWORD=choose-a-local-password
```

**2. Start PostgreSQL:**

```bash
docker compose up -d
```

**3. Set a JWT secret** of at least 32 characters as an environment variable. Without one, the app creates a random key on every start and logins stop working after a restart.

```bash
# Windows PowerShell
$env:JWT_SECRET = "a-long-random-string-of-32-or-more-characters"
```

**4. Run the app:**

```bash
# Windows
mvnw.cmd spring-boot:run

# macOS / Linux
./mvnw spring-boot:run
```

Open http://localhost:8080/. Flyway creates the tables on first start.

## API

All errors use one shape: `{ "status": 400, "message": "...", "errors": { "field": "..." } }`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create an account |
| POST | `/api/auth/login` | Public | Returns a token and the user |
| GET | `/api/auth/me` | Logged in | Who the server thinks you are |
| GET | `/api/posts` | Public | Published posts |
| GET | `/api/posts/{id}` | Public | A published post, or your own draft |
| GET | `/api/posts/mine` | Logged in | Your posts, drafts included |
| POST | `/api/posts` | Logged in | Create a post (starts as a draft) |
| PUT | `/api/posts/{id}` | Author | Edit a post |
| DELETE | `/api/posts/{id}` | Author | Delete a post |
| POST | `/api/posts/{id}/publish` | Author | Make a post public |
| POST | `/api/posts/{id}/unpublish` | Author | Turn a post back into a draft |

Send the token as `Authorization: Bearer <token>`.

## Security decisions

- The author and the status of a post come from the verified token and the server, never from the request body.
- Someone else's draft returns `404`, not `403`, so its existence is not revealed.
- Login returns the same error for an unknown email and a wrong password, and does the same hashing work in both cases.
- SQL uses parameters, and the front end writes API data with `textContent`, never `innerHTML`.
- Secrets come from environment variables and are not committed.

## Tests

An API test script that checks the rules above (ownership, draft privacy, validation, cheat attempts) lives in `api-tests/`. Start the app, then run:

```bash
node api-tests/run-tests.js
```

## Roadmap

- [x] CRUD API with validation and layered structure
- [x] PostgreSQL, Flyway and JPA
- [x] Register, login and JWT
- [x] Ownership checks
- [x] Drafts, publish and unpublish
- [x] Front end
- [ ] Automated tests in the build (JUnit, Testcontainers)
- [ ] Rate limiting on login
- [ ] Dockerfile and GitHub Actions
- [ ] Deploy to inkwell.anovid.com

## Author

**Pratik Raj**, backend developer focused on Java and application security. [GitHub](https://github.com/pratik20gb)