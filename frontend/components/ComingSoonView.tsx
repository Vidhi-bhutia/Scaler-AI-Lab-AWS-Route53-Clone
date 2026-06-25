"use client";

import React from "react";

interface ComingSoonProps {
  tabName: string;
}

export default function ComingSoonView({ tabName }: ComingSoonProps) {
  const getTabTitle = (name: string) => {
    switch (name) {
      case "healthchecks": return "Health checks";
      case "trafficpolicies": return "Traffic policies";
      case "resolver": return "Resolver";
      case "profiles": return "Profiles";
      default: return name;
    }
  };

  const title = getTabTitle(tabName);

  return (
    <div className="aws-content-view">
      <div className="aws-breadcrumbs">
        <span>Route 53</span>
        <span>&gt;</span>
        <span className="active">{title}</span>
      </div>

      <div className="aws-page-header">
        <div className="aws-page-header-info">
          <h1 className="aws-page-title">{title}</h1>
          <p className="aws-page-subtitle">Configure steering, health rules, and endpoints for global traffic routing.</p>
        </div>
      </div>

      <div className="aws-workspace">
        <div className="aws-card">
          <div className="aws-card-header">
            <h2 className="aws-card-title">{title} Management</h2>
          </div>
          <div className="aws-card-content" style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "60px 40px", gap: "20px" }}>
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: "var(--aws-orange-primary)" }}>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            
            <div style={{ textAlign: "center" }}>
              <h3 style={{ fontSize: "18px", fontWeight: 700, marginBottom: "8px" }}>Feature Coming Soon</h3>
              <p style={{ color: "var(--aws-text-secondary)", fontSize: "14px", maxWidth: "400px", margin: "0 auto" }}>
                This section of the Route 53 console is not yet implemented. In the future, this is where you would manage your {title.toLowerCase()}.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}