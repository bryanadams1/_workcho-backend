
import { useState } from "react";
import { Navigate, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
    const { login, user, loading } = useAuth();
    const navigate = useNavigate();

    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    if (loading) {
        return <div className="text-center mt-5">Loading WorkCho...</div>;
    }

    if (user) {
        return (
            <Navigate
                to={user.role === "ADMIN" ? "/admin" : "/employee"}
                replace
            />
        );
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (submitting) return;

        if (!identifier.trim() || !password) {
            setError("Please enter your login details.");
            return;
        }

        setError("");
        setSubmitting(true);

        try {
            const result = await login(identifier.trim(), password);

            navigate(
                result.role === "ADMIN" ? "/admin" : "/employee",
                { replace: true }
            );
        } catch (err) {
            setError(err.message || "Login failed. Please try again.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="container-fluid min-vh-100 d-flex align-items-center justify-content-center bg-light">
            <div
                className="card shadow border-0 p-4"
                style={{ maxWidth: "430px", width: "100%" }}
            >
                <div className="text-center mb-4">
                    <h2 className="fw-bold">WorkCho</h2>
                    <p className="text-muted">Your workplace meal portal</p>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="mb-3">
                        <label className="form-label">
                            Employee ID or Company Email
                        </label>

                        <input
                            type="text"
                            className="form-control"
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            autoComplete="username"
                            placeholder="Enter your ID or email"
                            disabled={submitting}
                            required
                        />
                    </div>

                    <div className="mb-2">
                        <label className="form-label">Password</label>

                        <input
                            type="password"
                            className="form-control"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            disabled={submitting}
                            required
                        />
                    </div>

                    <div className="text-end mb-3">
                        <Link
                            to="/forgot-password"
                            className="small text-decoration-none fw-semibold"
                        >
                            Forgot Password?
                        </Link>
                    </div>

                    {error && (
                        <div className="alert alert-danger">{error}</div>
                    )}

                    <button
                        type="submit"
                        className="btn btn-dark w-100"
                        disabled={submitting}
                    >
                        {submitting ? "Signing in..." : "Sign In"}
                    </button>
                </form>

                <div className="text-center mt-4">
                    <span className="text-muted">
                        Don't have an account?{" "}
                    </span>

                    <Link
                        to="/signup"
                        className="fw-semibold text-decoration-none"
                    >
                        Sign Up
                    </Link>
                </div>
            </div>
        </div>
    );
}
