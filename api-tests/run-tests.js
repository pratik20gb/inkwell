#!/usr/bin/env node
"use strict";

const ALLOWED_BASE_URL = "http://localhost:8080";

// Enforce localhost:8080 only (via CLI arg or BASE_URL env var)
const requestedBaseUrl = process.argv[2] || process.env.BASE_URL || ALLOWED_BASE_URL;
const normalizedBaseUrl = requestedBaseUrl.replace(/\/+$/, "");

if (normalizedBaseUrl !== ALLOWED_BASE_URL) {
    console.error(`Refusing to run against "${requestedBaseUrl}". Only ${ALLOWED_BASE_URL} is allowed.`);
    process.exit(1);
}

const BASE = ALLOWED_BASE_URL;
const TIMESTAMP = Date.now();
const USER_PASSWORD = "TestPass-12345";

const emailA = `a_${TIMESTAMP}@example.com`;
const emailB = `b_${TIMESTAMP}@example.com`;
const emailShortPw = `short_${TIMESTAMP}@example.com`;
const emailMissing = `missing_${TIMESTAMP}@example.com`;

const results = [];
const failures = [];

function shortToken(token) {
    if (!token || typeof token !== "string") return "(none)";
    return `${token.slice(0, 8)}...`;
}

function truncate(str, maxLen = 300) {
    const text = String(str ?? "");
    if (text.length <= maxLen) return text;
    return `${text.slice(0, maxLen)}...`;
}

function safeDisplayBody(rawText) {
    if (!rawText) return "(empty body)";
    // Redact accidental password/token values if ever echoed
    return truncate(rawText.replaceAll(USER_PASSWORD, "[REDACTED]"), 300);
}

async function apiRequest({ method, path, token, body, rawBody, contentType = "application/json" }) {
    const headers = {};
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    let payload;
    if (rawBody !== undefined) {
        payload = rawBody;
        headers["Content-Type"] = contentType;
    } else if (body !== undefined) {
        payload = JSON.stringify(body);
        headers["Content-Type"] = contentType;
    }

    const response = await fetch(`${BASE}${path}`, {
        method,
        headers,
        body: payload
    });

    const status = response.status;
    let rawText = "";
    try {
        rawText = await response.text();
    } catch {
        rawText = "";
    }

    let json = null;
    if (rawText && rawText.trim().length > 0) {
        try {
            json = JSON.parse(rawText);
        } catch {
            json = null;
        }
    }

    return { status, rawText, json };
}

function recordTest({ num, desc, method, path, userLabel, expected, res, check }) {
    let ok = false;
    let detail = "";
    try {
        const outcome = check(res);
        if (typeof outcome === "boolean") {
            ok = outcome;
        } else {
            ok = Boolean(outcome.ok);
            detail = outcome.detail || "";
        }
    } catch (err) {
        ok = false;
        detail = err?.message || "Assertion error";
    }

    const actual = detail ? `${res.status} (${detail})` : String(res.status);
    results.push({ num, desc, expected, actual, status: ok ? "PASS" : "FAIL" });

    if (!ok) {
        failures.push({
            num,
            desc,
            method,
            path,
            userLabel,
            expected,
            actual: res.status,
            detail,
            body: safeDisplayBody(res.rawText)
        });
    }
}

function tamperMiddleJwtSegment(token) {
    const parts = token.split(".");
    if (parts.length !== 3 || parts[1].length === 0) {
        return `${token}x`;
    }
    const middle = parts[1];
    const idx = Math.floor(middle.length / 2);
    const originalChar = middle[idx];
    const replacement = originalChar === "A" ? "B" : "A";
    parts[1] = middle.slice(0, idx) + replacement + middle.slice(idx + 1);
    return parts.join(".");
}

function listContainsPostId(list, id) {
    return Array.isArray(list) && list.some((p) => Number(p?.id) === Number(id));
}

function pad(str, len) {
    const s = String(str);
    return s.length >= len ? s : s + " ".repeat(len - s.length);
}

