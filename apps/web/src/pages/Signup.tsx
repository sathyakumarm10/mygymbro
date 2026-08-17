import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

const STRONG_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;

export function Signup() {
  const navigate = useNavigate();
  const { signup } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): string[] => {
    const validationErrors: string[] = [];

    if (!email.trim()) {
      validationErrors.push("Please enter your email.");
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      validationErrors.push("Please enter a valid email address.");
    }

    if (password.length < 8) {
      validationErrors.push("Password must be at least 8 characters long.");
    } else if (!STRONG_PASSWORD_PATTERN.test(password)) {
      validationErrors.push("Password must include uppercase, lowercase, and a number.");
    }

    if (confirmPassword !== password) {
      validationErrors.push("Passwords do not match.");
    }

    return validationErrors;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors([]);

    const validationErrors = validate();
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      await signup({ email: email.trim().toLowerCase(), password });
      navigate("/");
    } catch (err) {
      setErrors([
        err instanceof Error && err.message.includes("409")
          ? "An account with this email already exists."
          : "Unable to create your account. Please try again.",
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page auth-form-card">
      <header className="page-header">
        <h1>Create your account</h1>
        <p className="page-subtitle">Start tracking your training with MyGymBro.</p>
      </header>

      <Card>
        <form className="form-fields" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="signup-email">Email</label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="signup-password">Password</label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <p className="field-hint">Use 8+ characters with uppercase, lowercase, and a number.</p>
          </div>

          <div className="field">
            <label htmlFor="signup-confirm-password">Confirm password</label>
            <input
              id="signup-confirm-password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </div>

          {errors.length > 0 && (
            <div className="form-errors" role="alert">
              {errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
            </div>
          )}

          <Button type="submit" disabled={submitting}>
            {submitting ? "Creating account..." : "Create Account"}
          </Button>
        </form>
      </Card>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </div>
  );
}