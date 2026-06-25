import random
import uuid
import datetime
from fastapi import FastAPI, Depends, HTTPException, status, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional

import models
import schemas
from database import engine, get_db, Base
from auth import hash_password, verify_password, create_session_token, get_current_user
from bind_parser import parse_bind_zone, export_to_bind

app = FastAPI(title="AWS Route53 Clone API")

@app.on_event("startup")
def startup_db_setup():
    from seed import seed_db
    try:
        seed_db()
        print("Startup database check and seeding completed successfully.")
    except Exception as e:
        print(f"Error checking/seeding database at startup: {e}")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In development, allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def generate_zone_id() -> str:
    """Generates an AWS Route53 style hosted zone ID, e.g., Z029837482ASDF"""
    chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    return "Z" + "".join(random.choice(chars) for _ in range(14))

def normalize_zone_name(name: str) -> str:
    """Ensures zone name ends with a dot"""
    name = name.strip()
    if not name.endswith('.'):
        name += '.'
    return name

def normalize_record_name(name: str, zone_name: str) -> str:
    """Normalizes record name to be fully qualified, e.g. www.example.com."""
    name = name.strip()
    zone_name = normalize_zone_name(zone_name)
    
    if not name or name == "@":
        return zone_name
        
    zone_no_dot = zone_name.rstrip('.')
    name_no_dot = name.rstrip('.')
    
    if name_no_dot == zone_no_dot:
        return zone_name
        
    if not name.endswith('.'):
        name = f"{name}."
        
    if not name.endswith(f".{zone_name}"):
        name = f"{name_no_dot}.{zone_name}"
        
    return name

def update_zone_record_count(db: Session, zone_id: str):
    """Calculates and updates the record count for a hosted zone"""
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if zone:
        count = db.query(models.DNSRecord).filter(models.DNSRecord.hosted_zone_id == zone_id).count()
        zone.record_count = count
        db.commit()

# --- AUTH ROUTES ---

