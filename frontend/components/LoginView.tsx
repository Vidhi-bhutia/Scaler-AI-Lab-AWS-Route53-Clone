"use client";

import React, { useState } from "react";
import { useAuth } from "./AuthProvider";

export default function LoginView() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const success = await login(username, password);
      if (!success) {
        setError("Invalid username or password. Ensure the backend server is running and seeded.");
      }
    } catch (e: any) {
      setError(e.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="aws-login-page">
      <div className="aws-login-card">
        <div className="aws-login-logo">
          <svg 
            width="32" 
            height="32" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="currentColor" 
            strokeWidth="2.5" 
            style={{ color: "#ec7211", marginRight: "8px", verticalAlign: "middle" }}
          >
            <rect x="2" y="2" width="20" height="8" rx="2" />
            <rect x="2" y="14" width="20" height="8" rx="2" />
            <line x1="6" y1="6" x2="6.01" y2="6" />
            <line x1="6" y1="18" x2="6.01" y2="18" />
          </svg>
          aws<span> console</span>
        </div>

        <h2 style={{ fontSize: "20px", fontWeight: 700, marginBottom: "20px", textAlign: "center", color: "var(--aws-text-primary)" }}>
          Sign In
        </h2>

        {error && <div className="aws-login-error" style={{ padding: "12px", border: "1px solid #d13212", backgroundColor: "#fdf3f2", color: "#d13212", fontSize: "13px", borderRadius: "2px", marginBottom: "15px" }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="aws-form-group" style={{ marginBottom: "15px" }}>
            <label className="aws-form-label" style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px", color: "var(--aws-text-primary)" }}>Username</label>
            <input
              type="text"
              className="aws-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. admin"
              required
              disabled={loading}
              style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
            />
          </div>

          <div className="aws-form-group" style={{ marginBottom: "20px" }}>
            <label className="aws-form-label" style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "6px", color: "var(--aws-text-primary)" }}>Password</label>
            <input
              type="password"
              className="aws-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="e.g. password123"
              required
              disabled={loading}
              style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
            />
          </div>

          <button 
            type="submit" 
            className="aws-btn aws-btn-orange" 
            disabled={loading}
            style={{ width: "100%", padding: "10px", fontSize: "14px", fontWeight: 700, borderRadius: "2px", cursor: "pointer" }}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div style={{ marginTop: "20px", padding: "12px", border: "1px solid #7c8893", backgroundColor: "var(--aws-grey-light)", borderRadius: "2px", fontSize: "12px", color: "var(--aws-text-secondary)" }}>
          <strong style={{ display: "block", marginBottom: "4px", color: "var(--aws-text-primary)" }}>Demo Credentials:</strong>
          Username: <code style={{ fontFamily: "monospace", fontWeight: "bold" }}>admin</code><br />
          Password: <code style={{ fontFamily: "monospace", fontWeight: "bold" }}>password123</code>
        </div>
      </div>
    </div>
  );
}