import hashlib
import hmac
import time
import secrets
import base64
from fastapi import HTTPException, Security, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from database import get_db
import models

SECRET_KEY = "aws_route53_clone_secret_key_change_me_in_prod"
TOKEN_EXPIRY_SECONDS = 86400 # 24 hours
SALT_LENGTH = 16

security_schema = HTTPBearer()

def hash_password(password: str) -> str:
    """Hash password using PBKDF2 with a random salt."""
    salt = secrets.token_hex(SALT_LENGTH)
    key = hashlib.pbkdf2_hmac(
        'sha256', 
        password.encode('utf-8'), 
        salt.encode('utf-8'), 
        100000
    )
    return f"{salt}:{key.hex()}"

def verify_password(password: str, hashed_password: str) -> bool:
    """Verify password against salt and key stored in hashed_password."""
    try:
        salt, key_hex = hashed_password.split(":")
        expected_key = hashlib.pbkdf2_hmac(
            'sha256', 
            password.encode('utf-8'), 
            salt.encode('utf-8'), 
            100000
        )
        return secrets.compare_digest(expected_key.hex(), key_hex)
    except Exception:
        return False

def create_session_token(username: str) -> str:
    """Create a signed token containing username and expiry timestamp."""
    expiry = int(time.time()) + TOKEN_EXPIRY_SECONDS
    payload = f"{username}:{expiry}"
    # Generate signature
    signature = hmac.new(
        SECRET_KEY.encode('utf-8'),
        payload.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()
    
    token_str = f"{payload}:{signature}"
    # Encode in URL-safe base64
    return base64.urlsafe_b64encode(token_str.encode('utf-8')).decode('utf-8')

def verify_session_token(token: str) -> str:
    """Verify token signature and expiry, returning the username."""
    try:
        decoded_bytes = base64.urlsafe_b64decode(token.encode('utf-8'))
        decoded_str = decoded_bytes.decode('utf-8')
        parts = decoded_str.split(":")
        if len(parts) != 3:
            raise HTTPException(status_code=401, detail="Invalid token format")
            
        username, expiry_str, signature = parts
        expiry = int(expiry_str)
        
        # Verify expiry
        if expiry < time.time():
            raise HTTPException(status_code=401, detail="Token has expired")
            
        # Verify signature
        payload = f"{username}:{expiry}"
        expected_signature = hmac.new(
            SECRET_KEY.encode('utf-8'),
            payload.encode('utf-8'),
            hashlib.sha256
        ).hexdigest()
        
        if not secrets.compare_digest(expected_signature, signature):
            raise HTTPException(status_code=401, detail="Invalid signature")
            
        return username
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid session token")

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(security_schema),
    db: Session = Depends(get_db)
) -> models.User:
    """FastAPI dependency to extract and verify the current user."""
    token = credentials.credentials
    username = verify_session_token(token)
    user = db.query(models.User).filter(models.User.username == username).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user