function printTable() {
    const rows = results.map((r) => ({
        num: String(r.num),
        desc: r.desc.length > 52 ? `${r.desc.slice(0, 49)}...` : r.desc,
        expected: r.expected,
        actual: r.actual.length > 26 ? `${r.actual.slice(0, 23)}...` : r.actual,
        result: r.status
    }));

    const wNum = Math.max(2, ...rows.map((r) => r.num.length));
    const wDesc = Math.max(11, ...rows.map((r) => r.desc.length));
    const wExp = Math.max(8, ...rows.map((r) => r.expected.length));
    const wAct = Math.max(6, ...rows.map((r) => r.actual.length));
    const wRes = 6;

    const line = (l, m, r, c = "-") =>
        `${l}${c.repeat(wNum + 2)}${m}${c.repeat(wDesc + 2)}${m}${c.repeat(wExp + 2)}${m}${c.repeat(wAct + 2)}${m}${c.repeat(wRes + 2)}${r}`;

    console.log(line("+", "+", "+"));
    console.log(
        `| ${pad("#", wNum)} | ${pad("Description", wDesc)} | ${pad("Expected", wExp)} | ${pad("Actual", wAct)} | ${pad("Result", wRes)} |`
    );
    console.log(line("+", "+", "+"));
    for (const r of rows) {
        console.log(
            `| ${pad(r.num, wNum)} | ${pad(r.desc, wDesc)} | ${pad(r.expected, wExp)} | ${pad(r.actual, wAct)} | ${pad(r.result, wRes)} |`
        );
    }
    console.log(line("+", "+", "+"));
}

async function checkServerReachable() {
    try {
        await fetch(`${BASE}/api/posts`, { method: "GET" });
    } catch {
        console.error(`Start the Spring app first (could not reach ${BASE}).`);
        process.exit(1);
    }
}

