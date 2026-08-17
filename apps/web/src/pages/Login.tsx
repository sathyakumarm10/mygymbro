import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors([]);

    if (!email.trim() || !password) {
      setErrors(["Please enter your email and password."]);
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate("/");
    } catch (err) {
      setErrors([
        err instanceof Error && err.message.includes("401")
          ? "Invalid email or password."
          : "Unable to sign in. Please try again.",
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page auth-form-card">
      <header className="page-header">
        <h1>Welcome back</h1>
        <p className="page-subtitle">Sign in to continue your training.</p>
      </header>

      <Card>
        <form className="form-fields" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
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
            {submitting ? "Signing in..." : "Sign In"}
          </Button>
        </form>
      </Card>

      <p className="auth-switch">
        New to MyGymBro? <Link to="/signup">Create an account</Link>
      </p>
    </div>
  );
}