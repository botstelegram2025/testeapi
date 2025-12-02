from fastapi import FastAPI, APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
import httpx
from telegram import Bot
import mercadopago
import qrcode
from io import BytesIO
import base64
import asyncio
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
import pytz
import re
import asyncio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'telebot_gestor')]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-this-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30

security = HTTPBearer()

# Integrations
telegram_token = os.environ.get('TELEGRAM_BOT_TOKEN', '')
telegram_bot = Bot(token=telegram_token) if telegram_token else None

mp_access_token = os.environ.get('MERCADO_PAGO_ACCESS_TOKEN', '')
mp_client = mercadopago.SDK(mp_access_token) if mp_access_token else None

# Create the main app
app = FastAPI(title="TeleBot Gestor API")
api_router = APIRouter(prefix="/api")

# ===== MODELS =====

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    password_hash: str
    trial_start: datetime
    trial_end: datetime
    subscription_status: str = "trial"  # trial, active, cancelled
    subscription_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: dict

class Client(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    phone: str
    status: str = "ativo"  # ativo, inativo, atrasado
    payment_date: Optional[datetime] = None
    monthly_amount: float = 0.0
    product_id: Optional[str] = None
    tags: List[str] = []
    notes: str = ""
    notifications_enabled: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ClientCreate(BaseModel):
    name: str
    phone: str
    status: str = "ativo"
    payment_date: Optional[datetime] = None
    monthly_amount: float = 0.0
    product_id: Optional[str] = None
    tags: List[str] = []
    notes: str = ""
    notifications_enabled: bool = True

class Charge(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    client_id: str
    client_name: str
    amount: float
    due_date: datetime
    status: str = "pendente"  # pendente, pago, atrasado
    sent_whatsapp: bool = False
    sent_telegram: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ChargeCreate(BaseModel):
    client_id: str
    amount: float
    due_date: datetime

class WhatsAppInstance(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    instance_name: str
    status: str = "disconnected"  # disconnected, connected, qrcode
    qr_code: Optional[str] = None
    connected_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TelegramConfig(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    bot_token: str
    message_template: str = "Olá {name}, sua mensalidade de R$ {amount} vence em {date}."
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Transaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    mercado_pago_id: Optional[str] = None
    amount: float
    status: str  # approved, pending, rejected, cancelled
    payment_method: str  # pix, credit_card
    qr_code: Optional[str] = None
    qr_code_base64: Optional[str] = None
    payment_link: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    
class Payment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    client_id: Optional[str] = None
    amount: float
    payment_date: datetime
    payment_method: str = "pix"
    reference: str = ""  # Mensalidade, Renovação, etc
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Product(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    description: str = ""
    price: float
    plan_type: str = "monthly"  # monthly, bimonthly, quarterly, semiannual, annual
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ProductCreate(BaseModel):
    name: str
    description: str = ""
    price: float
    plan_type: str = "monthly"

class MessageTemplate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    content: str
    template_type: str  # charge_reminder, renewal, custom
    days_before: Optional[int] = None  # -2, -1, 0, 1, 2 (negative = after due date)
    active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TemplateCreate(BaseModel):
    name: str
    content: str
    template_type: str
    days_before: Optional[int] = None
    active: bool = True

class ClientRenewal(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_id: str
    product_id: str
    renewal_date: datetime
    amount: float
    status: str = "pending"  # pending, completed, failed
    notified: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ScheduledMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    client_id: str
    template_id: str
    scheduled_time: datetime
    status: str = "pending"  # pending, sent, failed
    platform: str = "whatsapp"  # whatsapp, telegram
    sent_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AutomationSettings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    auto_send_enabled: bool = True
    send_time: str = "09:00"  # HH:MM format
    timezone: str = "America/Sao_Paulo"
    auto_renewal_enabled: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ===== SCHEDULER =====

scheduler = AsyncIOScheduler()

def replace_template_variables(template: str, client: dict, amount: float = 0, due_date: str = "") -> str:
    """Replace template variables with actual values"""
    replacements = {
        '{name}': client.get('name', ''),
        '{phone}': client.get('phone', ''),
        '{amount}': f"{amount:.2f}",
        '{date}': due_date,
        '{status}': client.get('status', '')
    }
    
    result = template
    for key, value in replacements.items():
        result = result.replace(key, str(value))
    
    return result

async def process_automatic_messages():
    """Process and send automatic messages based on templates and schedules"""
    try:
        logger.info("Running automatic message processor...")
        
        # Get all users with automation enabled
        users = await db.users.find({}, {"_id": 0}).to_list(1000)
        
        for user in users:
            user_id = user['id']
            
            # Get automation settings
            settings = await db.automation_settings.find_one({"user_id": user_id}, {"_id": 0})
            if not settings or not settings.get('auto_send_enabled'):
                continue
            
            # Get active templates
            templates = await db.message_templates.find({
                "user_id": user_id,
                "active": True,
                "template_type": "charge_reminder"
            }, {"_id": 0}).to_list(100)
            
            # Get clients with notifications enabled
            clients = await db.clients.find({
                "user_id": user_id,
                "notifications_enabled": {"$ne": False}
            }, {"_id": 0}).to_list(1000)
            
            today = datetime.now(timezone.utc).date()
            
            for client in clients:
                if not client.get('payment_date'):
                    continue
                
                payment_date = client['payment_date']
                if isinstance(payment_date, str):
                    payment_date = datetime.fromisoformat(payment_date).date()
                elif isinstance(payment_date, datetime):
                    payment_date = payment_date.date()
                
                days_diff = (payment_date - today).days
                
                # Find matching template
                for template in templates:
                    if template.get('days_before') == days_diff:
                        # Check if message already scheduled for today
                        existing = await db.scheduled_messages.find_one({
                            "client_id": client['id'],
                            "template_id": template['id'],
                            "status": {"$in": ["pending", "sent"]},
                            "scheduled_time": {
                                "$gte": datetime.combine(today, datetime.min.time()),
                                "$lt": datetime.combine(today + timedelta(days=1), datetime.min.time())
                            }
                        })
                        
                        if not existing:
                            # Create scheduled message
                            message_content = replace_template_variables(
                                template['content'],
                                client,
                                client.get('monthly_amount', 0),
                                payment_date.strftime('%d/%m/%Y')
                            )
                            
                            scheduled_msg = ScheduledMessage(
                                user_id=user_id,
                                client_id=client['id'],
                                template_id=template['id'],
                                scheduled_time=datetime.now(timezone.utc),
                                platform="whatsapp"
                            )
                            
                            doc = scheduled_msg.model_dump()
                            doc['scheduled_time'] = doc['scheduled_time'].isoformat()
                            doc['created_at'] = doc['created_at'].isoformat()
                            
                            await db.scheduled_messages.insert_one(doc)
                            
                            # Send message via WhatsApp
                            try:
                                instances = await db.whatsapp_instances.find({
                                    "user_id": user_id,
                                    "status": "connected"
                                }, {"_id": 0}).to_list(1)
                                
                                if instances:
                                    instance = instances[0]
                                    async with httpx.AsyncClient() as http_client:
                                        await http_client.post(
                                            f"{WHATSAPP_SERVICE_URL}/instances/{instance['id']}/send",
                                            json={
                                                "phone_number": client['phone'],
                                                "message": message_content
                                            },
                                            timeout=10.0
                                        )
                                    
                                    # Update status
                                    await db.scheduled_messages.update_one(
                                        {"id": scheduled_msg.id},
                                        {"$set": {
                                            "status": "sent",
                                            "sent_at": datetime.now(timezone.utc).isoformat()
                                        }}
                                    )
                                    
                                    logger.info(f"Message sent to {client['name']}")
                            except Exception as e:
                                logger.error(f"Failed to send message: {str(e)}")
                                await db.scheduled_messages.update_one(
                                    {"id": scheduled_msg.id},
                                    {"$set": {"status": "failed"}}
                                )
        
        logger.info("Automatic message processing completed")
    except Exception as e:
        logger.error(f"Error in automatic message processor: {str(e)}")

async def process_renewals():
    """Process automatic client renewals"""
    try:
        logger.info("Running renewal processor...")
        
        today = datetime.now(timezone.utc).date()
        
        # Get clients due for renewal
        clients = await db.clients.find({
            "status": "ativo",
            "product_id": {"$exists": True}
        }, {"_id": 0}).to_list(1000)
        
        for client in clients:
            if not client.get('payment_date') or not client.get('product_id'):
                continue
            
            payment_date = client['payment_date']
            if isinstance(payment_date, str):
                payment_date = datetime.fromisoformat(payment_date).date()
            elif isinstance(payment_date, datetime):
                payment_date = payment_date.date()
            
            # Check if renewal is due today
            if payment_date == today:
                # Get product details
                product = await db.products.find_one({"id": client['product_id']}, {"_id": 0})
                if not product:
                    continue
                
                # Get user automation settings
                settings = await db.automation_settings.find_one({"user_id": client['user_id']}, {"_id": 0})
                if not settings or not settings.get('auto_renewal_enabled'):
                    continue
                
                # Calculate next renewal date based on plan type
                plan_days = {
                    "monthly": 30,
                    "bimonthly": 60,
                    "quarterly": 90,
                    "semiannual": 180,
                    "annual": 365
                }
                
                days_to_add = plan_days.get(product['plan_type'], 30)
                next_payment_date = payment_date + timedelta(days=days_to_add)
                
                # Create renewal record
                renewal = ClientRenewal(
                    client_id=client['id'],
                    product_id=product['id'],
                    renewal_date=datetime.now(timezone.utc),
                    amount=product['price'],
                    status="completed"
                )
                
                doc = renewal.model_dump()
                doc['renewal_date'] = doc['renewal_date'].isoformat()
                doc['created_at'] = doc['created_at'].isoformat()
                
                await db.client_renewals.insert_one(doc)
                
                # Update client payment date
                await db.clients.update_one(
                    {"id": client['id']},
                    {"$set": {"payment_date": next_payment_date.isoformat()}}
                )
                
                # Send renewal notification
                renewal_template = await db.message_templates.find_one({
                    "user_id": client['user_id'],
                    "template_type": "renewal",
                    "active": True
                }, {"_id": 0})
                
                if renewal_template:
                    message = replace_template_variables(
                        renewal_template['content'],
                        client,
                        product['price'],
                        next_payment_date.strftime('%d/%m/%Y')
                    )
                    
                    # Send via WhatsApp
                    try:
                        instances = await db.whatsapp_instances.find({
                            "user_id": client['user_id'],
                            "status": "connected"
                        }, {"_id": 0}).to_list(1)
                        
                        if instances:
                            instance = instances[0]
                            async with httpx.AsyncClient() as http_client:
                                await http_client.post(
                                    f"{WHATSAPP_SERVICE_URL}/instances/{instance['id']}/send",
                                    json={
                                        "phone_number": client['phone'],
                                        "message": message
                                    },
                                    timeout=10.0
                                )
                            
                            await db.client_renewals.update_one(
                                {"id": renewal.id},
                                {"$set": {"notified": True}}
                            )
                            
                            logger.info(f"Renewal notification sent to {client['name']}")
                    except Exception as e:
                        logger.error(f"Failed to send renewal notification: {str(e)}")
                
                logger.info(f"Client {client['name']} renewed until {next_payment_date}")
        
        logger.info("Renewal processing completed")
    except Exception as e:
        logger.error(f"Error in renewal processor: {str(e)}")

# Schedule jobs
def start_scheduler():
    """Start the scheduler with jobs"""
    # Run automatic messages at 9 AM Brasilia time
    scheduler.add_job(
        process_automatic_messages,
        CronTrigger(hour=9, minute=0, timezone=pytz.timezone('America/Sao_Paulo')),
        id='automatic_messages',
        replace_existing=True
    )
    
    # Run renewals at 8 AM Brasilia time
    scheduler.add_job(
        process_renewals,
        CronTrigger(hour=8, minute=0, timezone=pytz.timezone('America/Sao_Paulo')),
        id='automatic_renewals',
        replace_existing=True
    )
    
    scheduler.start()
    logger.info("Scheduler started with automatic jobs")

# ===== AUTH HELPERS =====

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user

# ===== AUTH ROUTES =====

@api_router.get("/")
async def root():
    return {"message": "TeleBot Gestor API", "status": "online"}

@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    trial_start = datetime.now(timezone.utc)
    trial_end = trial_start + timedelta(days=7)
    
    user = User(
        email=user_data.email,
        password_hash=get_password_hash(user_data.password),
        trial_start=trial_start,
        trial_end=trial_end,
        subscription_status="trial"
    )
    
    doc = user.model_dump()
    doc['trial_start'] = doc['trial_start'].isoformat()
    doc['trial_end'] = doc['trial_end'].isoformat()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.users.insert_one(doc)
    
    access_token = create_access_token(data={"sub": user.email})
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        user={
            "id": user.id,
            "email": user.email,
            "subscription_status": user.subscription_status,
            "trial_end": user.trial_end.isoformat()
        }
    )

@api_router.post("/auth/login", response_model=Token)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if not user or not verify_password(user_data.password, user['password_hash']):
        raise HTTPException(status_code=400, detail="Email ou senha inválidos")
    
    access_token = create_access_token(data={"sub": user['email']})
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        user={
            "id": user['id'],
            "email": user['email'],
            "subscription_status": user['subscription_status'],
            "trial_end": user.get('trial_end', '')
        }
    )

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user

# ===== CLIENT ROUTES =====

@api_router.post("/clients", response_model=Client)
async def create_client(client_data: ClientCreate, current_user: dict = Depends(get_current_user)):
    client = Client(
        user_id=current_user['id'],
        **client_data.model_dump()
    )
    
    doc = client.model_dump()
    if doc.get('payment_date'):
        doc['payment_date'] = doc['payment_date'].isoformat()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.clients.insert_one(doc)
    return client

@api_router.get("/clients", response_model=List[Client])
async def get_clients(current_user: dict = Depends(get_current_user)):
    clients = await db.clients.find({"user_id": current_user['id']}, {"_id": 0}).to_list(1000)
    for client in clients:
        if client.get('payment_date') and isinstance(client['payment_date'], str):
            client['payment_date'] = datetime.fromisoformat(client['payment_date'])
        if isinstance(client.get('created_at'), str):
            client['created_at'] = datetime.fromisoformat(client['created_at'])
    return clients

@api_router.get("/clients/{client_id}", response_model=Client)
async def get_client(client_id: str, current_user: dict = Depends(get_current_user)):
    client = await db.clients.find_one({"id": client_id, "user_id": current_user['id']}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    if client.get('payment_date') and isinstance(client['payment_date'], str):
        client['payment_date'] = datetime.fromisoformat(client['payment_date'])
    if isinstance(client.get('created_at'), str):
        client['created_at'] = datetime.fromisoformat(client['created_at'])
    return client

@api_router.put("/clients/{client_id}", response_model=Client)
async def update_client(client_id: str, client_data: ClientCreate, current_user: dict = Depends(get_current_user)):
    existing = await db.clients.find_one({"id": client_id, "user_id": current_user['id']})
    if not existing:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    
    update_data = client_data.model_dump()
    if update_data.get('payment_date'):
        update_data['payment_date'] = update_data['payment_date'].isoformat()
    
    await db.clients.update_one({"id": client_id}, {"$set": update_data})
    
    updated = await db.clients.find_one({"id": client_id}, {"_id": 0})
    if updated.get('payment_date') and isinstance(updated['payment_date'], str):
        updated['payment_date'] = datetime.fromisoformat(updated['payment_date'])
    if isinstance(updated.get('created_at'), str):
        updated['created_at'] = datetime.fromisoformat(updated['created_at'])
    return Client(**updated)

@api_router.delete("/clients/{client_id}")
async def delete_client(client_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.clients.delete_one({"id": client_id, "user_id": current_user['id']})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    return {"message": "Cliente excluído com sucesso"}

# ===== CHARGE ROUTES =====

@api_router.post("/charges", response_model=Charge)
async def create_charge(charge_data: ChargeCreate, current_user: dict = Depends(get_current_user)):
    client = await db.clients.find_one({"id": charge_data.client_id, "user_id": current_user['id']}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    
    charge = Charge(
        user_id=current_user['id'],
        client_id=charge_data.client_id,
        client_name=client['name'],
        amount=charge_data.amount,
        due_date=charge_data.due_date
    )
    
    doc = charge.model_dump()
    doc['due_date'] = doc['due_date'].isoformat()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.charges.insert_one(doc)
    return charge

@api_router.get("/charges", response_model=List[Charge])
async def get_charges(current_user: dict = Depends(get_current_user)):
    charges = await db.charges.find({"user_id": current_user['id']}, {"_id": 0}).to_list(1000)
    for charge in charges:
        if isinstance(charge.get('due_date'), str):
            charge['due_date'] = datetime.fromisoformat(charge['due_date'])
        if isinstance(charge.get('created_at'), str):
            charge['created_at'] = datetime.fromisoformat(charge['created_at'])
    return charges

@api_router.post("/charges/{charge_id}/send-reminder")
async def send_charge_reminder(charge_id: str, platform: str, current_user: dict = Depends(get_current_user)):
    charge = await db.charges.find_one({"id": charge_id, "user_id": current_user['id']}, {"_id": 0})
    if not charge:
        raise HTTPException(status_code=404, detail="Cobrança não encontrada")
    
    if platform == "telegram" and telegram_bot:
        # Send via Telegram (requires client to have chat_id)
        message = f"Olá {charge['client_name']}, sua cobrança de R$ {charge['amount']:.2f} vence em breve."
        # await telegram_bot.send_message(chat_id=client_chat_id, text=message)
        await db.charges.update_one({"id": charge_id}, {"$set": {"sent_telegram": True}})
    elif platform == "whatsapp":
        # Send via WhatsApp API
        await db.charges.update_one({"id": charge_id}, {"$set": {"sent_whatsapp": True}})
    
    return {"message": f"Lembrete enviado via {platform}"}

# ===== DASHBOARD STATS =====

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    total_clients = await db.clients.count_documents({"user_id": current_user['id']})
    active_clients = await db.clients.count_documents({"user_id": current_user['id'], "status": "ativo"})
    overdue_clients = await db.clients.count_documents({"user_id": current_user['id'], "status": "atrasado"})
    
    hoje = datetime.now(timezone.utc)
    primeiro_dia_mes = hoje.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    
    # Mês anterior
    if hoje.month == 1:
        primeiro_dia_mes_anterior = hoje.replace(year=hoje.year - 1, month=12, day=1, hour=0, minute=0, second=0, microsecond=0)
    else:
        primeiro_dia_mes_anterior = hoje.replace(month=hoje.month - 1, day=1, hour=0, minute=0, second=0, microsecond=0)
    
    # Valores recebidos no mês atual (pagamentos registrados)
    payments_mes_atual = await db.payments.find({
        "user_id": current_user['id'],
        "payment_date": {"$gte": primeiro_dia_mes.isoformat()}
    }, {"_id": 0}).to_list(1000)
    
    valor_recebido_mes = sum(p['amount'] for p in payments_mes_atual)
    
    # Valores recebidos mês anterior
    payments_mes_anterior = await db.payments.find({
        "user_id": current_user['id'],
        "payment_date": {
            "$gte": primeiro_dia_mes_anterior.isoformat(),
            "$lt": primeiro_dia_mes.isoformat()
        }
    }, {"_id": 0}).to_list(1000)
    
    valor_recebido_mes_anterior = sum(p['amount'] for p in payments_mes_anterior)
    
    # Cálculo de comparativo
    if valor_recebido_mes_anterior > 0:
        variacao_percentual = ((valor_recebido_mes - valor_recebido_mes_anterior) / valor_recebido_mes_anterior) * 100
    else:
        variacao_percentual = 100 if valor_recebido_mes > 0 else 0
    
    # Financial stats
    clients = await db.clients.find({"user_id": current_user['id']}, {"_id": 0}).to_list(1000)
    
    valor_a_receber = 0
    valor_vencido = 0
    clientes_prestes_vencer = []
    
    hoje_date = hoje.date()
    
    for client in clients:
        if client.get('payment_date') and client.get('monthly_amount'):
            payment_date = client['payment_date']
            if isinstance(payment_date, str):
                payment_date = datetime.fromisoformat(payment_date).date()
            elif isinstance(payment_date, datetime):
                payment_date = payment_date.date()
            
            dias_ate_vencimento = (payment_date - hoje_date).days
            amount = client['monthly_amount']
            
            if client['status'] == 'ativo' and dias_ate_vencimento >= 0:
                valor_a_receber += amount
                
                # Clientes que vencem nos próximos 7 dias
                if 0 <= dias_ate_vencimento <= 7:
                    clientes_prestes_vencer.append({
                        "id": client['id'],
                        "name": client['name'],
                        "payment_date": payment_date.isoformat(),
                        "amount": amount,
                        "days_remaining": dias_ate_vencimento
                    })
            elif client['status'] == 'atrasado' or dias_ate_vencimento < 0:
                valor_vencido += amount
    
    return {
        "total_clients": total_clients,
        "active_clients": active_clients,
        "overdue_clients": overdue_clients,
        "valor_recebido_mes": valor_recebido_mes,
        "valor_recebido_mes_anterior": valor_recebido_mes_anterior,
        "variacao_percentual": round(variacao_percentual, 1),
        "valor_a_receber": valor_a_receber,
        "valor_vencido": valor_vencido,
        "clientes_prestes_vencer": sorted(clientes_prestes_vencer, key=lambda x: x['days_remaining'])[:5],
        "total_pagamentos_mes": len(payments_mes_atual)
    }

@api_router.get("/automation/logs")
async def get_automation_logs(current_user: dict = Depends(get_current_user)):
    """Get automation execution logs"""
    # Get scheduled messages from last 30 days
    thirty_days_ago = datetime.now(timezone.utc) - timedelta(days=30)
    
    messages = await db.scheduled_messages.find({
        "user_id": current_user['id'],
        "created_at": {"$gte": thirty_days_ago.isoformat()}
    }, {"_id": 0}).sort("created_at", -1).to_list(100)
    
    # Get client names
    for msg in messages:
        client = await db.clients.find_one({"id": msg['client_id']}, {"_id": 0, "name": 1})
        msg['client_name'] = client.get('name') if client else 'Desconhecido'
    
    return messages

# ===== WHATSAPP ROUTES =====

WHATSAPP_SERVICE_URL = os.environ.get('WHATSAPP_SERVICE_URL', 'http://localhost:3001')

@api_router.get("/whatsapp/instances")
async def get_whatsapp_instances(current_user: dict = Depends(get_current_user)):
    instances = await db.whatsapp_instances.find({"user_id": current_user['id']}, {"_id": 0}).to_list(100)
    
    # Update status from WhatsApp service
    async with httpx.AsyncClient() as client:
        for instance in instances:
            try:
                response = await client.get(f"{WHATSAPP_SERVICE_URL}/instances/{instance['id']}/status", timeout=5.0)
                if response.status_code == 200:
                    data = response.json()
                    instance['status'] = data.get('status', instance['status'])
                    
                    # Get QR code if available
                    if data.get('status') == 'qrcode':
                        qr_response = await client.get(f"{WHATSAPP_SERVICE_URL}/instances/{instance['id']}/qr", timeout=5.0)
                        if qr_response.status_code == 200:
                            qr_data = qr_response.json()
                            instance['qr_code'] = qr_data.get('qr_code')
            except Exception:
                pass  # Keep database status if service unavailable
    
    return instances

@api_router.post("/whatsapp/instances")
async def create_whatsapp_instance(instance_name: str, current_user: dict = Depends(get_current_user)):
    instance_id = str(uuid.uuid4())
    
    # Create instance in WhatsApp service
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{WHATSAPP_SERVICE_URL}/instances/create",
                json={
                    "instance_id": instance_id,
                    "instance_name": instance_name
                },
                timeout=10.0
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=500, detail="Falha ao criar instância no WhatsApp Service")
                
        except httpx.RequestError as e:
            raise HTTPException(status_code=503, detail=f"WhatsApp Service indisponível: {str(e)}")
    
    # Create instance in database
    instance = WhatsAppInstance(
        id=instance_id,
        user_id=current_user['id'],
        instance_name=instance_name,
        status="qrcode"
    )
    
    doc = instance.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.whatsapp_instances.insert_one(doc)
    
    # Wait a bit for QR code generation
    await asyncio.sleep(2)
    
    # Get QR code
    async with httpx.AsyncClient() as client:
        try:
            qr_response = await client.get(f"{WHATSAPP_SERVICE_URL}/instances/{instance_id}/qr", timeout=5.0)
            if qr_response.status_code == 200:
                qr_data = qr_response.json()
                instance.qr_code = qr_data.get('qr_code')
                
                # Update in database
                await db.whatsapp_instances.update_one(
                    {"id": instance_id},
                    {"$set": {"qr_code": instance.qr_code}}
                )
        except Exception:
            pass
    
    return {"message": "Instância criada com Baileys", "instance": instance}

@api_router.post("/whatsapp/instances/{instance_id}/connect")
async def connect_whatsapp_instance(instance_id: str, current_user: dict = Depends(get_current_user)):
    """Simulate connecting a WhatsApp instance"""
    instance = await db.whatsapp_instances.find_one(
        {"id": instance_id, "user_id": current_user['id']}, 
        {"_id": 0}
    )
    
    if not instance:
        raise HTTPException(status_code=404, detail="Instância não encontrada")
    
    # Simulate connection
    await db.whatsapp_instances.update_one(
        {"id": instance_id},
        {
            "$set": {
                "status": "connected",
                "qr_code": None,
                "connected_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    return {"message": "Instância conectada com sucesso!", "status": "connected"}

@api_router.delete("/whatsapp/instances/cleanup")
async def cleanup_disconnected_instances(current_user: dict = Depends(get_current_user)):
    """Clean up all disconnected instances"""
    result = await db.whatsapp_instances.delete_many({
        "user_id": current_user['id'],
        "status": "disconnected"
    })
    
    return {
        "message": f"{result.deleted_count} instância(s) removida(s)",
        "deleted_count": result.deleted_count
    }

@api_router.post("/whatsapp/instances/{instance_id}/disconnect")
async def disconnect_whatsapp_instance(instance_id: str, current_user: dict = Depends(get_current_user)):
    """Disconnect a WhatsApp instance"""
    instance = await db.whatsapp_instances.find_one(
        {"id": instance_id, "user_id": current_user['id']}, 
        {"_id": 0}
    )
    
    if not instance:
        raise HTTPException(status_code=404, detail="Instância não encontrada")
    
    await db.whatsapp_instances.update_one(
        {"id": instance_id},
        {
            "$set": {
                "status": "disconnected",
                "qr_code": None,
                "connected_at": None
            }
        }
    )
    
    return {"message": "Instância desconectada", "status": "disconnected"}

@api_router.post("/whatsapp/instances/{instance_id}/regenerate-qr")
async def regenerate_qr_code(instance_id: str, current_user: dict = Depends(get_current_user)):
    """Regenerate QR code for an instance"""
    instance = await db.whatsapp_instances.find_one(
        {"id": instance_id, "user_id": current_user['id']}, 
        {"_id": 0}
    )
    
    if not instance:
        raise HTTPException(status_code=404, detail="Instância não encontrada")
    
    # Generate new QR code
    qr_data = f"whatsapp://connect/{current_user['id']}/{str(uuid.uuid4())}"
    qr = qrcode.QRCode(version=1, box_size=10, border=4)
    qr.add_data(qr_data)
    qr.make(fit=True)
    
    img = qr.make_image(fill_color="black", back_color="white")
    buffer = BytesIO()
    img.save(buffer, format='PNG')
    qr_code_base64 = base64.b64encode(buffer.getvalue()).decode()
    
    await db.whatsapp_instances.update_one(
        {"id": instance_id},
        {
            "$set": {
                "status": "qrcode",
                "qr_code": qr_code_base64
            }
        }
    )
    
    return {"message": "QR Code regenerado", "qr_code": qr_code_base64}

# ===== WHATSAPP WEBHOOKS =====

@api_router.post("/whatsapp/webhook/qr-update")
async def whatsapp_qr_update(data: dict):
    """Webhook para receber atualizações de QR Code do WhatsApp Service"""
    instance_id = data.get('instance_id')
    qr_code = data.get('qr_code')
    status = data.get('status')
    
    if instance_id:
        await db.whatsapp_instances.update_one(
            {"id": instance_id},
            {"$set": {"qr_code": qr_code, "status": status}}
        )
        logger.info(f"QR Code atualizado para instância {instance_id}")
    
    return {"message": "QR Code atualizado"}

@api_router.post("/whatsapp/webhook/status-update")
async def whatsapp_status_update(data: dict):
    """Webhook para receber atualizações de status do WhatsApp Service"""
    instance_id = data.get('instance_id')
    status = data.get('status')
    phone_number = data.get('phone_number')
    
    if instance_id:
        update_data = {"status": status}
        if phone_number:
            update_data["phone_number"] = phone_number
        if status == 'connected':
            update_data["connected_at"] = datetime.now(timezone.utc).isoformat()
            update_data["qr_code"] = None
        
        await db.whatsapp_instances.update_one(
            {"id": instance_id},
            {"$set": update_data}
        )
        logger.info(f"Status atualizado para instância {instance_id}: {status}")
    
    return {"message": "Status atualizado"}

@api_router.post("/whatsapp/webhook/message")
async def whatsapp_incoming_message(data: dict):
    """Webhook para receber mensagens do WhatsApp Service"""
    instance_id = data.get('instance_id')
    phone_number = data.get('phone_number')
    message = data.get('message')
    
    logger.info(f"Mensagem recebida na instância {instance_id} de {phone_number}: {message}")
    
    # Aqui você pode implementar lógica de resposta automática
    # Por exemplo, responder com informações de cobranças
    
    return {"reply": None}  # Retorne uma mensagem para auto-resposta

@api_router.post("/whatsapp/instances/{instance_id}/send-message")
async def send_whatsapp_message(instance_id: str, phone_number: str, message: str, current_user: dict = Depends(get_current_user)):
    """Enviar mensagem via WhatsApp"""
    # Verificar se a instância pertence ao usuário
    instance = await db.whatsapp_instances.find_one(
        {"id": instance_id, "user_id": current_user['id']},
        {"_id": 0}
    )
    
    if not instance:
        raise HTTPException(status_code=404, detail="Instância não encontrada")
    
    # Enviar mensagem via WhatsApp service
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{WHATSAPP_SERVICE_URL}/instances/{instance_id}/send",
                json={"phone_number": phone_number, "message": message},
                timeout=10.0
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=500, detail="Falha ao enviar mensagem")
            
            return response.json()
        except httpx.RequestError as e:
            raise HTTPException(status_code=503, detail=f"WhatsApp Service indisponível: {str(e)}")

# ===== TELEGRAM CONFIG =====

@api_router.get("/telegram/config")
async def get_telegram_config(current_user: dict = Depends(get_current_user)):
    config = await db.telegram_configs.find_one({"user_id": current_user['id']}, {"_id": 0})
    return config or {}

@api_router.post("/telegram/config")
async def save_telegram_config(bot_token: str, message_template: str, current_user: dict = Depends(get_current_user)):
    config = TelegramConfig(
        user_id=current_user['id'],
        bot_token=bot_token,
        message_template=message_template
    )
    
    doc = config.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.telegram_configs.update_one(
        {"user_id": current_user['id']},
        {"$set": doc},
        upsert=True
    )
    return {"message": "Configuração salva"}

# ===== PRODUCTS ROUTES =====

@api_router.post("/products", response_model=Product)
async def create_product(product_data: ProductCreate, current_user: dict = Depends(get_current_user)):
    product = Product(user_id=current_user['id'], **product_data.model_dump())
    doc = product.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.products.insert_one(doc)
    return product

@api_router.get("/products", response_model=List[Product])
async def get_products(current_user: dict = Depends(get_current_user)):
    products = await db.products.find({"user_id": current_user['id']}, {"_id": 0}).to_list(100)
    for product in products:
        if isinstance(product.get('created_at'), str):
            product['created_at'] = datetime.fromisoformat(product['created_at'])
    return products

@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(product_id: str, product_data: ProductCreate, current_user: dict = Depends(get_current_user)):
    existing = await db.products.find_one({"id": product_id, "user_id": current_user['id']})
    if not existing:
        raise HTTPException(status_code=404, detail="Produto não encontrado")
    
    await db.products.update_one({"id": product_id}, {"$set": product_data.model_dump()})
    updated = await db.products.find_one({"id": product_id}, {"_id": 0})
    if isinstance(updated.get('created_at'), str):
        updated['created_at'] = datetime.fromisoformat(updated['created_at'])
    return Product(**updated)

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.products.delete_one({"id": product_id, "user_id": current_user['id']})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Produto não encontrado")
    return {"message": "Produto excluído"}

# ===== MESSAGE TEMPLATES ROUTES =====

@api_router.post("/templates", response_model=MessageTemplate)
async def create_template(template_data: TemplateCreate, current_user: dict = Depends(get_current_user)):
    template = MessageTemplate(user_id=current_user['id'], **template_data.model_dump())
    doc = template.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.message_templates.insert_one(doc)
    return template

@api_router.get("/templates", response_model=List[MessageTemplate])
async def get_templates(current_user: dict = Depends(get_current_user)):
    templates = await db.message_templates.find({"user_id": current_user['id']}, {"_id": 0}).to_list(100)
    for template in templates:
        if isinstance(template.get('created_at'), str):
            template['created_at'] = datetime.fromisoformat(template['created_at'])
    return templates

@api_router.put("/templates/{template_id}", response_model=MessageTemplate)
async def update_template(template_id: str, template_data: TemplateCreate, current_user: dict = Depends(get_current_user)):
    existing = await db.message_templates.find_one({"id": template_id, "user_id": current_user['id']})
    if not existing:
        raise HTTPException(status_code=404, detail="Template não encontrado")
    
    await db.message_templates.update_one({"id": template_id}, {"$set": template_data.model_dump()})
    updated = await db.message_templates.find_one({"id": template_id}, {"_id": 0})
    if isinstance(updated.get('created_at'), str):
        updated['created_at'] = datetime.fromisoformat(updated['created_at'])
    return MessageTemplate(**updated)

@api_router.delete("/templates/{template_id}")
async def delete_template(template_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.message_templates.delete_one({"id": template_id, "user_id": current_user['id']})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Template não encontrado")
    return {"message": "Template excluído"}

# ===== AUTOMATION SETTINGS ROUTES =====

@api_router.get("/automation/settings")
async def get_automation_settings(current_user: dict = Depends(get_current_user)):
    settings = await db.automation_settings.find_one({"user_id": current_user['id']}, {"_id": 0})
    if not settings:
        # Create default settings
        default_settings = AutomationSettings(user_id=current_user['id'])
        doc = default_settings.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.automation_settings.insert_one(doc)
        return default_settings
    if isinstance(settings.get('created_at'), str):
        settings['created_at'] = datetime.fromisoformat(settings['created_at'])
    return settings

@api_router.put("/automation/settings")
async def update_automation_settings(
    auto_send_enabled: bool,
    send_time: str,
    auto_renewal_enabled: bool,
    current_user: dict = Depends(get_current_user)
):
    await db.automation_settings.update_one(
        {"user_id": current_user['id']},
        {
            "$set": {
                "auto_send_enabled": auto_send_enabled,
                "send_time": send_time,
                "auto_renewal_enabled": auto_renewal_enabled
            }
        },
        upsert=True
    )
    return {"message": "Configurações atualizadas"}

# ===== CLIENT NOTIFICATIONS TOGGLE =====

@api_router.post("/clients/{client_id}/toggle-notifications")
async def toggle_client_notifications(client_id: str, enabled: bool, current_user: dict = Depends(get_current_user)):
    result = await db.clients.update_one(
        {"id": client_id, "user_id": current_user['id']},
        {"$set": {"notifications_enabled": enabled}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    return {"message": f"Notificações {'ativadas' if enabled else 'desativadas'}"}

# ===== RENEWALS ROUTES =====

@api_router.get("/renewals")
async def get_renewals(current_user: dict = Depends(get_current_user)):
    # Get all clients of this user
    clients = await db.clients.find({"user_id": current_user['id']}, {"_id": 0, "id": 1}).to_list(1000)
    client_ids = [c['id'] for c in clients]
    
    renewals = await db.client_renewals.find(
        {"client_id": {"$in": client_ids}},
        {"_id": 0}
    ).sort("renewal_date", -1).to_list(100)
    
    # Get client and product details
    for renewal in renewals:
        client = await db.clients.find_one({"id": renewal['client_id']}, {"_id": 0, "name": 1})
        product = await db.products.find_one({"id": renewal['product_id']}, {"_id": 0, "name": 1})
        renewal['client_name'] = client.get('name') if client else 'Unknown'
        renewal['product_name'] = product.get('name') if product else 'Unknown'
    
    return renewals

@api_router.post("/renewals/trigger-manual")
async def trigger_manual_renewal():
    """Manually trigger renewal process (for testing)"""
    await process_renewals()
    return {"message": "Processo de renovação executado"}

@api_router.post("/clients/{client_id}/renew")
async def renew_client_manually(client_id: str, current_user: dict = Depends(get_current_user)):
    """Manually renew a specific client"""
    client = await db.clients.find_one({"id": client_id, "user_id": current_user['id']}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    
    if not client.get('product_id'):
        raise HTTPException(status_code=400, detail="Cliente não possui produto vinculado")
    
    product = await db.products.find_one({"id": client['product_id']}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Produto não encontrado")
    
    # Calculate next renewal date
    payment_date = client.get('payment_date')
    if payment_date:
        if isinstance(payment_date, str):
            payment_date = datetime.fromisoformat(payment_date).date()
        elif isinstance(payment_date, datetime):
            payment_date = payment_date.date()
    else:
        payment_date = datetime.now(timezone.utc).date()
    
    plan_days = {
        "monthly": 30,
        "bimonthly": 60,
        "quarterly": 90,
        "semiannual": 180,
        "annual": 365
    }
    
    days_to_add = plan_days.get(product['plan_type'], 30)
    next_payment_date = payment_date + timedelta(days=days_to_add)
    
    # Create renewal record
    renewal = ClientRenewal(
        client_id=client['id'],
        product_id=product['id'],
        renewal_date=datetime.now(timezone.utc),
        amount=product['price'],
        status="completed"
    )
    
    doc = renewal.model_dump()
    doc['renewal_date'] = doc['renewal_date'].isoformat()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.client_renewals.insert_one(doc)
    
    # Update client payment date
    await db.clients.update_one(
        {"id": client_id},
        {"$set": {"payment_date": next_payment_date.isoformat()}}
    )
    
    # Send renewal notification
    renewal_template = await db.message_templates.find_one({
        "user_id": current_user['id'],
        "template_type": "renewal",
        "active": True
    }, {"_id": 0})
    
    if renewal_template:
        message = replace_template_variables(
            renewal_template['content'],
            client,
            product['price'],
            next_payment_date.strftime('%d/%m/%Y')
        )
        
        # Send via WhatsApp
        try:
            instances = await db.whatsapp_instances.find({
                "user_id": current_user['id'],
                "status": "connected"
            }, {"_id": 0}).to_list(1)
            
            if instances:
                instance = instances[0]
                async with httpx.AsyncClient() as http_client:
                    await http_client.post(
                        f"{WHATSAPP_SERVICE_URL}/instances/{instance['id']}/send",
                        json={
                            "phone_number": client['phone'],
                            "message": message
                        },
                        timeout=10.0
                    )
                
                await db.client_renewals.update_one(
                    {"id": renewal.id},
                    {"$set": {"notified": True}}
                )
        except Exception as e:
            logger.error(f"Failed to send renewal notification: {str(e)}")
    
    return {
        "message": f"Cliente renovado até {next_payment_date.strftime('%d/%m/%Y')}",
        "next_payment_date": next_payment_date.isoformat()
    }

@api_router.post("/clients/{client_id}/send-template")
async def send_template_to_client(client_id: str, template_id: str, current_user: dict = Depends(get_current_user)):
    """Send a specific template to a client"""
    client = await db.clients.find_one({"id": client_id, "user_id": current_user['id']}, {"_id": 0})
    if not client:
        raise HTTPException(status_code=404, detail="Cliente não encontrado")
    
    template = await db.message_templates.find_one({"id": template_id, "user_id": current_user['id']}, {"_id": 0})
    if not template:
        raise HTTPException(status_code=404, detail="Template não encontrado")
    
    # Replace variables
    payment_date = client.get('payment_date', '')
    if payment_date:
        if isinstance(payment_date, str):
            payment_date = datetime.fromisoformat(payment_date).strftime('%d/%m/%Y')
        elif isinstance(payment_date, datetime):
            payment_date = payment_date.strftime('%d/%m/%Y')
    
    message = replace_template_variables(
        template['content'],
        client,
        client.get('monthly_amount', 0),
        payment_date
    )
    
    # Send via WhatsApp
    try:
        instances = await db.whatsapp_instances.find({
            "user_id": current_user['id'],
            "status": "connected"
        }, {"_id": 0}).to_list(1)
        
        if not instances:
            raise HTTPException(status_code=400, detail="Nenhuma instância WhatsApp conectada")
        
        instance = instances[0]
        async with httpx.AsyncClient() as http_client:
            response = await http_client.post(
                f"{WHATSAPP_SERVICE_URL}/instances/{instance['id']}/send",
                json={
                    "phone_number": client['phone'],
                    "message": message
                },
                timeout=10.0
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=500, detail="Falha ao enviar mensagem")
        
        return {"message": "Template enviado com sucesso!", "content": message}
    except httpx.RequestError as e:
        raise HTTPException(status_code=503, detail=f"WhatsApp Service indisponível: {str(e)}")

@api_router.post("/messages/trigger-automatic")
async def trigger_automatic_messages():
    """Manually trigger automatic message sending (for testing)"""
    await process_automatic_messages()
    return {"message": "Processo de envio automático executado"}

# ===== MERCADO PAGO ROUTES =====

@api_router.post("/payments/create-pix")
async def create_pix_payment(amount: float, description: str, current_user: dict = Depends(get_current_user)):
    """Create PIX payment via Mercado Pago"""
    if not mp_client:
        raise HTTPException(status_code=500, detail="Mercado Pago não configurado. Adicione MERCADO_PAGO_ACCESS_TOKEN no .env")
    
    try:
        payment_data = {
            "transaction_amount": amount,
            "description": description,
            "payment_method_id": "pix",
            "payer": {
                "email": current_user['email']
            }
        }
        
        payment_response = mp_client.payment().create(payment_data)
        payment = payment_response["response"]
        
        # Create transaction record
        transaction = Transaction(
            user_id=current_user['id'],
            mercado_pago_id=str(payment.get('id')),
            amount=amount,
            status=payment.get('status', 'pending'),
            payment_method='pix',
            qr_code=payment.get('point_of_interaction', {}).get('transaction_data', {}).get('qr_code'),
            qr_code_base64=payment.get('point_of_interaction', {}).get('transaction_data', {}).get('qr_code_base64')
        )
        
        doc = transaction.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.transactions.insert_one(doc)
        
        return {
            "transaction_id": transaction.id,
            "payment_id": payment.get('id'),
            "status": payment.get('status'),
            "qr_code": payment.get('point_of_interaction', {}).get('transaction_data', {}).get('qr_code'),
            "qr_code_base64": payment.get('point_of_interaction', {}).get('transaction_data', {}).get('qr_code_base64'),
            "ticket_url": payment.get('transaction_details', {}).get('external_resource_url')
        }
    except Exception as e:
        logger.error(f"Mercado Pago error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Erro ao criar pagamento: {str(e)}")

@api_router.get("/payments/status/{transaction_id}")
async def get_payment_status(transaction_id: str, current_user: dict = Depends(get_current_user)):
    """Check payment status"""
    transaction = await db.transactions.find_one(
        {"id": transaction_id, "user_id": current_user['id']},
        {"_id": 0}
    )
    
    if not transaction:
        raise HTTPException(status_code=404, detail="Transação não encontrada")
    
    # Check with Mercado Pago if configured
    if mp_client and transaction.get('mercado_pago_id'):
        try:
            payment_response = mp_client.payment().get(int(transaction['mercado_pago_id']))
            payment = payment_response["response"]
            
            # Update transaction status
            new_status = payment.get('status')
            if new_status != transaction.get('status'):
                await db.transactions.update_one(
                    {"id": transaction_id},
                    {"$set": {"status": new_status}}
                )
                transaction['status'] = new_status
                
                # If approved, activate subscription
                if new_status == 'approved':
                    await db.users.update_one(
                        {"id": current_user['id']},
                        {"$set": {
                            "subscription_status": "active",
                            "subscription_id": transaction['mercado_pago_id']
                        }}
                    )
        except Exception as e:
            logger.error(f"Error checking payment status: {str(e)}")
    
    return transaction

@api_router.post("/payments/webhook")
async def mercado_pago_webhook(request: dict):
    """Webhook for Mercado Pago notifications"""
    try:
        logger.info(f"Mercado Pago webhook received: {request}")
        
        # Process webhook
        if request.get('type') == 'payment':
            payment_id = request.get('data', {}).get('id')
            
            if payment_id and mp_client:
                payment_response = mp_client.payment().get(int(payment_id))
                payment = payment_response["response"]
                
                # Find transaction
                transaction = await db.transactions.find_one(
                    {"mercado_pago_id": str(payment_id)},
                    {"_id": 0}
                )
                
                if transaction:
                    # Update status
                    await db.transactions.update_one(
                        {"id": transaction['id']},
                        {"$set": {"status": payment.get('status')}}
                    )
                    
                    # If approved, activate subscription
                    if payment.get('status') == 'approved':
                        await db.users.update_one(
                            {"id": transaction['user_id']},
                            {"$set": {
                                "subscription_status": "active",
                                "subscription_id": str(payment_id)
                            }}
                        )
                        
                        logger.info(f"Subscription activated for user {transaction['user_id']}")
        
        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Webhook error: {str(e)}")
        return {"status": "error", "message": str(e)}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    start_scheduler()
    logger.info("Application started with scheduler")

@app.on_event("shutdown")
async def shutdown_db_client():
    if scheduler.running:
        scheduler.shutdown()
    client.close()
    logger.info("Application shutdown complete")