
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function Register() {
    const { login } = useAuth();
    const navigate = useNavigate();

    const [step, setStep] = useState(1);

    const [employeeId, setEmployeeId] = useState("");
    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);

    async function requestOtp(event) {
        event.preventDefault();

        if (submitting) return;

        setError("");
        setMessage("");
        setSubmitting(true);

        try {
            await apiRequest("/auth/registration/request-otp", {
                method: "POST",
                body: JSON.stringify({
                    employeeId: employeeId.trim(),
                    email: email.trim().toLowerCase(),
                }),
            });

            setStep(2);
            setMessage("Verification code sent. Check your company email.");
        } catch (err) {
            setError(err.message || "Could not send verification code.");
        } finally {
            setSubmitting(false);
        }
    }

    async function verifyAndRegister(event) {
        event.preventDefault();

        if (submitting) return;

        setError("");
        setMessage("");

        if (!/^\d{6}$/.test(otp)) {
            setError("Enter the six-digit verification code.");
            return;
        }

        if (password.length < 12 || password.length > 72) {
            setError("Your password must be between 12 and 72 characters.");
            return;
        }

        if (password !== confirmPassword) {
            setError("Your passwords do not match.");
            return;
        }

        setSubmitting(true);

        try {
            await apiRequest("/auth/registration/verify-otp", {
                method: "POST",
                body: JSON.stringify({
                    employeeId: employeeId.trim(),
                    email: email.trim().toLowerCase(),
                    otp,
                    password,
                }),
            });

            const user = await login(employeeId.trim(), password);

            navigate(
                user.role === "ADMIN" ? "/admin" : "/employee",
                { replace: true }
            );
        } catch (err) {
            setError(err.message || "Registration failed. Please try again.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="container-fluid min-vh-100 d-flex align-items-center justify-content-center bg-light py-4">
            <div
                className="card shadow border-0 p-4"
                style={{ maxWidth: "460px", width: "100%" }}
            >
                <div className="text-center mb-4">
                    <h2 className="fw-bold">WorkCho</h2>
                    <p className="text-muted mb-1">
                        Create your employee account
                    </p>
                    <small className="text-muted">
                        {step === 1 ? "Step 1 of 2 — Verify your details" : "Step 2 of 2 — Complete registration"}
                    </small>
                </div>

                {step === 1 ? (
                    <form onSubmit={requestOtp}>
                        <div className="mb-3">
                            <label className="form-label">Employee ID</label>
                            <input
                                type="text"
                                className="form-control"
                                value={employeeId}
                                onChange={(e) => setEmployeeId(e.target.value)}
                                placeholder="Enter your employee ID"
                                autoComplete="username"
                                disabled={submitting}
                                required
                            />
                        </div>

                        <div className="mb-3">
                            <label className="form-label">Company Email</label>
                            <input
                                type="email"
                                className="form-control"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Enter your company email"
                                autoComplete="email"
                                disabled={submitting}
                                required
                            />
                        </div>

                        {error && (
                            <div className="alert alert-danger">{error}</div>
                        )}

                        <button
                            type="submit"
                            className="btn btn-dark w-100"
                            disabled={submitting}
                        >
                            {submitting ? "Sending code..." : "Send Verification Code"}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={verifyAndRegister}>
                        <div className="alert alert-info">
                            A six-digit verification code has been requested
                            for <strong>{email}</strong>.
                        </div>

                        <div className="mb-3">
                            <label className="form-label">Verification Code</label>
                            <input
                                type="text"
                                className="form-control"
                                value={otp}
                                onChange={(e) =>
                                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                                }
                                placeholder="Enter six-digit code"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                maxLength={6}
                                disabled={submitting}
                                required
                            />
                        </div>

                        <div className="mb-3">
                            <label className="form-label">Create Password</label>
                            <input
                                type="password"
                                className="form-control"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="new-password"
                                placeholder="At least 12 characters"
                                minLength={12}
                                maxLength={72}
                                disabled={submitting}
                                required
                            />
                        </div>

                        <div className="mb-3">
                            <label className="form-label">Confirm Password</label>
                            <input
                                type="password"
                                className="form-control"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                autoComplete="new-password"
                                placeholder="Enter your password again"
                                minLength={12}
                                maxLength={72}
                                disabled={submitting}
                                required
                            />
                        </div>

                        {error && (
                            <div className="alert alert-danger">{error}</div>
                        )}

                        <button
                            type="submit"
                            className="btn btn-dark w-100"
                            disabled={submitting}
                        >
                            {submitting ? "Creating account..." : "Verify & Create Account"}
                        </button>

                        <button
                            type="button"
                            className="btn btn-outline-secondary w-100 mt-2"
                            onClick={() => {
                                setStep(1);
                                setOtp("");
                                setError("");
                                setMessage("");
                            }}
                            disabled={submitting}
                        >
                            Back
                        </button>
                    </form>
                )}

                {message && (
                    <div className="alert alert-success mt-3 mb-0">
                        {message}
                    </div>
                )}

                <div className="text-center mt-4">
                    <span className="text-muted">Already registered? </span>
                    <Link to="/login" className="fw-semibold text-decoration-none">
                        Sign In
                    </Link>
                </div>
            </div>
        </div>
    );
}
