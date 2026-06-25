"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";

interface DashboardViewProps {
  onNavigate: (tab: "hostedzones" | "healthchecks" | "resolver" | "trafficpolicies") => void;
}

export default function DashboardView({ onNavigate }: DashboardViewProps) {
  const { apiFetch } = useAuth();
  const [hostedZoneCount, setHostedZoneCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const zones = await apiFetch("/hosted-zones");
        setHostedZoneCount(zones.length);
      } catch (e) {
        console.error("Failed to fetch dashboard stats", e);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, [apiFetch]);

  return (
    <div className="aws-content-view">
      <div className="aws-breadcrumbs">
        <span>Route 53</span>
        <span>&gt;</span>
        <span className="active">Dashboard</span>
      </div>

      <div className="aws-page-header">
        <div className="aws-page-header-info">
          <h1 className="aws-page-title">Route 53 Dashboard</h1>
          <p className="aws-page-subtitle">Highly available and scalable Domain Name System (DNS) service.</p>
        </div>
        <div className="aws-page-actions">
          <button className="aws-btn aws-btn-orange" onClick={() => onNavigate("hostedzones")}>
            Create hosted zone
          </button>
        </div>
      </div>

      <div className="aws-workspace">
        {/* Info box */}
        <div className="aws-info-box" style={{ display: "flex", gap: "12px", padding: "16px", backgroundColor: "#0c324c", border: "1px solid #00a1c9", borderRadius: "2px", marginBottom: "20px" }}>
          <div className="aws-info-box-icon" style={{ color: "#00a1c9" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
          </div>
          <div className="aws-info-box-content">
            <h4 style={{ fontSize: "14px", fontWeight: 700, margin: "0 0 6px 0", color: "#ffffff" }}>Welcome to the Amazon Route 53 Management Console Clone</h4>
            <p style={{ fontSize: "13px", color: "#aab7c4", margin: 0 }}>
              Route 53 is a Domain Name System (DNS) service. You can use it to register domain names, route internet traffic to the resources for your domain, and check the health of your resources.
            </p>
          </div>
        </div>

        {/* DNS Management Resources Grid */}
        <div className="aws-card">
          <div className="aws-card-header">
            <h2 className="aws-card-title">DNS Management Resources</h2>
          </div>
          <div className="aws-card-content" style={{ padding: "20px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "20px" }}>
              
              {/* Hosted Zones Counter Card */}
              <div style={{ padding: "15px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-card-bg-subtle)" }}>
                <div style={{ fontSize: "12px", color: "var(--aws-text-secondary)", fontWeight: 700, textTransform: "uppercase", marginBottom: "8px" }}>Hosted Zones</div>
                {loading ? (
                  <div style={{ height: "40px", display: "flex", alignItems: "center" }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ animation: "spin 1s linear infinite", color: "var(--aws-orange-primary)" }}>
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 2a10 10 0 0 1 10 10" />
                    </svg>
                    <style dangerouslySetInnerHTML={{__html: `@keyframes spin { to { transform: rotate(360deg); } }`}} />
                  </div>
                ) : (
                  <div style={{ fontSize: "32px", fontWeight: 300, color: "var(--aws-text-primary)", marginBottom: "12px" }}>
                    {hostedZoneCount ?? 0}
                  </div>
                )}
                <a href="#" onClick={(e) => { e.preventDefault(); onNavigate("hostedzones"); }} style={{ fontSize: "13px", color: "var(--aws-blue-link)", textDecoration: "none", fontWeight: 600 }}>
                  Manage hosted zones &gt;
                </a>
              </div>

              {/* Health Checks Counter Card (Mocked) */}
              <div style={{ padding: "15px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-card-bg-subtle)" }}>
                <div style={{ fontSize: "12px", color: "var(--aws-text-secondary)", fontWeight: 700, textTransform: "uppercase", marginBottom: "8px" }}>Health Checks</div>
                <div style={{ fontSize: "32px", fontWeight: 300, color: "var(--aws-text-primary)", marginBottom: "12px" }}>0</div>
                <a href="#" onClick={(e) => { e.preventDefault(); onNavigate("healthchecks"); }} style={{ fontSize: "13px", color: "var(--aws-blue-link)", textDecoration: "none", fontWeight: 600 }}>
                  Manage health checks &gt;
                </a>
              </div>

              {/* Traffic Policies Counter Card (Mocked) */}
              <div style={{ padding: "15px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-card-bg-subtle)" }}>
                <div style={{ fontSize: "12px", color: "var(--aws-text-secondary)", fontWeight: 700, textTransform: "uppercase", marginBottom: "8px" }}>Traffic Policies</div>
                <div style={{ fontSize: "32px", fontWeight: 300, color: "var(--aws-text-primary)", marginBottom: "12px" }}>0</div>
                <a href="#" onClick={(e) => { e.preventDefault(); onNavigate("trafficpolicies"); }} style={{ fontSize: "13px", color: "var(--aws-blue-link)", textDecoration: "none", fontWeight: 600 }}>
                  Manage traffic policies &gt;
                </a>
              </div>

              {/* Resolver Rules Counter Card (Mocked) */}
              <div style={{ padding: "15px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-card-bg-subtle)" }}>
                <div style={{ fontSize: "12px", color: "var(--aws-text-secondary)", fontWeight: 700, textTransform: "uppercase", marginBottom: "8px" }}>Resolver Rules</div>
                <div style={{ fontSize: "32px", fontWeight: 300, color: "var(--aws-text-primary)", marginBottom: "12px" }}>0</div>
                <a href="#" onClick={(e) => { e.preventDefault(); onNavigate("resolver"); }} style={{ fontSize: "13px", color: "var(--aws-blue-link)", textDecoration: "none", fontWeight: 600 }}>
                  Manage resolver rules &gt;
                </a>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}