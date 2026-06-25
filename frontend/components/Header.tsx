"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";

export default function Header() {
  const { user, logout } = useAuth();
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    const storedTheme = localStorage.getItem("r53_theme") as "light" | "dark" | null;
    const currentTheme = storedTheme || "dark";
    setTheme(currentTheme);
    if (currentTheme === "dark") {
      document.body.classList.add("dark");
    } else {
      document.body.classList.remove("dark");
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    localStorage.setItem("r53_theme", newTheme);
    if (newTheme === "dark") {
      document.body.classList.add("dark");
    } else {
      document.body.classList.remove("dark");
    }
  };

  return (
    <header className="aws-header">
      <div className="aws-header-left">
        <a href="#" className="aws-logo" onClick={(e) => e.preventDefault()}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ color: "#ec7211" }}>
            <rect x="2" y="2" width="20" height="8" rx="2" />
            <rect x="2" y="14" width="20" height="8" rx="2" />
            <line x1="6" y1="6" x2="6.01" y2="6" />
            <line x1="6" y1="18" x2="6.01" y2="18" />
          </svg>
          Amazon <span>Route 53</span>
        </a>
        
        <div className="aws-search-bar">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ color: "#aab7c4" }}>
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input type="text" placeholder="Search for services, features, marketplace products, and docs" readOnly />
        </div>
      </div>

      <div className="aws-header-right">
        {/* Theme Toggle Button */}
        <button 
          onClick={toggleTheme} 
          className="aws-header-btn" 
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          style={{ cursor: "pointer", background: "none", border: "none", color: "#ffffff", padding: "4px" }}
        >
          {theme === "dark" ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>

        <div className="aws-header-btn" style={{ cursor: "default" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </div>
        
        {user && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "13px", fontWeight: 600, color: "#ffffff" }}>
              {user.username} @ aws-mock
            </span>
            <button 
              className="aws-btn" 
              style={{ padding: "4px 8px", backgroundColor: "#353e4c", border: "1px solid #545b64", color: "#ffffff", fontSize: "12px", borderRadius: "2px", cursor: "pointer" }}
              onClick={logout}
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}