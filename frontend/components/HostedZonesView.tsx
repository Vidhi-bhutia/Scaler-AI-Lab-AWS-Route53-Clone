"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "./AuthProvider";
import { useToast } from "./Toast";

interface HostedZone {
  id: string;
  name: string;
  type: string;
  comment: string | null;
  record_count: number;
  created_at: string;
}

interface HostedZonesViewProps {
  onSelectZone: (zoneId: string) => void;
}

export default function HostedZonesView({ onSelectZone }: HostedZonesViewProps) {
  const { apiFetch } = useAuth();
  const { showToast } = useToast();
  
  const [zones, setZones] = useState<HostedZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Selection state
  const [selectedZone, setSelectedZone] = useState<HostedZone | null>(null);
  
  // Drawers / Modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  
  // Creation form state
  const [newZoneName, setNewZoneName] = useState("");
  const [newZoneType, setNewZoneType] = useState("Public");
  const [newZoneComment, setNewZoneComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pagination state
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const fetchZones = async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/hosted-zones");
      setZones(data);
    } catch (e: any) {
      showToast("Error", e.message || "Failed to fetch hosted zones", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();
  }, []);

  // Filtered zones based on search query
  const filteredZones = useMemo(() => {
    if (!searchQuery) return zones;
    const lowerQuery = searchQuery.toLowerCase();
    return zones.filter(
      (z) => 
        z.name.toLowerCase().includes(lowerQuery) ||
        (z.comment && z.comment.toLowerCase().includes(lowerQuery)) ||
        z.id.toLowerCase().includes(lowerQuery)
    );
  }, [zones, searchQuery]);

  // Paginated zones
  const paginatedZones = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredZones.slice(startIndex, startIndex + pageSize);
  }, [filteredZones, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredZones.length / pageSize) || 1;

  // Handle creation
  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName.trim()) {
      showToast("Validation Error", "Domain name is required", "error");
      return;
    }
    
    setIsSubmitting(true);
    try {
      const created = await apiFetch("/hosted-zones", {
        method: "POST",
        body: JSON.stringify({
          name: newZoneName,
          type: newZoneType,
          comment: newZoneComment,
        }),
      });
      showToast("Success", `Hosted zone ${created.name} successfully created.`, "success");
      setIsCreateOpen(false);
      // Reset form
      setNewZoneName("");
      setNewZoneComment("");
      setNewZoneType("Public");
      fetchZones();
    } catch (e: any) {
      showToast("Error", e.message || "Failed to create hosted zone", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle deletion
  const handleDeleteZone = async () => {
    if (!selectedZone) return;
    
    setIsSubmitting(true);
    try {
      await apiFetch(`/hosted-zones/${selectedZone.id}`, {
        method: "DELETE",
      });
      showToast("Success", `Hosted zone ${selectedZone.name} deleted successfully.`, "success");
      setIsDeleteOpen(false);
      setSelectedZone(null);
      fetchZones();
    } catch (e: any) {
      showToast("Error", e.message || "Failed to delete hosted zone", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="aws-content-view">
      <div className="aws-breadcrumbs">
        <span>Route 53</span>
        <span>&gt;</span>
        <span className="active">Hosted zones</span>
      </div>

      <div className="aws-page-header">
        <div className="aws-page-header-info">
          <h1 className="aws-page-title">Hosted zones ({filteredZones.length})</h1>
          <p className="aws-page-subtitle">A hosted zone is a container for records, which define how you want to route traffic for a domain.</p>
        </div>
        <div className="aws-page-actions">
          <button 
            className="aws-btn" 
            disabled={!selectedZone}
            onClick={() => setIsDeleteOpen(true)}
            style={{ marginRight: "10px" }}
          >
            Delete hosted zone
          </button>
          <button className="aws-btn aws-btn-orange" onClick={() => setIsCreateOpen(true)}>
            Create hosted zone
          </button>
        </div>
      </div>

      <div className="aws-workspace">
        <div className="aws-card">
          {/* Filter / Search Actions */}
          <div className="aws-table-actions-bar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderBottom: "1px solid var(--aws-border-color)" }}>
            <div className="aws-table-filter" style={{ display: "flex", alignItems: "center", gap: "8px", width: "400px" }}>
              <input 
                type="text" 
                placeholder="Filter hosted zones by domain name or comment"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                style={{ width: "100%", padding: "6px 10px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
              />
            </div>
            <button className="aws-btn" onClick={fetchZones} title="Refresh hosted zones">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
            </button>
          </div>

          {/* Table Container */}
          <div style={{ overflowX: "auto" }}>
            <table className="aws-table">
              <thead>
                <tr>
                  <th style={{ width: "40px", textAlign: "center" }}></th>
                  <th>Hosted zone name</th>
                  <th>Hosted zone ID</th>
                  <th>Type</th>
                  <th>Record count</th>
                  <th>Comment</th>
                  <th>Created date</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: "40px" }}>
                      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "8px" }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ animation: "spin 1s linear infinite", color: "var(--aws-orange-primary)" }}>
                          <circle cx="12" cy="12" r="10" />
                          <path d="M12 2a10 10 0 0 1 10 10" />
                        </svg>
                        Loading hosted zones...
                      </div>
                    </td>
                  </tr>
                ) : paginatedZones.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: "40px", color: "var(--aws-text-secondary)" }}>
                      No hosted zones found.
                    </td>
                  </tr>
                ) : (
                  paginatedZones.map((zone) => (
                    <tr 
                      key={zone.id} 
                      className={selectedZone?.id === zone.id ? "selected" : ""}
                      onClick={() => setSelectedZone(zone)}
                      style={{ cursor: "pointer" }}
                    >
                      <td style={{ textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={selectedZone?.id === zone.id}
                          onChange={() => {
                            if (selectedZone?.id === zone.id) {
                              setSelectedZone(null);
                            } else {
                              setSelectedZone(zone);
                            }
                          }}
                        />
                      </td>
                      <td>
                        <a 
                          href="#" 
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onSelectZone(zone.id);
                          }}
                          style={{ color: "var(--aws-blue-link)", textDecoration: "none", fontWeight: 600 }}
                        >
                          {zone.name}
                        </a>
                      </td>
                      <td style={{ fontFamily: "monospace", fontSize: "12px" }}>{zone.id}</td>
                      <td>{zone.type}</td>
                      <td>{zone.record_count}</td>
                      <td style={{ color: zone.comment ? "var(--aws-text-primary)" : "var(--aws-text-secondary)" }}>
                        {zone.comment || "-"}
                      </td>
                      <td>{new Date(zone.created_at).toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Table Pagination Bar */}
          <div className="aws-table-pagination" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderTop: "1px solid var(--aws-border-color)", fontSize: "13px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span>Items per page:</span>
              <select 
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                style={{ padding: "4px 8px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span>Page {currentPage} of {totalPages}</span>
              <div style={{ display: "flex", gap: "6px" }}>
                <button 
                  className="aws-btn" 
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => prev - 1)}
                  style={{ padding: "4px 8px" }}
                >
                  &lt;
                </button>
                <button 
                  className="aws-btn" 
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => prev + 1)}
                  style={{ padding: "4px 8px" }}
                >
                  &gt;
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* --- DRAWERS & MODALS --- */}

      {/* Create Hosted Zone Right Drawer */}
      {isCreateOpen && (
        <div className="aws-drawer-overlay" onClick={() => setIsCreateOpen(false)}>
          <div className="aws-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="aws-drawer-header">
              <h2 className="aws-drawer-title">Create hosted zone</h2>
              <button className="aws-close-btn" onClick={() => setIsCreateOpen(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleCreateZone} style={{ display: "flex", flexDirection: "column", height: "calc(100% - 60px)" }}>
              <div className="aws-drawer-body" style={{ flexGrow: 1, padding: "20px", overflowY: "auto" }}>
                <div className="aws-form-group" style={{ marginBottom: "20px" }}>
                  <label className="aws-form-label">Domain name</label>
                  <input 
                    type="text" 
                    placeholder="e.g. example.com"
                    value={newZoneName}
                    onChange={(e) => setNewZoneName(e.target.value)}
                    required
                    style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
                  />
                  <small style={{ display: "block", marginTop: "4px", color: "var(--aws-text-secondary)" }}>
                    Enter the domain name that you want to route traffic for.
                  </small>
                </div>

                <div className="aws-form-group" style={{ marginBottom: "20px" }}>
                  <label className="aws-form-label">Comment</label>
                  <textarea 
                    placeholder="e.g. My primary domain"
                    value={newZoneComment}
                    onChange={(e) => setNewZoneComment(e.target.value)}
                    style={{ width: "100%", height: "80px", padding: "8px 12px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)", resize: "vertical" }}
                  />
                </div>

                <div className="aws-form-group" style={{ marginBottom: "20px" }}>
                  <label className="aws-form-label">Type</label>
                  <select 
                    value={newZoneType}
                    onChange={(e) => setNewZoneType(e.target.value)}
                    style={{ width: "100%", padding: "8px 12px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
                  >
                    <option value="Public">Public hosted zone</option>
                    <option value="Private">Private hosted zone</option>
                  </select>
                  <small style={{ display: "block", marginTop: "4px", color: "var(--aws-text-secondary)" }}>
                    A public hosted zone routes internet traffic. A private hosted zone routes traffic within a VPC.
                  </small>
                </div>
              </div>
              <div className="aws-drawer-footer" style={{ padding: "16px 20px", borderTop: "1px solid var(--aws-border-color)", display: "flex", justifyContent: "flex-end", gap: "10px", backgroundColor: "var(--aws-card-bg-subtle)" }}>
                <button 
                  type="button" 
                  className="aws-btn" 
                  onClick={() => setIsCreateOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="aws-btn aws-btn-orange" 
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Creating..." : "Create hosted zone"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Hosted Zone Modal Dialog */}
      {isDeleteOpen && selectedZone && (
        <div className="aws-modal-overlay" onClick={() => setIsDeleteOpen(false)}>
          <div className="aws-modal" onClick={(e) => e.stopPropagation()}>
            <div className="aws-modal-header">
              <h2 className="aws-drawer-title">Delete hosted zone: {selectedZone.name}</h2>
              <button className="aws-close-btn" onClick={() => setIsDeleteOpen(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="aws-modal-body" style={{ padding: "20px" }}>
              <div style={{ display: "flex", gap: "12px", padding: "12px", border: "1px solid #d13212", backgroundColor: "#fdf3f2", color: "#d13212", borderRadius: "2px", marginBottom: "15px", fontSize: "13px" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ flexShrink: 0 }}>
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <div>
                  <strong>Warning:</strong> Deleting a hosted zone is a permanent action that cannot be undone. 
                  All DNS records inside this zone (except the default SOA and NS records) will be deleted as well, causing DNS routing to stop.
                </div>
              </div>
              <p style={{ fontSize: "14px", color: "var(--aws-text-primary)", marginBottom: "10px" }}>
                Are you sure you want to delete the hosted zone <strong>{selectedZone.name}</strong> ({selectedZone.id})?
              </p>
            </div>
            <div className="aws-modal-footer" style={{ padding: "16px 20px", borderTop: "1px solid var(--aws-border-color)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button 
                className="aws-btn" 
                onClick={() => setIsDeleteOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button 
                className="aws-btn" 
                style={{ backgroundColor: "#d13212", borderColor: "#d13212", color: "#ffffff" }}
                onClick={handleDeleteZone}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Deleting..." : "Confirm delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}