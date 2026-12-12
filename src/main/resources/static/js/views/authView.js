import { login, register } from "../api/auth.js";
import { setSession } from "../components/auth.js";
import { showToast } from "../components/toast.js";
import { navigate } from "../router.js";
import { clear, createSvg, el } from "../utils/dom.js";

function getSafeNextRoute() {
    const hash = window.location.hash || "";
    const queryIdx = hash.indexOf("?");
    if (queryIdx === -1) return "#/";

    const params = new URLSearchParams(hash.slice(queryIdx + 1));
    const next = params.get("next");
    if (!next) return "#/";

    // Allow only internal hash routes to prevent open redirects
    if (next.startsWith("#/") && !next.startsWith("#//")) {
        return next;
    }
    return "#/";
}

function buildAlertBanner(message) {
    return el(
        "div",
        { className: "alert-banner", attrs: { role: "alert" } },
        createSvg("0 0 24 24", [
            { tag: "circle", cx: 12, cy: 12, r: 10 },
            { tag: "line", x1: 12, y1: 8, x2: 12, y2: 12 },
            { tag: "line", x1: 12, y1: 16, x2: 12.01, y2: 16 }
        ]),
        el("span", { text: message })
    );
}

function buildField({ id, label, type, placeholder, autocomplete, hint, errorEl }) {
    const input = el("input", {
        className: "auth-input",
        attrs: {
            id,
            type,
            placeholder,
            autocomplete,
            "aria-describedby": errorEl.id
        }
    });

    const node = el(
        "div",
        { className: "field" },
        el(
            "div",
            { className: "field__header" },
            el("label", { className: "field__label", attrs: { for: id }, text: label })
        ),
        input,
        hint ? el("div", { className: "auth-hint", text: hint }) : null,
        errorEl
    );

    input.addEventListener("input", () => {
        if (errorEl.textContent) {
            errorEl.textContent = "";
            input.classList.remove("has-error");
        }
    });

    return { node, input };
}

export function renderLoginView(mainContainer) {
    document.title = "Sign in | Inkwell";

    const nextRoute = getSafeNextRoute();
    const bannerSlot = el("div");
    const emailError = el("div", { className: "field__error", attrs: { id: "login-email-error", role: "alert" } });
    const passwordError = el("div", { className: "field__error", attrs: { id: "login-password-error", role: "alert" } });

    const emailField = buildField({
        id: "login-email",
        label: "Email",
        type: "email",
        placeholder: "you@example.com",
        autocomplete: "email",
        errorEl: emailError
    });

    const passwordField = buildField({
        id: "login-password",
        label: "Password",
        type: "password",
        placeholder: "Enter your password",
        autocomplete: "current-password",
        errorEl: passwordError
    });

    const submitBtn = el("button", {
        className: "btn btn--primary auth-submit",
        attrs: { type: "submit" },
        text: "Sign in"
    });

    const form = el(
        "form",
        { className: "studio-card auth-card", attrs: { novalidate: true } },
        el("h1", { className: "auth-card__title", text: "Sign in" }),
        el("p", {
            className: "auth-card__subtitle",
            text: "Enter your email and password."
        }),
        bannerSlot,
        emailField.node,
        passwordField.node,
        submitBtn,
        el(
            "p",
            { className: "auth-footer" },
            "Don't have an account? ",
            el("a", {
                className: "auth-link",
                attrs: {
                    href: nextRoute !== "#/"
                        ? `#/register?next=${encodeURIComponent(nextRoute)}`
                        : "#/register"
                },
                text: "Create an account"
            })
        )
    );

    let busy = false;
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (busy) return;

        bannerSlot.replaceChildren();
        emailError.textContent = "";
        passwordError.textContent = "";
        emailField.input.classList.remove("has-error");
        passwordField.input.classList.remove("has-error");

        busy = true;
        submitBtn.disabled = true;
        submitBtn.textContent = "Signing in…";

        try {
            const res = await login({
                email: emailField.input.value.trim(),
                password: passwordField.input.value
            });
            setSession(res.token, res.user);
            const name = res.user?.displayName || "back";
            showToast(`Welcome, ${name}`, { variant: "success" });
            navigate(nextRoute);
        } catch (err) {
            const fieldErrors = err?.fieldErrors || {};
            if (fieldErrors.email) {
                emailError.textContent = fieldErrors.email;
                emailField.input.classList.add("has-error");
            }
            if (fieldErrors.password) {
                passwordError.textContent = fieldErrors.password;
                passwordField.input.classList.add("has-error");
            }
            if (!fieldErrors.email && !fieldErrors.password) {
                bannerSlot.replaceChildren(
                    buildAlertBanner(err?.message || "Could not sign in. Please try again.")
                );
            }
        } finally {
            busy = false;
            submitBtn.disabled = false;
            submitBtn.textContent = "Sign in";
        }
    });

    const wrapper = el("section", { className: "container auth-shell view-enter" }, form);
    clear(mainContainer);
    mainContainer.appendChild(wrapper);
    requestAnimationFrame(() => emailField.input.focus());
}

