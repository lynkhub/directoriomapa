from fastapi import FastAPI, APIRouter, HTTPException, Query, UploadFile, File, Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
import requests
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# ============== OBJECT STORAGE ==============
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "lynk-ixtapa"
_storage_key = None

MIME_TYPES = {
    "jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png",
    "gif": "image/gif", "webp": "image/webp",
}


def init_storage():
    """Call once; returns a session-scoped, reusable storage_key."""
    global _storage_key
    if _storage_key:
        return _storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120,
    )
    resp.raise_for_status()
    return resp.json()


def get_object(path: str):
    key = init_storage()
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=60,
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ============== MODELS ==============

class SocialLinks(BaseModel):
    facebook: Optional[str] = None
    instagram: Optional[str] = None
    twitter: Optional[str] = None
    website: Optional[str] = None
    whatsapp: Optional[str] = None

class BusinessHours(BaseModel):
    monday: Optional[str] = None
    tuesday: Optional[str] = None
    wednesday: Optional[str] = None
    thursday: Optional[str] = None
    friday: Optional[str] = None
    saturday: Optional[str] = None
    sunday: Optional[str] = None

class Business(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    category: str
    description: Optional[str] = None
    address: str
    latitude: float
    longitude: float
    phone: Optional[str] = None
    email: Optional[str] = None
    images: List[str] = []
    social_links: Optional[SocialLinks] = None
    hours: Optional[BusinessHours] = None
    rating: float = 0.0
    review_count: int = 0
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BusinessCreate(BaseModel):
    name: str
    category: str
    description: Optional[str] = None
    address: str
    latitude: float
    longitude: float
    phone: Optional[str] = None
    email: Optional[str] = None
    images: List[str] = []
    social_links: Optional[SocialLinks] = None
    hours: Optional[BusinessHours] = None
    rating: float = 0.0
    review_count: int = 0

class BusinessUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    images: Optional[List[str]] = None
    social_links: Optional[SocialLinks] = None
    hours: Optional[BusinessHours] = None
    rating: Optional[float] = None
    review_count: Optional[int] = None
    is_active: Optional[bool] = None

class Category(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    icon: str
    color: str
    order: int = 0

class CategoryCreate(BaseModel):
    name: str
    icon: str
    color: str
    order: int = 0

# ============== ROUTES ==============

@api_router.get("/")
async def root():
    return {"message": "LYNK IXTAPA API - Directorio de Negocios"}

# === FILE UPLOAD ROUTES ===

@api_router.post("/upload")
async def upload_image(file: UploadFile = File(...)):
    ext = (file.filename.rsplit(".", 1)[-1] if "." in file.filename else "bin").lower()
    if ext not in MIME_TYPES:
        raise HTTPException(status_code=400, detail="Formato no soportado. Usa JPG, PNG, GIF o WEBP.")

    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="La imagen supera el límite de 10MB.")

    content_type = MIME_TYPES[ext]
    path = f"{APP_NAME}/uploads/{uuid.uuid4()}.{ext}"
    try:
        result = put_object(path, data, content_type)
    except Exception as e:
        logger.error(f"Upload failed: {e}")
        raise HTTPException(status_code=500, detail="Error al subir la imagen.")

    stored_path = result["path"]
    await db.files.insert_one({
        "id": str(uuid.uuid4()),
        "storage_path": stored_path,
        "original_filename": file.filename,
        "content_type": content_type,
        "size": result.get("size", len(data)),
        "is_deleted": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })

    return {"url": f"/api/files/{stored_path}"}


@api_router.get("/files/{path:path}")
async def serve_file(path: str):
    record = await db.files.find_one({"storage_path": path, "is_deleted": False})
    if not record:
        raise HTTPException(status_code=404, detail="Archivo no encontrado")
    try:
        data, content_type = get_object(path)
    except Exception as e:
        logger.error(f"Download failed: {e}")
        raise HTTPException(status_code=404, detail="Archivo no encontrado")
    return Response(
        content=data,
        media_type=record.get("content_type", content_type),
        headers={"Cache-Control": "public, max-age=31536000"},
    )

# === BUSINESS ROUTES ===

@api_router.get("/businesses", response_model=List[Business])
async def get_businesses(
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    active_only: bool = Query(True)
):
    query = {}
    
    if active_only:
        query["is_active"] = True
    
    if category:
        query["category"] = category
    
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
            {"address": {"$regex": search, "$options": "i"}}
        ]
    
    businesses = await db.businesses.find(query, {"_id": 0}).to_list(1000)
    
    for biz in businesses:
        if isinstance(biz.get('created_at'), str):
            biz['created_at'] = datetime.fromisoformat(biz['created_at'])
        if isinstance(biz.get('updated_at'), str):
            biz['updated_at'] = datetime.fromisoformat(biz['updated_at'])
    
    return businesses

