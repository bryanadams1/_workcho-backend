
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";

export default function ForgotPassword() {
    const navigate = useNavigate();

    const [step, setStep] = useState(1);
    const [employeeId, setEmployeeId] = useState("");
    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    async function handleRequestOtp(event) {
        event.preventDefault();

        if (submitting) return;

        setError("");
        setMessage("");
        setSubmitting(true);

        try {
            const response = await apiRequest(
                "/auth/password-reset/request-otp",
                {
                    method: "POST",
                    body: JSON.stringify({
                        employeeId: employeeId.trim(),
                        email: email.trim()
                    })
                }
            );

            setMessage(
                typeof response === "string"
                    ? response
                    : "If the details are eligible, a password reset code has been sent."
            );

            setStep(2);
        } catch (err) {
            setError(err.message || "Could not request a reset code.");
        } finally {
            setSubmitting(false);
        }
    }

    async function handleResetPassword(event) {
        event.preventDefault();

        if (submitting) return;

        if (!/^\d{6}$/.test(otp)) {
            setError("Enter the six-digit verification code.");
            return;
        }

        if (newPassword.length < 12 || newPassword.length > 72) {
            setError("Your password must be between 12 and 72 characters.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("Your passwords do not match.");
            return;
        }

        setError("");
        setMessage("");
        setSubmitting(true);

        try {
            await apiRequest("/auth/password-reset/verify-otp", {
                method: "POST",
                body: JSON.stringify({
                    employeeId: employeeId.trim(),
                    email: email.trim(),
                    otp,
                    newPassword
                })
            });

            setMessage("Password reset successfully. Redirecting to login...");

            setTimeout(() => {
                navigate("/login", { replace: true });
            }, 1500);

        } catch (err) {
            setError(err.message || "Password reset failed. Please try again.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="container-fluid min-vh-100 d-flex align-items-center justify-content-center bg-light py-4">
            <div
                className="card shadow border-0 p-4"
                style={{ maxWidth: "450px", width: "100%" }}
            >
                <div className="text-center mb-4">
                    <h2 className="fw-bold">WorkCho</h2>
                    <h5 className="mt-3">Forgot Password?</h5>

                    <p className="text-muted small">
                        {step === 1
                            ? "Enter your employee details to request a reset code."
                            : "Enter your reset code and choose a new password."}
                    </p>
                </div>

                {step === 1 ? (
                    <form onSubmit={handleRequestOtp}>
                        <div className="mb-3">
                            <label className="form-label">Employee ID</label>

                            <input
                                type="text"
                                className="form-control"
                                value={employeeId}
                                onChange={(e) => setEmployeeId(e.target.value)}
                                placeholder="Enter your Employee ID"
                                autoComplete="username"
                                disabled={submitting}
                                required
                            />
                        </div>

                        <div className="mb-3">
                            <label className="form-label">
                                Company Email
                            </label>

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
                            <div className="alert alert-danger">
                                {error}
                            </div>
                        )}

                        {message && (
                            <div className="alert alert-info">
                                {message}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="btn btn-dark w-100"
                            disabled={submitting}
                        >
                            {submitting ? "Sending code..." : "Send Reset Code"}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleResetPassword}>
                        <div className="mb-3">
                            <label className="form-label">
                                Verification Code
                            </label>

                            <input
                                type="text"
                                className="form-control text-center"
                                value={otp}
                                onChange={(e) =>
                                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                                }
                                placeholder="000000"
                                inputMode="numeric"
                                maxLength={6}
                                autoComplete="one-time-code"
                                disabled={submitting}
                                required
                            />
                        </div>

                        <div className="mb-3">
                            <label className="form-label">New Password</label>

                            <input
                                type="password"
                                className="form-control"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="At least 12 characters"
                                autoComplete="new-password"
                                disabled={submitting}
                                required
                            />
                        </div>

                        <div className="mb-3">
                            <label className="form-label">
                                Confirm New Password
                            </label>

                            <input
                                type="password"
                                className="form-control"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="Enter your new password again"
                                autoComplete="new-password"
                                disabled={submitting}
                                required
                            />
                        </div>

                        {error && (
                            <div className="alert alert-danger">
                                {error}
                            </div>
                        )}

                        {message && (
                            <div className="alert alert-success">
                                {message}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="btn btn-dark w-100"
                            disabled={submitting}
                        >
                            {submitting ? "Resetting password..." : "Reset Password"}
                        </button>

                        <button
                            type="button"
                            className="btn btn-outline-secondary w-100 mt-2"
                            onClick={() => {
                                setStep(1);
                                setOtp("");
                                setNewPassword("");
                                setConfirmPassword("");
                                setError("");
                                setMessage("");
                            }}
                            disabled={submitting}
                        >
                            Back
                        </button>
                    </form>
                )}

                <div className="text-center mt-4">
                    <Link
                        to="/login"
                        className="text-decoration-none fw-semibold"
                    >
                        Back to Sign In
                    </Link>
                </div>
            </div>
        </div>
    );
}
