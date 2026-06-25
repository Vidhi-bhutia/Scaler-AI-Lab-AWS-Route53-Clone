"use client";

import React from "react";

export type SidebarTab = 
  | "dashboard"
  | "hostedzones"
  | "healthchecks"
  | "trafficpolicies"
  | "resolver"
  | "profiles";

interface SidebarProps {
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
}

export default function Sidebar({ activeTab, onTabChange }: SidebarProps) {
  return (
    <aside className="aws-sidebar">
      {/* Route53 Title */}
      <div style={{ padding: "0 20px 15px 20px", borderBottom: "1px solid var(--aws-sidebar-border)", marginBottom: "15px" }}>
        <h3 style={{ fontSize: "16px", fontWeight: 700 }}>Route 53</h3>
      </div>

      <div className="aws-sidebar-section">
        <div className="aws-sidebar-section-title">DNS Management</div>
        <div 
          className={`aws-sidebar-link ${activeTab === "dashboard" ? "active" : ""}`}
          onClick={() => onTabChange("dashboard")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7" />
            <rect x="14" y="3" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" />
          </svg>
          Dashboard
        </div>
        <div 
          className={`aws-sidebar-link ${activeTab === "hostedzones" ? "active" : ""}`}
          onClick={() => onTabChange("hostedzones")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <ellipse cx="12" cy="5" rx="9" ry="3" />
            <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
            <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
          </svg>
          Hosted zones
        </div>
      </div>

      <div className="aws-sidebar-section">
        <div className="aws-sidebar-section-title">Global Traffic</div>
        <div 
          className={`aws-sidebar-link ${activeTab === "healthchecks" ? "active" : ""}`}
          onClick={() => onTabChange("healthchecks")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
          Health checks
        </div>
        <div 
          className={`aws-sidebar-link ${activeTab === "trafficpolicies" ? "active" : ""}`}
          onClick={() => onTabChange("trafficpolicies")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2" />
            <line x1="12" y1="2" x2="12" y2="22" />
            <line x1="12" y1="12" x2="22" y2="8.5" />
            <line x1="12" y1="12" x2="2" y2="8.5" />
          </svg>
          Traffic policies
        </div>
        <div 
          className={`aws-sidebar-link ${activeTab === "resolver" ? "active" : ""}`}
          onClick={() => onTabChange("resolver")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          Resolver
        </div>
        <div 
          className={`aws-sidebar-link ${activeTab === "profiles" ? "active" : ""}`}
          onClick={() => onTabChange("profiles")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          Profiles
        </div>
      </div>
    </aside>
  );
}