from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

# --- Auth Schemas ---
class UserLogin(BaseModel):
    username: str
    password: str

class UserCreate(BaseModel):
    username: str
    password: str
    email: Optional[str] = None

class UserResponse(BaseModel):
    id: int
    username: str
    email: Optional[str] = None

    class Config:
        from_attributes = True

# --- DNS Record Schemas ---
class DNSRecordCreate(BaseModel):
    name: str = Field(..., description="e.g. www.example.com. or sub.example.com.")
    type: str = Field(..., description="A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, CAA")
    value: str = Field(..., description="Value of the record, newline-separated for multiple values")
    ttl: Optional[int] = Field(300, description="Time to live in seconds")
    routing_policy: Optional[str] = Field("Simple", description="Simple, Weighted, Latency, Failover, etc.")
    weight: Optional[int] = Field(None, description="Weight for Weighted routing policy (0-255)")
    set_identifier: Optional[str] = Field(None, description="Set identifier to distinguish records with same name & type")
    alias: Optional[bool] = Field(False, description="Whether this is a Route53 alias record")
    alias_target: Optional[str] = Field(None, description="Target domain or endpoint for alias")

class DNSRecordUpdate(BaseModel):
    value: str
    ttl: Optional[int] = 300
    routing_policy: Optional[str] = "Simple"
    weight: Optional[int] = None
    set_identifier: Optional[str] = None
    alias: Optional[bool] = False
    alias_target: Optional[str] = None

class DNSRecordResponse(BaseModel):
    id: str
    hosted_zone_id: str
    name: str
    type: str
    value: str
    ttl: int
    routing_policy: str
    weight: Optional[int] = None
    set_identifier: Optional[str] = None
    alias: bool
    alias_target: Optional[str] = None

    class Config:
        from_attributes = True

# --- Hosted Zone Schemas ---
class HostedZoneCreate(BaseModel):
    name: str = Field(..., description="Domain name, e.g. example.com")
    type: Optional[str] = Field("Public", description="Public or Private")
    comment: Optional[str] = Field(None, description="Optional comment")

class HostedZoneUpdate(BaseModel):
    comment: Optional[str] = None

class HostedZoneResponse(BaseModel):
    id: str
    name: str
    type: str
    comment: Optional[str] = None
    record_count: int
    created_at: datetime

    class Config:
        from_attributes = True

class HostedZoneDetailResponse(BaseModel):
    zone: HostedZoneResponse
    records: List[DNSRecordResponse]

# --- BIND Import/Export Schemas ---
class BINDImportRequest(BaseModel):
    zone_text: str = Field(..., description="Raw text of the BIND zone file")

class BINDImportResponse(BaseModel):
    records_imported: int
    errors: List[str] = []
