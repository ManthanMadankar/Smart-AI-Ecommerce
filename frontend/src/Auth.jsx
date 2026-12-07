
import { useState } from "react";

import {
  motion,
  AnimatePresence,
} from "framer-motion";

import { registerUser, loginUser } from "./api";
function getReadableError(err) {
  const detail =
    err?.response?.data?.detail ??
    err?.data?.detail ??
    err?.detail ??
    err?.message ??
    err;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => item.msg || item.message || JSON.stringify(item))
      .join(", ");
  }

  if (typeof detail === "object" && detail !== null) {
    return (
      detail.message ||
      detail.msg ||
      detail.detail ||
      JSON.stringify(detail)
    );
  }

  return "Login failed. Please try again.";
}
function Auth({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);

    try {
      if (mode === "register") {
        await registerUser({
          full_name: fullName,
          email: email,
          password: password,
          phone: phone || null,
        });

        setMessage("Account created! Please log in.");
        setMode("login");
        setPassword("");
      } else {
        const data = await loginUser({
          email: email,
          password: password,
        });

        onLogin(data.access_token);
      }
    } catch (err) {
      setError(getReadableError(err));
    } finally {
      setLoading(false);
    }
  }

  function toggleMode() {
    setMode(mode === "login" ? "register" : "login");
    setError("");
    setMessage("");
  }

  return (
    <motion.div
      className="auth-page"
      initial={{ opacity: 0, y: 25 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      <motion.div
        className="auth-card"
        layout
        transition={{ duration: 0.35 }}
      >
        {/* Brand */}
        <motion.h1
          className="auth-brand"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          Smart<span> AI</span>
        </motion.h1>

        <AnimatePresence mode="wait">
          <motion.div
            key={mode}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
          >
            <h2 className="auth-heading">
              {mode === "login"
                ? "Welcome back"
                : "Create your account"}
            </h2>

            <p className="auth-subtitle">
              {mode === "login"
                ? "Sign in to continue shopping."
                : "Join Smart AI today."}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Authentication form */}
        <form
          className="auth-form"
          onSubmit={handleSubmit}
        >
          <AnimatePresence initial={false}>
            {mode === "register" && (
              <motion.div
                className="auth-extra-fields"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
              >
                <div className="auth-field">
                  <label htmlFor="full-name">
                    Full name
                  </label>

                  <input
                    id="full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) =>
                      setFullName(e.target.value)
                    }
                    placeholder="Your full name"
                    minLength={2}
                    maxLength={100}
                    required
                  />
                </div>

                <div className="auth-field">
                  <label htmlFor="phone">
                    Phone (optional)
                  </label>

                  <input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) =>
                      setPhone(e.target.value)
                    }
                    placeholder="Your phone number"
                    maxLength={20}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="auth-field">
            <label htmlFor="auth-email">
              Email address
            </label>

            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">
              Password
            </label>

            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              placeholder="Enter your password"
              autoComplete={
                mode === "login"
                  ? "current-password"
                  : "new-password"
              }
              minLength={mode === "register" ? 12 : 1}
              maxLength={128}
              required
            />
          </div>

          {/* Messages */}
          <AnimatePresence>
            {error && (
              <motion.p
                className="auth-error"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                {error}
              </motion.p>
            )}

            {message && (
              <motion.p
                className="auth-success"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                ✓ {message}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Submit button */}
          <motion.button
            type="submit"
            className="auth-submit"
            disabled={loading}
            whileHover={!loading ? { scale: 1.03, y: -2 } : {}}
            whileTap={!loading ? { scale: 0.97 } : {}}
          >
            {loading
              ? "Please wait..."
              : mode === "login"
                ? "Log in"
                : "Create account"}
          </motion.button>
        </form>

        {/* Switch login/register */}
        <div className="auth-switch">
          {mode === "login"
            ? "New to Smart AI? "
            : "Already have an account? "}

          <motion.button
            type="button"
            className="auth-link"
            onClick={toggleMode}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
          >
            {mode === "login"
              ? "Create an account"
              : "Log in"}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default Auth;