async function main() {
    await checkServerReachable();

    let tokenA = null;
    let userA = null;
    let tokenB = null;
    let userB = null;
    let postId = null;
    let test5Message = null;

    // ------------------------------------------------------------------
    // Group 1: register and login
    // ------------------------------------------------------------------
    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/auth/register",
            body: { email: emailA, displayName: "Author A", password: USER_PASSWORD }
        });
        userA = res.json;
        recordTest({
            num: 1,
            desc: "Register user A (no password leaked)",
            method: "POST",
            path: "/api/auth/register",
            userLabel: "none",
            expected: "201",
            res,
            check: (r) => {
                if (r.status !== 201) return { ok: false, detail: `status ${r.status}` };
                if (!r.json || typeof r.json !== "object") return { ok: false, detail: "missing JSON" };
                if ("password" in r.json || "passwordHash" in r.json) {
                    return { ok: false, detail: "password field leaked" };
                }
                return true;
            }
        });
    }

    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/auth/register",
            body: { email: emailA, displayName: "Author A", password: USER_PASSWORD }
        });
        recordTest({
            num: 2,
            desc: "Register duplicate email returns 409",
            method: "POST",
            path: "/api/auth/register",
            userLabel: "none",
            expected: "409",
            res,
            check: (r) => {
                if (r.status !== 409) return false;
                if (r.json?.message !== "Email is already registered") {
                    return { ok: false, detail: "unexpected message" };
                }
                return true;
            }
        });
    }

    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/auth/register",
            body: { email: emailShortPw, displayName: "Short Pw", password: "12345" }
        });
        recordTest({
            num: 3,
            desc: "Register with 5-char password returns 400",
            method: "POST",
            path: "/api/auth/register",
            userLabel: "none",
            expected: "400",
            res,
            check: (r) => {
                if (r.status !== 400) return false;
                if (!r.json?.errors?.password) {
                    return { ok: false, detail: "missing errors.password" };
                }
                return true;
            }
        });
    }

    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/auth/login",
            body: { email: emailA, password: USER_PASSWORD }
        });
        if (res.status === 200 && res.json?.token) {
            tokenA = res.json.token;
            if (res.json.user) userA = res.json.user;
        }
        recordTest({
            num: 4,
            desc: "Login as A returns 200 with token and user",
            method: "POST",
            path: "/api/auth/login",
            userLabel: "A",
            expected: "200",
            res,
            check: (r) => {
                if (r.status !== 200) return false;
                if (!r.json?.token || !r.json?.user) {
                    return { ok: false, detail: "missing token or user" };
                }
                return true;
            }
        });
    }

    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/auth/login",
            body: { email: emailA, password: "WrongPassword-999" }
        });
        test5Message = res.json?.message ?? null;
        recordTest({
            num: 5,
            desc: "Login as A with wrong password returns 401",
            method: "POST",
            path: "/api/auth/login",
            userLabel: "A",
            expected: "401",
            res,
            check: (r) => {
                if (r.status !== 401) return false;
                if (r.json?.message !== "Invalid email or password") {
                    return { ok: false, detail: "unexpected message" };
                }
                return true;
            }
        });
    }

    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/auth/login",
            body: { email: emailMissing, password: USER_PASSWORD }
        });
        recordTest({
            num: 6,
            desc: "Login unknown email matches Test 5 message",
            method: "POST",
            path: "/api/auth/login",
            userLabel: "none",
            expected: "401",
            res,
            check: (r) => {
                if (r.status !== 401) return false;
                if (!test5Message || r.json?.message !== test5Message) {
                    return { ok: false, detail: "message differs from #5" };
                }
                return true;
            }
        });
    }

    // Setup User B silently (not part of the 43 numbered assertions)
    const regB = await apiRequest({
        method: "POST",
        path: "/api/auth/register",
        body: { email: emailB, displayName: "Author B", password: USER_PASSWORD }
    });
    const loginB = await apiRequest({
        method: "POST",
        path: "/api/auth/login",
        body: { email: emailB, password: USER_PASSWORD }
    });
    if (regB.status !== 201 || loginB.status !== 200 || !loginB.json?.token) {
        console.error(`Failed to set up second test user B (register=${regB.status}, login=${loginB.status}).`);
        process.exit(1);
    }
    tokenB = loginB.json.token;
    userB = loginB.json.user;

    // ------------------------------------------------------------------
    // Group 2: tokens
    // ------------------------------------------------------------------
    {
        const res = await apiRequest({ method: "GET", path: "/api/auth/me", token: tokenA });
        recordTest({
            num: 7,
            desc: "GET /api/auth/me with A token returns id & role",
            method: "GET",
            path: "/api/auth/me",
            userLabel: `A (${shortToken(tokenA)})`,
            expected: "200",
            res,
            check: (r) => {
                if (r.status !== 200) return false;
                if (r.json?.id == null || !r.json?.role) {
                    return { ok: false, detail: "missing id or role" };
                }
                return true;
            }
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: "/api/auth/me" });
        recordTest({
            num: 8,
            desc: "GET /api/auth/me with no token returns 401",
            method: "GET",
            path: "/api/auth/me",
            userLabel: "none",
            expected: "401",
            res,
            check: (r) => r.status === 401
        });
    }

    {
        const tampered = tokenA ? tamperMiddleJwtSegment(tokenA) : "a.b.c";
        const res = await apiRequest({ method: "GET", path: "/api/auth/me", token: tampered });
        recordTest({
            num: 9,
            desc: "GET /api/auth/me with tampered JWT returns 401",
            method: "GET",
            path: "/api/auth/me",
            userLabel: `A tampered (${shortToken(tampered)})`,
            expected: "401",
            res,
            check: (r) => r.status === 401
        });
    }

    // ------------------------------------------------------------------
    // Group 3: create and drafts
    // ------------------------------------------------------------------
    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/posts",
            token: tokenA,
            body: { title: "A's post", content: "Hello" }
        });
        if (res.json?.id != null) {
            postId = res.json.id;
        }
        recordTest({
            num: 10,
            desc: "POST /api/posts as A creates DRAFT owned by A",
            method: "POST",
            path: "/api/posts",
            userLabel: "A",
            expected: "201",
            res,
            check: (r) => {
                if (r.status !== 201) return false;
                if (r.json?.status !== "DRAFT") return { ok: false, detail: `status=${r.json?.status}` };
                if (Number(r.json?.authorId) !== Number(userA?.id)) {
                    return { ok: false, detail: `authorId=${r.json?.authorId}` };
                }
                if (r.json?.id == null) return { ok: false, detail: "missing id" };
                return true;
            }
        });
    }

    const pPath = `/api/posts/${postId}`;

    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/posts",
            token: tokenA,
            body: { title: "", content: "" }
        });
        recordTest({
            num: 11,
            desc: "POST /api/posts blank fields returns 400",
            method: "POST",
            path: "/api/posts",
            userLabel: "A",
            expected: "400",
            res,
            check: (r) => {
                if (r.status !== 400) return false;
                if (!r.json?.errors?.title || !r.json?.errors?.content) {
                    return { ok: false, detail: "missing field errors" };
                }
                return true;
            }
        });
    }

    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/posts",
            body: { title: "Unauth", content: "Nope" }
        });
        recordTest({
            num: 12,
            desc: "POST /api/posts with no token returns 401",
            method: "POST",
            path: "/api/posts",
            userLabel: "none",
            expected: "401",
            res,
            check: (r) => r.status === 401
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: "/api/posts" });
        recordTest({
            num: 13,
            desc: "GET /api/posts hides A's draft",
            method: "GET",
            path: "/api/posts",
            userLabel: "none",
            expected: "200",
            res,
            check: (r) => {
                if (r.status !== 200) return false;
                if (listContainsPostId(r.json, postId)) return { ok: false, detail: "draft leaked in list" };
                return true;
            }
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: pPath });
        recordTest({
            num: 14,
            desc: "GET /api/posts/<id> draft as none returns 404",
            method: "GET",
            path: pPath,
            userLabel: "none",
            expected: "404",
            res,
            check: (r) => r.status === 404
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: pPath, token: tokenB });
        recordTest({
            num: 15,
            desc: "GET /api/posts/<id> draft as B returns 404",
            method: "GET",
            path: pPath,
            userLabel: "B",
            expected: "404",
            res,
            check: (r) => r.status === 404
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: pPath, token: tokenA });
        recordTest({
            num: 16,
            desc: "GET /api/posts/<id> draft as A returns 200",
            method: "GET",
            path: pPath,
            userLabel: "A",
            expected: "200",
            res,
            check: (r) => r.status === 200
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: "/api/posts/mine", token: tokenA });
        recordTest({
            num: 17,
            desc: "GET /api/posts/mine as A contains <id>",
            method: "GET",
            path: "/api/posts/mine",
            userLabel: "A",
            expected: "200",
            res,
            check: (r) => {
                if (r.status !== 200) return false;
                if (!listContainsPostId(r.json, postId)) return { ok: false, detail: "missing <id>" };
                return true;
            }
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: "/api/posts/mine", token: tokenB });
        recordTest({
            num: 18,
            desc: "GET /api/posts/mine as B omits <id>",
            method: "GET",
            path: "/api/posts/mine",
            userLabel: "B",
            expected: "200",
            res,
            check: (r) => {
                if (r.status !== 200) return false;
                if (listContainsPostId(r.json, postId)) return { ok: false, detail: "A's post leaked" };
                return true;
            }
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: "/api/posts/mine" });
        recordTest({
            num: 19,
            desc: "GET /api/posts/mine with no token returns 401",
            method: "GET",
            path: "/api/posts/mine",
            userLabel: "none",
            expected: "401",
            res,
            check: (r) => r.status === 401
        });
    }

    // ------------------------------------------------------------------
    // Group 4: someone else's draft
    // ------------------------------------------------------------------
    {
        const res = await apiRequest({
            method: "PUT",
            path: pPath,
            token: tokenB,
            body: { title: "Hijack", content: "Nope" }
        });
        recordTest({
            num: 20,
            desc: "PUT other user's draft as B returns 404",
            method: "PUT",
            path: pPath,
            userLabel: "B",
            expected: "404",
            res,
            check: (r) => r.status === 404
        });
    }

    {
        const res = await apiRequest({ method: "DELETE", path: pPath, token: tokenB });
        recordTest({
            num: 21,
            desc: "DELETE other user's draft as B returns 404",
            method: "DELETE",
            path: pPath,
            userLabel: "B",
            expected: "404",
            res,
            check: (r) => r.status === 404
        });
    }

    {
        const res = await apiRequest({ method: "POST", path: `${pPath}/publish`, token: tokenB });
        recordTest({
            num: 22,
            desc: "POST publish other user's draft as B returns 404",
            method: "POST",
            path: `${pPath}/publish`,
            userLabel: "B",
            expected: "404",
            res,
            check: (r) => r.status === 404
        });
    }

    // ------------------------------------------------------------------
    // Group 5: publish
    // ------------------------------------------------------------------
    {
        const res = await apiRequest({ method: "POST", path: `${pPath}/publish`, token: tokenA });
        recordTest({
            num: 23,
            desc: "POST publish as A returns 200 PUBLISHED",
            method: "POST",
            path: `${pPath}/publish`,
            userLabel: "A",
            expected: "200",
            res,
            check: (r) => {
                if (r.status !== 200) return false;
                if (r.json?.status !== "PUBLISHED") return { ok: false, detail: `status=${r.json?.status}` };
                return true;
            }
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: "/api/posts" });
        recordTest({
            num: 24,
            desc: "GET /api/posts contains published <id>",
            method: "GET",
            path: "/api/posts",
            userLabel: "none",
            expected: "200",
            res,
            check: (r) => {
                if (r.status !== 200) return false;
                if (!listContainsPostId(r.json, postId)) return { ok: false, detail: "missing <id>" };
                return true;
            }
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: pPath });
        recordTest({
            num: 25,
            desc: "GET published <id> as none returns 200",
            method: "GET",
            path: pPath,
            userLabel: "none",
            expected: "200",
            res,
            check: (r) => r.status === 200
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: pPath, token: tokenB });
        recordTest({
            num: 26,
            desc: "GET published <id> as B returns 200",
            method: "GET",
            path: pPath,
            userLabel: "B",
            expected: "200",
            res,
            check: (r) => r.status === 200
        });
    }

    // ------------------------------------------------------------------
    // Group 6: ownership on a published post
    // ------------------------------------------------------------------
    {
        const res = await apiRequest({
            method: "PUT",
            path: pPath,
            token: tokenB,
            body: { title: "Hijack", content: "Nope" }
        });
        recordTest({
            num: 27,
            desc: "PUT published post as B returns 403",
            method: "PUT",
            path: pPath,
            userLabel: "B",
            expected: "403",
            res,
            check: (r) => {
                if (r.status !== 403) return false;
                if (r.json?.message !== "You can only change your own posts") {
                    return { ok: false, detail: "unexpected message" };
                }
                return true;
            }
        });
    }

    {
        const res = await apiRequest({ method: "DELETE", path: pPath, token: tokenB });
        recordTest({
            num: 28,
            desc: "DELETE published post as B returns 403",
            method: "DELETE",
            path: pPath,
            userLabel: "B",
            expected: "403",
            res,
            check: (r) => r.status === 403
        });
    }

    {
        const res = await apiRequest({ method: "POST", path: `${pPath}/unpublish`, token: tokenB });
        recordTest({
            num: 29,
            desc: "POST unpublish published post as B returns 403",
            method: "POST",
            path: `${pPath}/unpublish`,
            userLabel: "B",
            expected: "403",
            res,
            check: (r) => r.status === 403
        });
    }

    {
        const res = await apiRequest({
            method: "PUT",
            path: pPath,
            body: { title: "No auth", content: "Nope" }
        });
        recordTest({
            num: 30,
            desc: "PUT published post with no token returns 401",
            method: "PUT",
            path: pPath,
            userLabel: "none",
            expected: "401",
            res,
            check: (r) => r.status === 401
        });
    }

    {
        const res = await apiRequest({
            method: "PUT",
            path: pPath,
            token: tokenA,
            body: { title: "A's post (edited)", content: "Edited" }
        });
        recordTest({
            num: 31,
            desc: "PUT published post as A updates title",
            method: "PUT",
            path: pPath,
            userLabel: "A",
            expected: "200",
            res,
            check: (r) => {
                if (r.status !== 200) return false;
                if (r.json?.title !== "A's post (edited)") {
                    return { ok: false, detail: `title=${r.json?.title}` };
                }
                return true;
            }
        });
    }

    {
        const res = await apiRequest({
            method: "PUT",
            path: pPath,
            token: tokenA,
            body: { title: "", content: "x" }
        });
        recordTest({
            num: 32,
            desc: "PUT with blank title as A returns 400",
            method: "PUT",
            path: pPath,
            userLabel: "A",
            expected: "400",
            res,
            check: (r) => r.status === 400
        });
    }

    // ------------------------------------------------------------------
    // Group 7: unpublish and delete
    // ------------------------------------------------------------------
    {
        const res = await apiRequest({ method: "POST", path: `${pPath}/unpublish`, token: tokenA });
        recordTest({
            num: 33,
            desc: "POST unpublish as A returns 200 DRAFT",
            method: "POST",
            path: `${pPath}/unpublish`,
            userLabel: "A",
            expected: "200",
            res,
            check: (r) => {
                if (r.status !== 200) return false;
                if (r.json?.status !== "DRAFT") return { ok: false, detail: `status=${r.json?.status}` };
                return true;
            }
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: pPath });
        recordTest({
            num: 34,
            desc: "GET unpublished <id> as none returns 404",
            method: "GET",
            path: pPath,
            userLabel: "none",
            expected: "404",
            res,
            check: (r) => r.status === 404
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: "/api/posts" });
        recordTest({
            num: 35,
            desc: "GET /api/posts omits unpublished <id>",
            method: "GET",
            path: "/api/posts",
            userLabel: "none",
            expected: "200",
            res,
            check: (r) => {
                if (r.status !== 200) return false;
                if (listContainsPostId(r.json, postId)) return { ok: false, detail: "draft still in list" };
                return true;
            }
        });
    }

    {
        const res = await apiRequest({ method: "DELETE", path: pPath, token: tokenA });
        recordTest({
            num: 36,
            desc: "DELETE <id> as A returns 204",
            method: "DELETE",
            path: pPath,
            userLabel: "A",
            expected: "204",
            res,
            check: (r) => r.status === 204
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: pPath, token: tokenA });
        recordTest({
            num: 37,
            desc: "GET deleted <id> as A returns 404",
            method: "GET",
            path: pPath,
            userLabel: "A",
            expected: "404",
            res,
            check: (r) => r.status === 404
        });
    }

    // ------------------------------------------------------------------
    // Group 8: cheat attempts and bad input
    // ------------------------------------------------------------------
    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/posts",
            token: tokenB,
            body: { title: "Sneaky", content: "x", authorId: 1, status: "PUBLISHED" }
        });
        recordTest({
            num: 38,
            desc: "Mass-assignment attempt ignored on create",
            method: "POST",
            path: "/api/posts",
            userLabel: "B",
            expected: "201",
            res,
            check: (r) => {
                if (r.status !== 201) return false;
                if (Number(r.json?.authorId) !== Number(userB.id) || Number(r.json?.authorId) === 1) {
                    return { ok: false, detail: `authorId=${r.json?.authorId}` };
                }
                if (r.json?.status !== "DRAFT") {
                    return { ok: false, detail: `status=${r.json?.status}` };
                }
                return true;
            }
        });
        if (res.status === 201 && res.json?.id != null) {
            await apiRequest({
                method: "DELETE",
                path: `/api/posts/${res.json.id}`,
                token: tokenB
            });
        }
    }

    {
        const res = await apiRequest({
            method: "PUT",
            path: "/api/posts/9999999",
            token: tokenA,
            body: { title: "Ghost", content: "Missing" }
        });
        recordTest({
            num: 39,
            desc: "PUT /api/posts/9999999 returns 404",
            method: "PUT",
            path: "/api/posts/9999999",
            userLabel: "A",
            expected: "404",
            res,
            check: (r) => r.status === 404
        });
    }

    {
        const res = await apiRequest({
            method: "DELETE",
            path: "/api/posts/9999999",
            token: tokenA
        });
        recordTest({
            num: 40,
            desc: "DELETE /api/posts/9999999 returns 404",
            method: "DELETE",
            path: "/api/posts/9999999",
            userLabel: "A",
            expected: "404",
            res,
            check: (r) => r.status === 404
        });
    }

    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/posts/9999999/publish",
            token: tokenA
        });
        recordTest({
            num: 41,
            desc: "POST /api/posts/9999999/publish returns 404",
            method: "POST",
            path: "/api/posts/9999999/publish",
            userLabel: "A",
            expected: "404",
            res,
            check: (r) => r.status === 404
        });
    }

    {
        const res = await apiRequest({ method: "GET", path: "/api/posts/abc" });
        recordTest({
            num: 42,
            desc: "GET /api/posts/abc returns 400",
            method: "GET",
            path: "/api/posts/abc",
            userLabel: "none",
            expected: "400",
            res,
            check: (r) => r.status === 400
        });
    }

    {
        const res = await apiRequest({
            method: "POST",
            path: "/api/posts",
            token: tokenA,
            rawBody: '{"title": ',
            contentType: "application/json"
        });
        recordTest({
            num: 43,
            desc: "POST broken JSON returns 400 with message",
            method: "POST",
            path: "/api/posts",
            userLabel: "A",
            expected: "400",
            res,
            check: (r) => {
                if (r.status !== 400) return false;
                if (r.json?.message !== "Request body is missing or not valid JSON") {
                    return { ok: false, detail: "unexpected message" };
                }
                return true;
            }
        });
    }

    printTable();

    if (failures.length > 0) {
        console.log("\nFailures:");
        for (const f of failures) {
            console.log(
                `  #${f.num} ${f.method} ${f.path} (user: ${f.userLabel}) | expected ${f.expected}, actual ${f.actual}${f.detail ? ` [${f.detail}]` : ""}`
            );
            console.log(`     body: ${f.body}`);
        }
    }

    const passed = results.length - failures.length;
    console.log(`\n${passed}/${results.length} passed`);
    process.exit(failures.length > 0 ? 1 : 0);
}

main().catch((err) => {
    console.error("Unexpected error running tests:", err?.message || err);
    process.exit(1);
});
