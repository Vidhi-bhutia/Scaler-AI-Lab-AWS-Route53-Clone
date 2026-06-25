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

interface DNSRecord {
  id: string;
  hosted_zone_id: string;
  name: string;
  type: string;
  value: string;
  ttl: number | null;
  routing_policy: string;
  weight: number | null;
  set_identifier: string | null;
  alias: boolean;
  alias_target: string | null;
}

interface DNSRecordsViewProps {
  zoneId: string;
  onBack: () => void;
}

export default function DNSRecordsView({ zoneId, onBack }: DNSRecordsViewProps) {
  const { apiFetch } = useAuth();
  const { showToast } = useToast();

  const [zone, setZone] = useState<HostedZone | null>(null);
  const [records, setRecords] = useState<DNSRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Selection states (supports multiple select for deletion)
  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([]);
  
  // Modals / Drawer toggles
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);

  // Form states
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Record Form state
  const [editingRecord, setEditingRecord] = useState<DNSRecord | null>(null);
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState("A");
  const [formValue, setFormValue] = useState("");
  const [formTTL, setFormTTL] = useState(300);
  const [formAlias, setFormAlias] = useState(false);
  const [formAliasTarget, setFormAliasTarget] = useState("");
  const [formRoutingPolicy, setFormRoutingPolicy] = useState("Simple");
  const [formWeight, setFormWeight] = useState<number>(0);
  const [formSetIdentifier, setFormSetIdentifier] = useState("");

  // BIND Import form state
  const [bindText, setBindText] = useState("");

  // Fetch Zone & Records
  const fetchData = async () => {
    setLoading(true);
    try {
      const zoneData = await apiFetch(`/hosted-zones/${zoneId}`);
      setZone(zoneData.zone);
      setRecords(zoneData.records);
      setSelectedRecordIds([]);
    } catch (e: any) {
      showToast("Error", e.message || "Failed to fetch DNS records", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [zoneId]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    if (!searchQuery) return records;
    const lowerQuery = searchQuery.toLowerCase();
    return records.filter(
      (r) =>
        r.name.toLowerCase().includes(lowerQuery) ||
        r.type.toLowerCase().includes(lowerQuery) ||
        r.value.toLowerCase().includes(lowerQuery) ||
        (r.routing_policy && r.routing_policy.toLowerCase().includes(lowerQuery))
    );
  }, [records, searchQuery]);

  // Pagination states
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  
  const paginatedRecords = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredRecords.slice(startIndex, startIndex + pageSize);
  }, [filteredRecords, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredRecords.length / pageSize) || 1;

  // Open creation drawer
  const openCreateDrawer = () => {
    setEditingRecord(null);
    setFormName("");
    setFormType("A");
    setFormValue("");
    setFormTTL(300);
    setFormAlias(false);
    setFormAliasTarget("");
    setFormRoutingPolicy("Simple");
    setFormWeight(0);
    setFormSetIdentifier("");
    setIsCreateOpen(true);
  };

  // Open edit drawer
  const openEditDrawer = () => {
    if (selectedRecordIds.length !== 1) return;
    const rec = records.find(r => r.id === selectedRecordIds[0]);
    if (!rec) return;
    
    // Check if it is a root NS or SOA
    if (zone && rec.name === zone.name && (rec.type === "NS" || rec.type === "SOA")) {
      // You can edit values, but Name and Type are locked
    }
    
    setEditingRecord(rec);
    // Strip zone name suffix from formName for display
    let dispName = rec.name;
    if (zone && dispName.endsWith("." + zone.name)) {
      dispName = dispName.substring(0, dispName.length - zone.name.length - 1);
    } else if (zone && dispName === zone.name) {
      dispName = "";
    }
    
    setFormName(dispName);
    setFormType(rec.type);
    setFormValue(rec.value);
    setFormTTL(rec.ttl ?? 300);
    setFormAlias(rec.alias);
    setFormAliasTarget(rec.alias_target || "");
    setFormRoutingPolicy(rec.routing_policy || "Simple");
    setFormWeight(rec.weight ?? 0);
    setFormSetIdentifier(rec.set_identifier || "");
    setIsEditOpen(true);
  };

  // Submit create or edit form
  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formAlias && !formValue.trim()) {
      showToast("Validation Error", "Record value is required when not alias.", "error");
      return;
    }
    if (formAlias && !formAliasTarget.trim()) {
      showToast("Validation Error", "Alias target is required.", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: formName,
        type: formType,
        value: formValue,
        ttl: formTTL,
        alias: formAlias,
        alias_target: formAliasTarget,
        routing_policy: formRoutingPolicy,
        weight: formRoutingPolicy === "Weighted" ? formWeight : null,
        set_identifier: formRoutingPolicy !== "Simple" ? formSetIdentifier : null
      };

      if (editingRecord) {
        // Update endpoint
        await apiFetch(`/hosted-zones/${zoneId}/records/${editingRecord.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        showToast("Success", "DNS record updated successfully.", "success");
        setIsEditOpen(false);
      } else {
        // Create endpoint
        await apiFetch(`/hosted-zones/${zoneId}/records`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast("Success", "DNS record created successfully.", "success");
        setIsCreateOpen(false);
      }
      fetchData();
    } catch (e: any) {
      showToast("Error", e.message || "Failed to save record", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedRecordIds.length === 0) return;
    setIsSubmitting(true);
    try {
      const result = await apiFetch(`/hosted-zones/${zoneId}/records/bulk-delete`, {
        method: "POST",
        body: JSON.stringify(selectedRecordIds),
      });
      
      if (result.failed_records && result.failed_records.length > 0) {
        showToast(
          "Partial Success", 
          `Deleted records. Failed items: ${result.failed_records.join(", ")}`, 
          "error"
        );
      } else {
        showToast("Success", "Selected records deleted successfully.", "success");
      }
      setIsBulkDeleteOpen(false);
      fetchData();
    } catch (e: any) {
      showToast("Error", e.message || "Failed to delete records", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Import BIND file
  const handleImportBIND = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bindText.trim()) return;
    
    setIsSubmitting(true);
    try {
      const result = await apiFetch(`/hosted-zones/${zoneId}/import-bind`, {
        method: "POST",
        body: JSON.stringify({ zone_text: bindText }),
      });
      
      showToast("Import Result", `Imported ${result.records_imported} records.`, "success");
      if (result.errors && result.errors.length > 0) {
        showToast("Warnings", `Warnings: ${result.errors.join("; ")}`, "info");
      }
      setIsImportOpen(false);
      setBindText("");
      fetchData();
    } catch (e: any) {
      showToast("Error", e.message || "Failed to import BIND file", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Export JSON
  const handleExportJSON = async () => {
    try {
      const data = await apiFetch(`/hosted-zones/${zoneId}/export-json`);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${zone?.name.replace(/\.$/, "")}.json`;
      a.click();
      showToast("Success", "Zone exported as JSON.", "success");
    } catch (e: any) {
      showToast("Export Failed", e.message || "Failed to export JSON", "error");
    }
  };

  // Export BIND
  const handleExportBIND = async () => {
    try {
      const data = await apiFetch(`/hosted-zones/${zoneId}/export-bind`);
      const blob = new Blob([data.content], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename;
      a.click();
      showToast("Success", "Zone exported as BIND zone file.", "success");
    } catch (e: any) {
      showToast("Export Failed", e.message || "Failed to export BIND", "error");
    }
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedRecordIds(paginatedRecords.map(r => r.id));
    } else {
      setSelectedRecordIds([]);
    }
  };

  const handleToggleSelectRecord = (id: string) => {
    setSelectedRecordIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="aws-content-view">
      <div className="aws-breadcrumbs">
        <span onClick={onBack} style={{ cursor: "pointer", color: "var(--aws-blue-link)" }}>Route 53</span>
        <span>&gt;</span>
        <span onClick={onBack} style={{ cursor: "pointer", color: "var(--aws-blue-link)" }}>Hosted zones</span>
        <span>&gt;</span>
        <span className="active">{zone?.name || "Loading..."}</span>
      </div>

      <div className="aws-page-header">
        <div className="aws-page-header-info">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button className="aws-btn" onClick={onBack} style={{ padding: "4px 8px" }}>
              &larr; Back
            </button>
            <h1 className="aws-page-title">{zone?.name || "Hosted Zone Details"}</h1>
          </div>
          <p className="aws-page-subtitle">Hosted zone ID: <code style={{ fontFamily: "monospace" }}>{zone?.id}</code> | Comment: {zone?.comment || "No comment"}</p>
        </div>
        <div className="aws-page-actions" style={{ display: "flex", gap: "8px" }}>
          <button className="aws-btn" onClick={handleExportJSON}>
            Export JSON
          </button>
          <button className="aws-btn" onClick={handleExportBIND}>
            Export BIND
          </button>
          <button className="aws-btn" onClick={() => setIsImportOpen(true)}>
            Import zone file
          </button>
          <button 
            className="aws-btn"
            disabled={selectedRecordIds.length === 0}
            onClick={() => setIsBulkDeleteOpen(true)}
          >
            Delete records
          </button>
          <button 
            className="aws-btn"
            disabled={selectedRecordIds.length !== 1}
            onClick={openEditDrawer}
          >
            Edit record
          </button>
          <button className="aws-btn aws-btn-orange" onClick={openCreateDrawer}>
            Create record
          </button>
        </div>
      </div>

      <div className="aws-workspace">
        <div className="aws-card">
          {/* Filters and Search */}
          <div className="aws-table-actions-bar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderBottom: "1px solid var(--aws-border-color)" }}>
            <div className="aws-table-filter" style={{ display: "flex", alignItems: "center", gap: "8px", width: "400px" }}>
              <input 
                type="text" 
                placeholder="Filter records by name, type or value"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                style={{ width: "100%", padding: "6px 10px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
              />
            </div>
            <button className="aws-btn" onClick={fetchData} title="Refresh records">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
            </button>
          </div>

          {/* DNS Records Grid/Table */}
          <div style={{ overflowX: "auto" }}>
            <table className="aws-table">
              <thead>
                <tr>
                  <th style={{ width: "40px", textAlign: "center" }}>
                    <input 
                      type="checkbox"
                      onChange={handleSelectAll}
                      checked={paginatedRecords.length > 0 && paginatedRecords.every(r => selectedRecordIds.includes(r.id))}
                    />
                  </th>
                  <th>Record name</th>
                  <th>Type</th>
                  <th>Routing policy</th>
                  <th>Alias</th>
                  <th>Value / Route traffic to</th>
                  <th>TTL (seconds)</th>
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
                        Loading records...
                      </div>
                    </td>
                  </tr>
                ) : paginatedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: "40px", color: "var(--aws-text-secondary)" }}>
                      No records found in this zone.
                    </td>
                  </tr>
                ) : (
                  paginatedRecords.map((rec) => (
                    <tr 
                      key={rec.id}
                      className={selectedRecordIds.includes(rec.id) ? "selected" : ""}
                      onClick={() => handleToggleSelectRecord(rec.id)}
                      style={{ cursor: "pointer" }}
                    >
                      <td style={{ textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={selectedRecordIds.includes(rec.id)}
                          onChange={() => handleToggleSelectRecord(rec.id)}
                        />
                      </td>
                      <td style={{ fontWeight: 600 }}>{rec.name}</td>
                      <td>
                        <span style={{ padding: "2px 6px", borderRadius: "3px", backgroundColor: "#353e4c", border: "1px solid #545b64", fontSize: "11px", fontWeight: "bold" }}>
                          {rec.type}
                        </span>
                      </td>
                      <td>
                        {rec.routing_policy}
                        {rec.routing_policy === "Weighted" && rec.weight !== null && ` (Weight: ${rec.weight})`}
                        {rec.set_identifier && ` [ID: ${rec.set_identifier}]`}
                      </td>
                      <td>{rec.alias ? "Yes" : "No"}</td>
                      <td style={{ whiteSpace: "pre-wrap", fontFamily: "monospace", fontSize: "12px", maxWidth: "350px", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {rec.alias ? `Alias to: ${rec.alias_target}` : rec.value}
                      </td>
                      <td>{rec.alias ? "-" : rec.ttl}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Table Pagination */}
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

      {/* Create / Edit Record Right Drawer */}
      {(isCreateOpen || isEditOpen) && (
        <div className="aws-drawer-overlay" onClick={() => { setIsCreateOpen(false); setIsEditOpen(false); }}>
          <div className="aws-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="aws-drawer-header">
              <h2 className="aws-drawer-title">{editingRecord ? "Edit record" : "Quick create record"}</h2>
              <button className="aws-close-btn" onClick={() => { setIsCreateOpen(false); setIsEditOpen(false); }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleSaveRecord} style={{ display: "flex", flexDirection: "column", height: "calc(100% - 60px)" }}>
              <div className="aws-drawer-body" style={{ flexGrow: 1, padding: "20px", overflowY: "auto" }}>
                
                {/* Record Name */}
                <div className="aws-form-group" style={{ marginBottom: "15px" }}>
                  <label className="aws-form-label">Record name</label>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <input 
                      type="text" 
                      placeholder="e.g. www"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      disabled={!!editingRecord} // Route53 locks name on edit
                      style={{ flexGrow: 1, padding: "6px 10px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
                    />
                    <span style={{ fontSize: "13px", color: "var(--aws-text-secondary)", whiteSpace: "nowrap" }}>
                      .{zone?.name}
                    </span>
                  </div>
                </div>

                {/* Record Type */}
                <div className="aws-form-group" style={{ marginBottom: "15px" }}>
                  <label className="aws-form-label">Record type</label>
                  <select 
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                    disabled={!!editingRecord} // Route53 locks type on edit
                    style={{ width: "100%", padding: "6px 10px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
                  >
                    <option value="A">A - Routes traffic to an IPv4 address</option>
                    <option value="AAAA">AAAA - Routes traffic to an IPv6 address</option>
                    <option value="CNAME">CNAME - Routes traffic to another domain name</option>
                    <option value="TXT">TXT - Text record containing informational quotes</option>
                    <option value="MX">MX - Routes mail servers</option>
                    <option value="NS">NS - Name servers for the zone</option>
                    <option value="SOA">SOA - Start of Authority record</option>
                    <option value="SRV">SRV - Service locator</option>
                    <option value="CAA">CAA - Certification Authority Authorization</option>
                  </select>
                </div>

                {/* Alias Toggle */}
                <div className="aws-form-group" style={{ marginBottom: "15px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <input 
                      type="checkbox"
                      id="alias-toggle"
                      checked={formAlias}
                      onChange={(e) => setFormAlias(e.target.checked)}
                    />
                    <label htmlFor="alias-toggle" className="aws-form-label" style={{ margin: 0, cursor: "pointer" }}>
                      Alias (Route traffic to AWS resources)
                    </label>
                  </div>
                </div>

                {/* Value or Alias Target */}
                {formAlias ? (
                  <div className="aws-form-group" style={{ marginBottom: "15px" }}>
                    <label className="aws-form-label">Alias target</label>
                    <input 
                      type="text" 
                      placeholder="e.g. s3-website-us-east-1.amazonaws.com"
                      value={formAliasTarget}
                      onChange={(e) => setFormAliasTarget(e.target.value)}
                      required={formAlias}
                      style={{ width: "100%", padding: "6px 10px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
                    />
                  </div>
                ) : (
                  <>
                    <div className="aws-form-group" style={{ marginBottom: "15px" }}>
                      <label className="aws-form-label">Value</label>
                      <textarea 
                        placeholder={formType === "TXT" ? '"google-site-verification=abc"' : "e.g. 192.0.2.1\n192.0.2.2"}
                        value={formValue}
                        onChange={(e) => setFormValue(e.target.value)}
                        required={!formAlias}
                        style={{ width: "100%", height: "100px", padding: "6px 10px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)", resize: "vertical", fontFamily: "monospace" }}
                      />
                      <small style={{ display: "block", marginTop: "4px", color: "var(--aws-text-secondary)" }}>
                        Enter multiple values on separate lines.
                      </small>
                    </div>

                    <div className="aws-form-group" style={{ marginBottom: "15px" }}>
                      <label className="aws-form-label">TTL (seconds)</label>
                      <input 
                        type="number"
                        value={formTTL}
                        onChange={(e) => setFormTTL(Number(e.target.value))}
                        required={!formAlias}
                        style={{ width: "100%", padding: "6px 10px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
                      />
                    </div>
                  </>
                )}

                {/* Routing Policy */}
                <div className="aws-form-group" style={{ marginBottom: "15px" }}>
                  <label className="aws-form-label">Routing policy</label>
                  <select 
                    value={formRoutingPolicy}
                    onChange={(e) => setFormRoutingPolicy(e.target.value)}
                    style={{ width: "100%", padding: "6px 10px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
                  >
                    <option value="Simple">Simple routing</option>
                    <option value="Weighted">Weighted</option>
                    <option value="Latency">Latency</option>
                    <option value="Failover">Failover</option>
                  </select>
                </div>

                {/* Weighted options */}
                {formRoutingPolicy === "Weighted" && (
                  <div className="aws-form-group" style={{ marginBottom: "15px" }}>
                    <label className="aws-form-label">Weight</label>
                    <input 
                      type="number" 
                      min="0"
                      max="255"
                      value={formWeight}
                      onChange={(e) => setFormWeight(Number(e.target.value))}
                      style={{ width: "100%", padding: "6px 10px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
                    />
                  </div>
                )}

                {/* Set Identifier for non-Simple policies */}
                {formRoutingPolicy !== "Simple" && (
                  <div className="aws-form-group" style={{ marginBottom: "15px" }}>
                    <label className="aws-form-label">Set identifier</label>
                    <input 
                      type="text" 
                      placeholder="e.g. us-east-server"
                      value={formSetIdentifier}
                      onChange={(e) => setFormSetIdentifier(e.target.value)}
                      required={formRoutingPolicy !== "Simple"}
                      style={{ width: "100%", padding: "6px 10px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)" }}
                    />
                  </div>
                )}
              </div>
              <div className="aws-drawer-footer" style={{ padding: "16px 20px", borderTop: "1px solid var(--aws-border-color)", display: "flex", justifyContent: "flex-end", gap: "10px", backgroundColor: "var(--aws-card-bg-subtle)" }}>
                <button 
                  type="button" 
                  className="aws-btn" 
                  onClick={() => { setIsCreateOpen(false); setIsEditOpen(false); }}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="aws-btn aws-btn-orange" 
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Saving..." : editingRecord ? "Save changes" : "Create records"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BIND Import Modal */}
      {isImportOpen && (
        <div className="aws-modal-overlay" onClick={() => setIsImportOpen(false)}>
          <div className="aws-modal" style={{ width: "650px" }} onClick={(e) => e.stopPropagation()}>
            <div className="aws-modal-header">
              <h2 className="aws-drawer-title">Import BIND zone file</h2>
              <button className="aws-close-btn" onClick={() => setIsImportOpen(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleImportBIND}>
              <div className="aws-modal-body" style={{ padding: "20px" }}>
                <p style={{ fontSize: "13px", color: "var(--aws-text-secondary)", marginBottom: "15px" }}>
                  Paste standard BIND zone file configuration. The imports will merge/overwrite records with matches, while skipping standard NS/SOA defaults of the root domain.
                </p>
                <div className="aws-form-group">
                  <label className="aws-form-label">Zone File Text</label>
                  <textarea 
                    value={bindText}
                    onChange={(e) => setBindText(e.target.value)}
                    placeholder={`$ORIGIN example.com.\n$TTL 3600\nwww  IN  A      192.0.2.5\nmail IN  CNAME  ghs.google.com.`}
                    required
                    style={{ width: "100%", height: "250px", padding: "8px 12px", fontSize: "13px", border: "1px solid var(--aws-border-color)", borderRadius: "2px", backgroundColor: "var(--aws-input-bg)", color: "var(--aws-text-primary)", resize: "vertical", fontFamily: "monospace" }}
                  />
                </div>
              </div>
              <div className="aws-modal-footer" style={{ padding: "16px 20px", borderTop: "1px solid var(--aws-border-color)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button 
                  type="button" 
                  className="aws-btn" 
                  onClick={() => setIsImportOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="aws-btn aws-btn-orange" 
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Importing..." : "Import"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Records Confirmation Modal */}
      {isBulkDeleteOpen && (
        <div className="aws-modal-overlay" onClick={() => setIsBulkDeleteOpen(false)}>
          <div className="aws-modal" onClick={(e) => e.stopPropagation()}>
            <div className="aws-modal-header">
              <h2 className="aws-drawer-title">Delete DNS records</h2>
              <button className="aws-close-btn" onClick={() => setIsBulkDeleteOpen(false)}>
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
                  <strong>Warning:</strong> Deleting DNS records is a permanent action. Root NS and SOA records cannot be deleted.
                </div>
              </div>
              <p style={{ fontSize: "14px", color: "var(--aws-text-primary)" }}>
                Are you sure you want to delete the <strong>{selectedRecordIds.length}</strong> selected record(s)?
              </p>
            </div>
            <div className="aws-modal-footer" style={{ padding: "16px 20px", borderTop: "1px solid var(--aws-border-color)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button 
                className="aws-btn" 
                onClick={() => setIsBulkDeleteOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button 
                className="aws-btn" 
                style={{ backgroundColor: "#d13212", borderColor: "#d13212", color: "#ffffff" }}
                onClick={handleBulkDelete}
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