@api_router.get("/businesses/{business_id}", response_model=Business)
async def get_business(business_id: str):
    business = await db.businesses.find_one({"id": business_id}, {"_id": 0})
    if not business:
        raise HTTPException(status_code=404, detail="Negocio no encontrado")
    
    if isinstance(business.get('created_at'), str):
        business['created_at'] = datetime.fromisoformat(business['created_at'])
    if isinstance(business.get('updated_at'), str):
        business['updated_at'] = datetime.fromisoformat(business['updated_at'])
    
    return business

@api_router.post("/businesses", response_model=Business)
async def create_business(input: BusinessCreate):
    business_dict = input.model_dump()
    business_obj = Business(**business_dict)
    
    doc = business_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    
    await db.businesses.insert_one(doc)
    return business_obj

@api_router.put("/businesses/{business_id}", response_model=Business)
async def update_business(business_id: str, input: BusinessUpdate):
    existing = await db.businesses.find_one({"id": business_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Negocio no encontrado")
    
    update_data = {k: v for k, v in input.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.businesses.update_one(
        {"id": business_id},
        {"$set": update_data}
    )
    
    updated = await db.businesses.find_one({"id": business_id}, {"_id": 0})
    
    if isinstance(updated.get('created_at'), str):
        updated['created_at'] = datetime.fromisoformat(updated['created_at'])
    if isinstance(updated.get('updated_at'), str):
        updated['updated_at'] = datetime.fromisoformat(updated['updated_at'])
    
    return updated

@api_router.delete("/businesses/{business_id}")
async def delete_business(business_id: str):
    result = await db.businesses.delete_one({"id": business_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Negocio no encontrado")
    return {"message": "Negocio eliminado exitosamente"}

# === CATEGORY ROUTES ===

@api_router.get("/categories", response_model=List[Category])
async def get_categories():
    categories = await db.categories.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    return categories

@api_router.post("/categories", response_model=Category)
async def create_category(input: CategoryCreate):
    category_dict = input.model_dump()
    category_obj = Category(**category_dict)
    
    doc = category_obj.model_dump()
    await db.categories.insert_one(doc)
    return category_obj

@api_router.delete("/categories/{category_id}")
async def delete_category(category_id: str):
    result = await db.categories.delete_one({"id": category_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Categoría no encontrada")
    return {"message": "Categoría eliminada exitosamente"}

# === SEED DATA ===

@api_router.post("/seed")
async def seed_data():
    """Seed initial categories and sample businesses for Ixtapa"""
    
    # Clear existing data
    await db.categories.delete_many({})
    await db.businesses.delete_many({})
    
    # Categories
    categories = [
        {"id": str(uuid.uuid4()), "name": "Restaurantes", "icon": "utensils", "color": "#DC2626", "order": 1},
        {"id": str(uuid.uuid4()), "name": "Hoteles", "icon": "hotel", "color": "#2563EB", "order": 2},
        {"id": str(uuid.uuid4()), "name": "Bares y Antros", "icon": "wine", "color": "#7C3AED", "order": 3},
        {"id": str(uuid.uuid4()), "name": "Tiendas", "icon": "shopping-bag", "color": "#059669", "order": 4},
        {"id": str(uuid.uuid4()), "name": "Servicios", "icon": "wrench", "color": "#D97706", "order": 5},
        {"id": str(uuid.uuid4()), "name": "Tours", "icon": "compass", "color": "#0891B2", "order": 6},
        {"id": str(uuid.uuid4()), "name": "Playas", "icon": "umbrella-beach", "color": "#F59E0B", "order": 7},
    ]
    
    await db.categories.insert_many(categories)
    
    # Sample businesses in Ixtapa
    now = datetime.now(timezone.utc).isoformat()
    businesses = [
        {
            "id": str(uuid.uuid4()),
            "name": "Becofino",
            "category": "Restaurantes",
            "description": "Restaurante italiano con vista al mar. Especialidad en pastas frescas y mariscos.",
            "address": "Marina Ixtapa, Ixtapa Zihuatanejo",
            "latitude": 17.6677,
            "longitude": -101.6151,
            "phone": "+52 755 553 1770",
            "email": "reservaciones@becofino.com",
            "images": ["https://images.unsplash.com/photo-1611262359546-64e2822b2ab5?w=800"],
            "social_links": {"facebook": "https://facebook.com/becofino", "instagram": "https://instagram.com/becofino", "website": "https://becofino.com"},
            "hours": {"monday": "12:00 - 23:00", "tuesday": "12:00 - 23:00", "wednesday": "12:00 - 23:00", "thursday": "12:00 - 23:00", "friday": "12:00 - 00:00", "saturday": "12:00 - 00:00", "sunday": "12:00 - 22:00"},
            "rating": 4.7,
            "review_count": 234,
            "is_active": True,
            "created_at": now,
            "updated_at": now
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Tacos Rosy",
            "category": "Restaurantes",
            "description": "Los mejores tacos de mariscos en Ixtapa. Prueba los tacos de camarón y pescado.",
            "address": "Blvd. Ixtapa S/N, Zona Hotelera",
            "latitude": 17.6612,
            "longitude": -101.6028,
            "phone": "+52 755 553 2847",
            "email": None,
            "images": ["https://images.unsplash.com/photo-1600315958029-b922dee42ac2?w=800"],
            "social_links": {"facebook": "https://facebook.com/tacosrosy", "whatsapp": "+527555532847"},
            "hours": {"monday": "10:00 - 20:00", "tuesday": "10:00 - 20:00", "wednesday": "10:00 - 20:00", "thursday": "10:00 - 20:00", "friday": "10:00 - 21:00", "saturday": "10:00 - 21:00", "sunday": "10:00 - 18:00"},
            "rating": 4.8,
            "review_count": 456,
            "is_active": True,
            "created_at": now,
            "updated_at": now
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Las Brisas Ixtapa",
            "category": "Hoteles",
            "description": "Resort de lujo con suites privadas, cada una con alberca propia y vista al océano.",
            "address": "Playa Vista Hermosa, Ixtapa",
            "latitude": 17.6598,
            "longitude": -101.6234,
            "phone": "+52 755 553 2121",
            "email": "reservaciones@bfranchisebrisas.com",
            "images": ["https://images.unsplash.com/photo-1733253870379-13f81d69ceb2?w=800"],
            "social_links": {"website": "https://bfranchisehotels.com/lasbrisas-ixtapa", "instagram": "https://instagram.com/lasbrisasixtapa", "facebook": "https://facebook.com/lasbrisasixtapa"},
            "hours": {"monday": "24 horas", "tuesday": "24 horas", "wednesday": "24 horas", "thursday": "24 horas", "friday": "24 horas", "saturday": "24 horas", "sunday": "24 horas"},
            "rating": 4.9,
            "review_count": 892,
            "is_active": True,
            "created_at": now,
            "updated_at": now
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Barceló Ixtapa",
            "category": "Hoteles",
            "description": "Hotel todo incluido con acceso directo a la playa y múltiples restaurantes.",
            "address": "Blvd. Ixtapa S/N, Zona Hotelera",
            "latitude": 17.6645,
            "longitude": -101.6089,
            "phone": "+52 755 555 2000",
            "email": "ixtapa@barcelo.com",
            "images": ["https://images.unsplash.com/photo-1733253870394-d7feafd52891?w=800"],
            "social_links": {"website": "https://barcelo.com/ixtapa", "instagram": "https://instagram.com/barceloixtapa"},
            "hours": {"monday": "24 horas", "tuesday": "24 horas", "wednesday": "24 horas", "thursday": "24 horas", "friday": "24 horas", "saturday": "24 horas", "sunday": "24 horas"},
            "rating": 4.5,
            "review_count": 1567,
            "is_active": True,
            "created_at": now,
            "updated_at": now
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Señor Frog's Ixtapa",
            "category": "Bares y Antros",
            "description": "El legendario bar con la mejor fiesta, música en vivo y shows temáticos.",
            "address": "Centro Comercial Los Patios, Ixtapa",
            "latitude": 17.6623,
            "longitude": -101.6067,
            "phone": "+52 755 553 2282",
            "email": None,
            "images": ["https://images.unsplash.com/photo-1696798559340-ad395e783816?w=800"],
            "social_links": {"facebook": "https://facebook.com/senorfrogs", "instagram": "https://instagram.com/senorfrogsixtapa"},
            "hours": {"monday": "Cerrado", "tuesday": "18:00 - 02:00", "wednesday": "18:00 - 02:00", "thursday": "18:00 - 02:00", "friday": "18:00 - 04:00", "saturday": "18:00 - 04:00", "sunday": "18:00 - 00:00"},
            "rating": 4.3,
            "review_count": 789,
            "is_active": True,
            "created_at": now,
            "updated_at": now
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Playa El Palmar",
            "category": "Playas",
            "description": "La playa principal de Ixtapa con arena dorada, perfecta para nadar y deportes acuáticos.",
            "address": "Zona Hotelera, Ixtapa",
            "latitude": 17.6650,
            "longitude": -101.6100,
            "phone": None,
            "email": None,
            "images": ["https://images.unsplash.com/photo-1698430185962-cbbdc7797f5a?w=800"],
            "social_links": None,
            "hours": {"monday": "06:00 - 20:00", "tuesday": "06:00 - 20:00", "wednesday": "06:00 - 20:00", "thursday": "06:00 - 20:00", "friday": "06:00 - 20:00", "saturday": "06:00 - 20:00", "sunday": "06:00 - 20:00"},
            "rating": 4.8,
            "review_count": 2341,
            "is_active": True,
            "created_at": now,
            "updated_at": now
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Picante Cruises",
            "category": "Tours",
            "description": "Tours en catamarán a Isla Ixtapa con snorkel, comida y barra libre.",
            "address": "Marina Ixtapa, Muelle 2",
            "latitude": 17.6680,
            "longitude": -101.6160,
            "phone": "+52 755 554 2694",
            "email": "info@picantecruises.com",
            "images": ["https://images.unsplash.com/photo-1616394588333-86ef53cbd39e?w=800"],
            "social_links": {"website": "https://picantecruises.com", "instagram": "https://instagram.com/picantecruises", "whatsapp": "+527555542694"},
            "hours": {"monday": "09:00 - 17:00", "tuesday": "09:00 - 17:00", "wednesday": "09:00 - 17:00", "thursday": "09:00 - 17:00", "friday": "09:00 - 17:00", "saturday": "09:00 - 17:00", "sunday": "09:00 - 17:00"},
            "rating": 4.6,
            "review_count": 543,
            "is_active": True,
            "created_at": now,
            "updated_at": now
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Farmacia Guadalajara",
            "category": "Servicios",
            "description": "Farmacia con atención 24 horas, medicamentos y artículos de primera necesidad.",
            "address": "Centro Comercial La Puerta, Ixtapa",
            "latitude": 17.6590,
            "longitude": -101.6020,
            "phone": "+52 755 553 0440",
            "email": None,
            "images": [],
            "social_links": {"website": "https://farmaciasguadalajara.com"},
            "hours": {"monday": "24 horas", "tuesday": "24 horas", "wednesday": "24 horas", "thursday": "24 horas", "friday": "24 horas", "saturday": "24 horas", "sunday": "24 horas"},
            "rating": 4.2,
            "review_count": 123,
            "is_active": True,
            "created_at": now,
            "updated_at": now
        },
        {
            "id": str(uuid.uuid4()),
            "name": "La Perla Ixtapa",
            "category": "Tiendas",
            "description": "Boutique de artesanías mexicanas, joyería y recuerdos de plata.",
            "address": "Centro Comercial Los Patios, Local 12",
            "latitude": 17.6625,
            "longitude": -101.6062,
            "phone": "+52 755 553 1892",
            "email": "info@laperlaixtapa.com",
            "images": [],
            "social_links": {"instagram": "https://instagram.com/laperlaixtapa", "facebook": "https://facebook.com/laperlaixtapa"},
            "hours": {"monday": "10:00 - 21:00", "tuesday": "10:00 - 21:00", "wednesday": "10:00 - 21:00", "thursday": "10:00 - 21:00", "friday": "10:00 - 22:00", "saturday": "10:00 - 22:00", "sunday": "11:00 - 19:00"},
            "rating": 4.4,
            "review_count": 89,
            "is_active": True,
            "created_at": now,
            "updated_at": now
        }
    ]
    
    await db.businesses.insert_many(businesses)
    
    return {
        "message": "Datos iniciales creados",
        "categories": len(categories),
        "businesses": len(businesses)
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def startup_storage():
    try:
        init_storage()
        logger.info("Object storage initialized")
    except Exception as e:
        logger.error(f"Storage init failed: {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
