"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import Header from "@/components/Header";
import Sidebar, { SidebarTab } from "@/components/Sidebar";
import LoginView from "@/components/LoginView";
import DashboardView from "@/components/DashboardView";
import HostedZonesView from "@/components/HostedZonesView";
import DNSRecordsView from "@/components/DNSRecordsView";
import ComingSoonView from "@/components/ComingSoonView";

export default function Home() {
  const { token, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<SidebarTab>("dashboard");
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [isShortcutsHelpOpen, setIsShortcutsHelpOpen] = useState(false);

  // Global Keyboard Shortcuts
  useEffect(() => {
    if (!token) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" || 
        target.tagName === "TEXTAREA" || 
        target.isContentEditable
      ) {
        if (e.key === "Escape") {
          target.blur();
        }
        return;
      }

      const key = e.key.toLowerCase();

      if (e.key === "?") {
        e.preventDefault();
        setIsShortcutsHelpOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setIsShortcutsHelpOpen(false);
      } else if (e.key === "/") {
        e.preventDefault();
        const searchInput = document.querySelector(".aws-table-filter input") as HTMLInputElement;
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
      } else if (key === "c") {
        e.preventDefault();
        const createBtn = document.querySelector(".aws-page-actions button.aws-btn-orange") as HTMLButtonElement;
        if (createBtn) {
          createBtn.click();
        }
      } else if (key === "d") {
        setActiveTab("dashboard");
        setSelectedZoneId(null);
      } else if (key === "z") {
        setActiveTab("hostedzones");
        setSelectedZoneId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [token]);

  if (loading) {
    return (
      <div style={{ height: "100vh", backgroundColor: "#16191f", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", color: "#ffffff" }}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ animation: "spin 1s linear infinite", marginBottom: "15px", color: "#ec7211" }}>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a10 10 0 0 1 10 10" />
        </svg>
        <span style={{ fontSize: "14px", fontWeight: 600 }}>Loading AWS Console...</span>
        <style dangerouslySetInnerHTML={{__html: `@keyframes spin { to { transform: rotate(360deg); } }`}} />
      </div>
    );
  }

  if (!token) {
    return <LoginView />;
  }

  const renderWorkspace = () => {
    if (selectedZoneId) {
      return <DNSRecordsView zoneId={selectedZoneId} onBack={() => setSelectedZoneId(null)} />;
    }

    switch (activeTab) {
      case "dashboard":
        return <DashboardView onNavigate={(tab) => { setActiveTab(tab); setSelectedZoneId(null); }} />;
      case "hostedzones":
        return <HostedZonesView onSelectZone={(zoneId) => setSelectedZoneId(zoneId)} />;
      case "healthchecks":
      case "trafficpolicies":
      case "resolver":
      case "profiles":
        return <ComingSoonView tabName={activeTab} />;
      default:
        return <DashboardView onNavigate={(tab) => setActiveTab(tab)} />;
    }
  };

  return (
    <div className="aws-console-layout">
      <Header />
      <div className="aws-main-container">
        <Sidebar activeTab={selectedZoneId ? "hostedzones" : activeTab} onTabChange={(tab) => { setActiveTab(tab); setSelectedZoneId(null); }} />
        <main style={{ overflow: "hidden", height: "100%" }}>{renderWorkspace()}</main>
      </div>

      {isShortcutsHelpOpen && (
        <div className="aws-modal-overlay" onClick={() => setIsShortcutsHelpOpen(false)}>
          <div className="aws-modal" style={{ width: "450px" }} onClick={(e) => e.stopPropagation()}>
            <div className="aws-modal-header">
              <h2 className="aws-drawer-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ color: "var(--aws-orange-primary)" }}>
                  <circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                Keyboard Shortcuts Helper
              </h2>
              <button className="aws-close-btn" onClick={() => setIsShortcutsHelpOpen(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            <div className="aws-modal-body" style={{ padding: "20px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--aws-border-color)", paddingBottom: "8px" }}>
                  <span>Show shortcuts helper</span><span style={{ backgroundColor: "var(--aws-grey-light)", padding: "2px 6px", borderRadius: "4px", fontFamily: "monospace", fontSize: "12px", border: "1px solid var(--aws-border-dark)" }}>?</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--aws-border-color)", paddingBottom: "8px" }}>
                  <span>Focus Search filter</span><span style={{ backgroundColor: "var(--aws-grey-light)", padding: "2px 6px", borderRadius: "4px", fontFamily: "monospace", fontSize: "12px", border: "1px solid var(--aws-border-dark)" }}>/</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--aws-border-color)", paddingBottom: "8px" }}>
                  <span>Create Hosted Zone / Create Record</span><span style={{ backgroundColor: "var(--aws-grey-light)", padding: "2px 6px", borderRadius: "4px", fontFamily: "monospace", fontSize: "12px", border: "1px solid var(--aws-border-dark)" }}>c</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--aws-border-color)", paddingBottom: "8px" }}>
                  <span>Go to Dashboard</span><span style={{ backgroundColor: "var(--aws-grey-light)", padding: "2px 6px", borderRadius: "4px", fontFamily: "monospace", fontSize: "12px", border: "1px solid var(--aws-border-dark)" }}>d</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--aws-border-color)", paddingBottom: "8px" }}>
                  <span>Go to Hosted Zones</span><span style={{ backgroundColor: "var(--aws-grey-light)", padding: "2px 6px", borderRadius: "4px", fontFamily: "monospace", fontSize: "12px", border: "1px solid var(--aws-border-dark)" }}>z</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: "4px" }}>
                  <span>Close Drawer / Modal / helper</span><span style={{ backgroundColor: "var(--aws-grey-light)", padding: "2px 6px", borderRadius: "4px", fontFamily: "monospace", fontSize: "12px", border: "1px solid var(--aws-border-dark)" }}>Esc</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}