@app.post("/auth/register", response_model=schemas.UserResponse)
def register(user_data: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.username == user_data.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    new_user = models.User(
        username=user_data.username,
        password_hash=hash_password(user_data.password),
        email=user_data.email
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@app.post("/auth/login")
def login(login_data: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == login_data.username).first()
    if not user or not verify_password(login_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Incorrect username or password"
        )
    
    token = create_session_token(user.username)
    return {
        "access_token": token,
        "token_type": "bearer",
        "username": user.username,
        "email": user.email
    }

@app.get("/auth/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(get_current_user)):
    return current_user


# --- HOSTED ZONES ROUTES ---

@app.get("/hosted-zones", response_model=List[schemas.HostedZoneResponse])
def list_hosted_zones(
    search: Optional[str] = Query(None, description="Search hosted zones by domain name"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    query = db.query(models.HostedZone)
    if search:
        query = query.filter(models.HostedZone.name.like(f"%{search}%"))
    return query.order_by(models.HostedZone.created_at.desc()).all()

@app.post("/hosted-zones", response_model=schemas.HostedZoneResponse)
def create_hosted_zone(
    zone_data: schemas.HostedZoneCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    normalized_name = normalize_zone_name(zone_data.name)
    
    # Check if zone name already exists
    existing = db.query(models.HostedZone).filter(models.HostedZone.name == normalized_name).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Hosted zone '{normalized_name}' already exists.")
        
    zone_id = generate_zone_id()
    new_zone = models.HostedZone(
        id=zone_id,
        name=normalized_name,
        type=zone_data.type or "Public",
        comment=zone_data.comment,
        record_count=2, # Starting with NS and SOA
        created_at=datetime.datetime.utcnow()
    )
    db.add(new_zone)
    db.flush() # Flush to lock the ID
    
    # 1. Create Default NS Record (4 Nameservers)
    ns_num = random.randint(100, 2000)
    awsdns_domain = random.choice([".net.", ".org.", ".com.", ".co.uk."])
    ns_values = [
        f"ns-{ns_num}.awsdns-{random.randint(10, 99)}{awsdns_domain}",
        f"ns-{ns_num + 1}.awsdns-{random.randint(10, 99)}{awsdns_domain}",
        f"ns-{ns_num + 2}.awsdns-{random.randint(10, 99)}{awsdns_domain}",
        f"ns-{ns_num + 3}.awsdns-{random.randint(10, 99)}{awsdns_domain}"
    ]
    ns_rec = models.DNSRecord(
        id=str(uuid.uuid4()),
        hosted_zone_id=new_zone.id,
        name=new_zone.name,
        type="NS",
        value="\n".join(ns_values),
        ttl=172800,
        routing_policy="Simple",
        alias=False
    )
    
    # 2. Create Default SOA Record
    soa_val = f"{ns_values[0]} awsdns-hostmaster.amazon.com. 1 7200 900 1209600 86400"
    soa_rec = models.DNSRecord(
        id=str(uuid.uuid4()),
        hosted_zone_id=new_zone.id,
        name=new_zone.name,
        type="SOA",
        value=soa_val,
        ttl=900,
        routing_policy="Simple",
        alias=False
    )
    
    db.add(ns_rec)
    db.add(soa_rec)
    db.commit()
    db.refresh(new_zone)
    return new_zone

@app.get("/hosted-zones/{zone_id}", response_model=schemas.HostedZoneDetailResponse)
def get_hosted_zone(
    zone_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    records = db.query(models.DNSRecord).filter(models.DNSRecord.hosted_zone_id == zone_id).all()
    return {"zone": zone, "records": records}

@app.patch("/hosted-zones/{zone_id}", response_model=schemas.HostedZoneResponse)
def update_hosted_zone(
    zone_id: str,
    zone_update: schemas.HostedZoneUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    if zone_update.comment is not None:
        zone.comment = zone_update.comment
        
    db.commit()
    db.refresh(zone)
    return zone

@app.delete("/hosted-zones/{zone_id}")
def delete_hosted_zone(
    zone_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    # Delete cascade handles related DNS records in DB due to foreign key setup, but let's be safe
    db.delete(zone)
    db.commit()
    return {"message": f"Hosted zone {zone_id} successfully deleted"}


# --- DNS RECORDS ROUTES ---

@app.get("/hosted-zones/{zone_id}/records", response_model=List[schemas.DNSRecordResponse])
def list_dns_records(
    zone_id: str,
    search: Optional[str] = Query(None, description="Search records by name or type"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    query = db.query(models.DNSRecord).filter(models.DNSRecord.hosted_zone_id == zone_id)
    if search:
        query = query.filter(
            (models.DNSRecord.name.like(f"%{search}%")) | 
            (models.DNSRecord.type.like(f"%{search}%")) |
            (models.DNSRecord.value.like(f"%{search}%"))
        )
    return query.all()

@app.post("/hosted-zones/{zone_id}/records", response_model=schemas.DNSRecordResponse)
def create_dns_record(
    zone_id: str,
    record_data: schemas.DNSRecordCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    full_name = normalize_record_name(record_data.name, zone.name)
    rec_type = record_data.type.upper()
    
    # Validation
    if rec_type in ["NS", "SOA"] and full_name == zone.name:
        # Route53 has defaults, edit is preferred but creating duplicates of base SOA/NS is restricted
        # unless they have set_identifiers.
        if not record_data.set_identifier:
            existing = db.query(models.DNSRecord).filter(
                models.DNSRecord.hosted_zone_id == zone_id,
                models.DNSRecord.name == full_name,
                models.DNSRecord.type == rec_type
            ).first()
            if existing:
                raise HTTPException(
                    status_code=400, 
                    detail=f"Record of type {rec_type} for root domain already exists. Please edit it instead."
                )

    # Check for duplicate Name + Type + SetIdentifier combination
    dup_query = db.query(models.DNSRecord).filter(
        models.DNSRecord.hosted_zone_id == zone_id,
        models.DNSRecord.name == full_name,
        models.DNSRecord.type == rec_type
    )
    if record_data.set_identifier:
        dup_query = dup_query.filter(models.DNSRecord.set_identifier == record_data.set_identifier)
    else:
        dup_query = dup_query.filter(models.DNSRecord.set_identifier.is_(None))
        
    existing_dup = dup_query.first()
    if existing_dup:
        raise HTTPException(
            status_code=400, 
            detail=f"A record with name '{full_name}', type '{rec_type}', and same SetIdentifier already exists."
        )

    # Create record
    new_record = models.DNSRecord(
        id=str(uuid.uuid4()),
        hosted_zone_id=zone_id,
        name=full_name,
        type=rec_type,
        value=record_data.value if not record_data.alias else "",
        ttl=record_data.ttl if not record_data.alias else None,
        routing_policy=record_data.routing_policy or "Simple",
        weight=record_data.weight if record_data.routing_policy == "Weighted" else None,
        set_identifier=record_data.set_identifier,
        alias=record_data.alias or False,
        alias_target=record_data.alias_target if record_data.alias else None
    )
    
    db.add(new_record)
    db.commit()
    db.refresh(new_record)
    
    # Update zone count
    update_zone_record_count(db, zone_id)
    
    return new_record

@app.patch("/hosted-zones/{zone_id}/records/{record_id}", response_model=schemas.DNSRecordResponse)
def update_dns_record(
    zone_id: str,
    record_id: str,
    record_update: schemas.DNSRecordUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    record = db.query(models.DNSRecord).filter(
        models.DNSRecord.id == record_id, 
        models.DNSRecord.hosted_zone_id == zone_id
    ).first()
    
    if not record:
        raise HTTPException(status_code=404, detail="DNS Record not found")
        
    # Cannot change Name or Type in Route53, must delete and recreate.
    # We update the values, TTL, routing, weight, and alias settings.
    record.alias = record_update.alias if record_update.alias is not None else record.alias
    
    if record.alias:
        record.value = ""
        record.ttl = None
        record.alias_target = record_update.alias_target
    else:
        record.value = record_update.value
        record.ttl = record_update.ttl
        record.alias_target = None
        
    if record_update.routing_policy is not None:
        record.routing_policy = record_update.routing_policy
        
    if record.routing_policy == "Weighted":
        record.weight = record_update.weight
    else:
        record.weight = None
        
    if record_update.set_identifier is not None:
        record.set_identifier = record_update.set_identifier
        
    db.commit()
    db.refresh(record)
    return record

@app.delete("/hosted-zones/{zone_id}/records/{record_id}")
def delete_dns_record(
    zone_id: str,
    record_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    record = db.query(models.DNSRecord).filter(
        models.DNSRecord.id == record_id, 
        models.DNSRecord.hosted_zone_id == zone_id
    ).first()
    
    if not record:
        raise HTTPException(status_code=404, detail="DNS Record not found")
        
    # Cannot delete default SOA and NS records of the base domain in Route53 unless deleting the zone itself.
    # Let's enforce this!
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if record.name == zone.name and record.type in ["NS", "SOA"]:
        raise HTTPException(
            status_code=400, 
            detail="Default NS and SOA records for the root domain cannot be deleted."
        )
        
    db.delete(record)
    db.commit()
    
    # Update zone count
    update_zone_record_count(db, zone_id)
    
    return {"message": f"Record {record_id} successfully deleted"}

@app.post("/hosted-zones/{zone_id}/records/bulk-delete")
def bulk_delete_dns_records(
    zone_id: str,
    record_ids: List[str],
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    # Query records to delete
    records = db.query(models.DNSRecord).filter(
        models.DNSRecord.id.in_(record_ids),
        models.DNSRecord.hosted_zone_id == zone_id
    ).all()
    
    deleted_count = 0
    errors = []
    
    for record in records:
        if record.name == zone.name and record.type in ["NS", "SOA"]:
            errors.append(f"Cannot delete root {record.type} record.")
            continue
        db.delete(record)
        deleted_count += 1
        
    db.commit()
    update_zone_record_count(db, zone_id)
    
    return {
        "message": f"Successfully deleted {deleted_count} records.",
        "failed_records": errors
    }


# --- BIND IMPORT & EXPORT ---

@app.post("/hosted-zones/{zone_id}/import-bind", response_model=schemas.BINDImportResponse)
def import_bind(
    zone_id: str,
    import_data: schemas.BINDImportRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    parsed_records, warnings = parse_bind_zone(import_data.zone_text, zone.name)
    
    imported_count = 0
    errors = warnings.copy()
    
    for r in parsed_records:
        try:
            # Skip importing root NS and SOA (keep existing ones intact)
            if r["name"] == zone.name and r["type"] in ["NS", "SOA"]:
                continue
                
            # Check for existing duplicate to overwrite or skip
            existing = db.query(models.DNSRecord).filter(
                models.DNSRecord.hosted_zone_id == zone_id,
                models.DNSRecord.name == r["name"],
                models.DNSRecord.type == r["type"],
                models.DNSRecord.set_identifier.is_(None)
            ).first()
            
            if existing:
                # Update value and TTL
                existing.value = r["value"]
                existing.ttl = r["ttl"]
            else:
                new_rec = models.DNSRecord(
                    id=str(uuid.uuid4()),
                    hosted_zone_id=zone_id,
                    name=r["name"],
                    type=r["type"],
                    value=r["value"],
                    ttl=r["ttl"],
                    routing_policy="Simple",
                    alias=False
                )
                db.add(new_rec)
                
            imported_count += 1
        except Exception as e:
            errors.append(f"Failed to import record {r.get('name')} {r.get('type')}: {str(e)}")
            
    db.commit()
    update_zone_record_count(db, zone_id)
    
    return {
        "records_imported": imported_count,
        "errors": errors
    }

@app.get("/hosted-zones/{zone_id}/export-bind")
def export_bind_file(
    zone_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    records = db.query(models.DNSRecord).filter(models.DNSRecord.hosted_zone_id == zone_id).all()
    records_list = [
        {
            "name": r.name,
            "type": r.type,
            "value": r.value,
            "ttl": r.ttl,
            "alias": r.alias,
            "alias_target": r.alias_target
        }
        for r in records
    ]
    
    bind_text = export_to_bind(zone.name, records_list)
    return {
        "filename": f"{zone.name.rstrip('.')}.zone",
        "content": bind_text
    }

@app.get("/hosted-zones/{zone_id}/export-json")
def export_json_file(
    zone_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    zone = db.query(models.HostedZone).filter(models.HostedZone.id == zone_id).first()
    if not zone:
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    records = db.query(models.DNSRecord).filter(models.DNSRecord.hosted_zone_id == zone_id).all()
    records_list = [
        {
            "id": r.id,
            "name": r.name,
            "type": r.type,
            "value": r.value,
            "ttl": r.ttl,
            "routing_policy": r.routing_policy,
            "weight": r.weight,
            "set_identifier": r.set_identifier,
            "alias": r.alias,
            "alias_target": r.alias_target
        }
        for r in records
    ]
    
    return {
        "zone": {
            "id": zone.id,
            "name": zone.name,
            "type": zone.type,
            "comment": zone.comment,
            "record_count": zone.record_count,
            "created_at": zone.created_at.isoformat()
        },
        "records": records_list
    }
