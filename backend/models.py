import datetime
from sqlalchemy import Column, String, Integer, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    password_hash = Column(String)
    email = Column(String, nullable=True)

class HostedZone(Base):
    __tablename__ = "hosted_zones"
    
    id = Column(String, primary_key=True, index=True) # Format like Z0123456789ABCDEF
    name = Column(String, index=True) # Domain name, e.g. example.com. (often ends with dot)
    type = Column(String, default="Public") # Public or Private
    comment = Column(String, nullable=True)
    record_count = Column(Integer, default=2)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    records = relationship("DNSRecord", back_populates="hosted_zone", cascade="all, delete-orphan")

class DNSRecord(Base):
    __tablename__ = "dns_records"
    
    id = Column(String, primary_key=True, index=True) # UUID or similar
    hosted_zone_id = Column(String, ForeignKey("hosted_zones.id", ondelete="CASCADE"), nullable=False)
    name = Column(String, index=True) # Name, e.g., www.example.com.
    type = Column(String, index=True) # A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, CAA
    value = Column(String) # Raw record value(s), separate lines for multiple targets
    ttl = Column(Integer, default=300)
    routing_policy = Column(String, default="Simple") # Simple, Weighted, Latency, Failover, Geolocation, Geoproximity, Multivalue answer
    weight = Column(Integer, nullable=True) # For Weighted policy
    set_identifier = Column(String, nullable=True) # Set Identifier to distinguish record sets of same name/type
    alias = Column(Boolean, default=False)
    alias_target = Column(String, nullable=True) # Route53 alias target
    
    hosted_zone = relationship("HostedZone", back_populates="records")
