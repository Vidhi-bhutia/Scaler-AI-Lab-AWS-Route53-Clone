import random
import uuid
import datetime
from sqlalchemy.orm import Session
from database import engine, SessionLocal, Base
import models
from auth import hash_password

def generate_zone_id() -> str:
    """Generates an AWS Route53 style hosted zone ID, e.g., Z029837482ASDF"""
    chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    return "Z" + "".join(random.choice(chars) for _ in range(14))

def seed_db():
    # Create tables
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        # Check if users already seeded
        existing_user = db.query(models.User).filter(models.User.username == "admin").first()
        if existing_user:
            print("Database already seeded.")
            return

        print("Seeding database...")
        
        # 1. Create Mock User
        admin = models.User(
            username="admin",
            password_hash=hash_password("password123"),
            email="admin@scaler.com"
        )
        db.add(admin)
        
        # 2. Seed Hosted Zones
        zones_data = [
            {"name": "scaler.com.", "type": "Public", "comment": "Main Scaler Academy domain"},
            {"name": "internal.scaler.local.", "type": "Private", "comment": "Internal VPC domain"},
            {"name": "mycoolapp.io.", "type": "Public", "comment": "Production environment for cool app"}
        ]
        
        for z in zones_data:
            zone_id = generate_zone_id()
            zone = models.HostedZone(
                id=zone_id,
                name=z["name"],
                type=z["type"],
                comment=z["comment"],
                record_count=2, # Starting with NS and SOA
                created_at=datetime.datetime.utcnow() - datetime.timedelta(days=random.randint(1, 30))
            )
            db.add(zone)
            db.flush() # Flush to get access to zone.id inside records
            
            # Generate 4 random AWS name servers
            ns_num = random.randint(100, 2000)
            awsdns_domain = random.choice([".net.", ".org.", ".com.", ".co.uk."])
            ns_values = [
                f"ns-{ns_num}.awsdns-{random.randint(10, 99)}{awsdns_domain}",
                f"ns-{ns_num + 1}.awsdns-{random.randint(10, 99)}{awsdns_domain}",
                f"ns-{ns_num + 2}.awsdns-{random.randint(10, 99)}{awsdns_domain}",
                f"ns-{ns_num + 3}.awsdns-{random.randint(10, 99)}{awsdns_domain}"
            ]
            
            # SOA value
            soa_val = f"{ns_values[0]} awsdns-hostmaster.amazon.com. 1 7200 900 1209600 86400"
            
            # Create Default NS Record
            ns_rec = models.DNSRecord(
                id=str(uuid.uuid4()),
                hosted_zone_id=zone.id,
                name=zone.name,
                type="NS",
                value="\n".join(ns_values),
                ttl=172800, # 2 days default in Route53
                routing_policy="Simple",
                alias=False
            )
            
            # Create Default SOA Record
            soa_rec = models.DNSRecord(
                id=str(uuid.uuid4()),
                hosted_zone_id=zone.id,
                name=zone.name,
                type="SOA",
                value=soa_val,
                ttl=900,
                routing_policy="Simple",
                alias=False
            )
            
            db.add(ns_rec)
            db.add(soa_rec)
            
            # Add some sample custom records for scaler.com
            if zone.name == "scaler.com.":
                # Web server A record
                a_rec = models.DNSRecord(
                    id=str(uuid.uuid4()),
                    hosted_zone_id=zone.id,
                    name=f"www.{zone.name}",
                    type="A",
                    value="13.233.155.10\n13.233.155.11",
                    ttl=300,
                    routing_policy="Simple",
                    alias=False
                )
                # API CNAME
                cname_rec = models.DNSRecord(
                    id=str(uuid.uuid4()),
                    hosted_zone_id=zone.id,
                    name=f"api.{zone.name}",
                    type="CNAME",
                    value="www.scaler.com.",
                    ttl=3600,
                    routing_policy="Simple",
                    alias=False
                )
                # Verification TXT
                txt_rec = models.DNSRecord(
                    id=str(uuid.uuid4()),
                    hosted_zone_id=zone.id,
                    name=zone.name,
                    type="TXT",
                    value='"v=spf1 include:_spf.google.com ~all"\n"google-site-verification=mocktoken12345"',
                    ttl=3600,
                    routing_policy="Simple",
                    alias=False
                )
                # MX records
                mx_rec = models.DNSRecord(
                    id=str(uuid.uuid4()),
                    hosted_zone_id=zone.id,
                    name=zone.name,
                    type="MX",
                    value='10 mail1.scaler.com.\n20 mail2.scaler.com.',
                    ttl=300,
                    routing_policy="Simple",
                    alias=False
                )
                # Alias Record
                alias_rec = models.DNSRecord(
                    id=str(uuid.uuid4()),
                    hosted_zone_id=zone.id,
                    name=f"prod.{zone.name}",
                    type="A",
                    value="",
                    ttl=None,
                    routing_policy="Simple",
                    alias=True,
                    alias_target="s3-website-prod-bucket.s3-website.us-east-1.amazonaws.com."
                )
                
                db.add(a_rec)
                db.add(cname_rec)
                db.add(txt_rec)
                db.add(mx_rec)
                db.add(alias_rec)
                zone.record_count = 7
                
            elif zone.name == "internal.scaler.local.":
                # A record for internal db
                db_rec = models.DNSRecord(
                    id=str(uuid.uuid4()),
                    hosted_zone_id=zone.id,
                    name=f"db.{zone.name}",
                    type="A",
                    value="10.0.1.15",
                    ttl=60,
                    routing_policy="Simple",
                    alias=False
                )
                db.add(db_rec)
                zone.record_count = 3
                
        db.commit()
        print("Database successfully seeded.")
        
    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    seed_db()