export function renderRegisterView(mainContainer) {
    document.title = "Create account | Inkwell";

    const nextRoute = getSafeNextRoute();
    const bannerSlot = el("div");
    const nameError = el("div", { className: "field__error", attrs: { id: "register-name-error", role: "alert" } });
    const emailError = el("div", { className: "field__error", attrs: { id: "register-email-error", role: "alert" } });
    const passwordError = el("div", { className: "field__error", attrs: { id: "register-password-error", role: "alert" } });

    const nameField = buildField({
        id: "register-name",
        label: "Display name",
        type: "text",
        placeholder: "Your name",
        autocomplete: "name",
        errorEl: nameError
    });

    const emailField = buildField({
        id: "register-email",
        label: "Email",
        type: "email",
        placeholder: "you@example.com",
        autocomplete: "email",
        errorEl: emailError
    });

    const passwordField = buildField({
        id: "register-password",
        label: "Password",
        type: "password",
        placeholder: "At least 8 characters",
        autocomplete: "new-password",
        hint: "Use 8 to 72 characters.",
        errorEl: passwordError
    });

    const submitBtn = el("button", {
        className: "btn btn--primary auth-submit",
        attrs: { type: "submit" },
        text: "Create account"
    });

    const form = el(
        "form",
        { className: "studio-card auth-card", attrs: { novalidate: true } },
        el("h1", { className: "auth-card__title", text: "Create account" }),
        el("p", {
            className: "auth-card__subtitle",
            text: "Register to create and manage posts."
        }),
        bannerSlot,
        nameField.node,
        emailField.node,
        passwordField.node,
        submitBtn,
        el(
            "p",
            { className: "auth-footer" },
            "Already have an account? ",
            el("a", {
                className: "auth-link",
                attrs: {
                    href: nextRoute !== "#/"
                        ? `#/login?next=${encodeURIComponent(nextRoute)}`
                        : "#/login"
                },
                text: "Sign in"
            })
        )
    );

    let busy = false;
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (busy) return;

        bannerSlot.replaceChildren();
        nameError.textContent = "";
        emailError.textContent = "";
        passwordError.textContent = "";
        nameField.input.classList.remove("has-error");
        emailField.input.classList.remove("has-error");
        passwordField.input.classList.remove("has-error");

        const displayName = nameField.input.value.trim();
        const email = emailField.input.value.trim();
        const password = passwordField.input.value;

        busy = true;
        submitBtn.disabled = true;
        submitBtn.textContent = "Creating account…";

        try {
            await register({ displayName, email, password });

            // Seamlessly sign the new user in right after registration
            try {
                const loginRes = await login({ email, password });
                setSession(loginRes.token, loginRes.user);
                showToast("Account created", { variant: "success" });
                navigate(nextRoute);
            } catch {
                showToast("Account created. Please sign in.", { variant: "success" });
                navigate("#/login");
            }
        } catch (err) {
            const fieldErrors = err?.fieldErrors || {};
            if (fieldErrors.displayName) {
                nameError.textContent = fieldErrors.displayName;
                nameField.input.classList.add("has-error");
            }
            if (fieldErrors.email) {
                emailError.textContent = fieldErrors.email;
                emailField.input.classList.add("has-error");
            }
            if (fieldErrors.password) {
                passwordError.textContent = fieldErrors.password;
                passwordField.input.classList.add("has-error");
            }
            if (!fieldErrors.displayName && !fieldErrors.email && !fieldErrors.password) {
                bannerSlot.replaceChildren(
                    buildAlertBanner(err?.message || "Could not create account. Please try again.")
                );
            }
        } finally {
            busy = false;
            submitBtn.disabled = false;
            submitBtn.textContent = "Create account";
        }
    });

    const wrapper = el("section", { className: "container auth-shell view-enter" }, form);
    clear(mainContainer);
    mainContainer.appendChild(wrapper);
    requestAnimationFrame(() => nameField.input.focus());
}
