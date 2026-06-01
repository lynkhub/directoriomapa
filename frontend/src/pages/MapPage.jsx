import { useState, useEffect, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import axios from "axios";
import { Search, MapPin, Phone, Navigation, Star, ExternalLink, QrCode, Settings, X, Clock, Globe, MessageCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../components/ui/dialog";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "../components/ui/drawer";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll-area";
import { useNavigate } from "react-router-dom";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Ixtapa coordinates
const IXTAPA_CENTER = [17.6635, -101.6085];
const DEFAULT_ZOOM = 14;

// WhatsApp contact for business owners
const WHATSAPP_NUMBER = "527551049666";
const WHATSAPP_MESSAGE = "¡Hola! Quiero conectar mi negocio con LYNK para aparecer en el mapa.";
const openConnectWhatsApp = () => {
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`, "_blank");
};

// Logo URLs
const LYNK_LOGO = "https://customer-assets.emergentagent.com/job_a0d78d00-0e00-43b3-9827-323306140fe0/artifacts/5827w7nf_4e8436d6bdafe56600e9e653fe7352d1.png";

// Category icon mapping (FontAwesome classes to Lucide)
const categoryIcons = {
  "Restaurantes": "🍽️",
  "Hoteles": "🏨",
  "Bares y Antros": "🍸",
  "Tiendas": "🛍️",
  "Servicios": "🔧",
  "Tours": "🧭",
  "Playas": "🏖️"
};

const categoryColors = {
  "Restaurantes": "#DC2626",
  "Hoteles": "#2563EB",
  "Bares y Antros": "#7C3AED",
  "Tiendas": "#059669",
  "Servicios": "#D97706",
  "Tours": "#0891B2",
  "Playas": "#F59E0B"
};

// Create custom marker icon
const createMarkerIcon = (category) => {
  const color = categoryColors[category] || "#D00000";
  const icon = categoryIcons[category] || "📍";
  
  return L.divIcon({
    className: "custom-marker-wrapper",
    html: `
      <div class="custom-marker" style="background-color: ${color};">
        <span style="font-size: 16px;">${icon}</span>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40]
  });
};

// Star Rating Component
const StarRating = ({ rating, reviewCount }) => {
  const stars = [];
  const fullStars = Math.floor(rating);
  const hasHalf = rating % 1 >= 0.5;
  
  for (let i = 0; i < 5; i++) {
    if (i < fullStars) {
      stars.push(<Star key={i} className="w-4 h-4 fill-yellow-500 text-yellow-500" />);
    } else if (i === fullStars && hasHalf) {
      stars.push(<Star key={i} className="w-4 h-4 fill-yellow-500/50 text-yellow-500" />);
    } else {
      stars.push(<Star key={i} className="w-4 h-4 text-zinc-600" />);
    }
  }
  
  return (
    <div className="flex items-center gap-2">
      <div className="flex">{stars}</div>
      <span className="text-sm text-white font-semibold">{rating.toFixed(1)}</span>
      <span className="text-sm text-zinc-400">({reviewCount} reseñas)</span>
    </div>
  );
};

// Business Detail Modal/Drawer Content
const BusinessDetail = ({ business, onClose }) => {
  if (!business) return null;
  
  const getDayName = (day) => {
    const days = {
      monday: "Lunes", tuesday: "Martes", wednesday: "Miércoles",
      thursday: "Jueves", friday: "Viernes", saturday: "Sábado", sunday: "Domingo"
    };
    return days[day] || day;
  };
  
  const openDirections = () => {
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${business.latitude},${business.longitude}`, "_blank");
  };
  
  const callPhone = () => {
    if (business.phone) {
      window.open(`tel:${business.phone}`, "_self");
    }
  };
  
  const openWhatsApp = () => {
    const whatsapp = business.social_links?.whatsapp;
    if (whatsapp) {
      const number = whatsapp.replace(/\D/g, "");
      window.open(`https://wa.me/${number}`, "_blank");
    }
  };
  
  return (
    <div className="animate-fade-in">
      {/* Image */}
      {business.images && business.images.length > 0 ? (
        <div className="relative h-48 md:h-64 overflow-hidden">
          <img 
            src={business.images[0]} 
            alt={business.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
          <div 
            className="absolute top-4 left-4 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wide text-white"
            style={{ backgroundColor: categoryColors[business.category] || "#D00000" }}
          >
            {categoryIcons[business.category]} {business.category}
          </div>
        </div>
      ) : (
        <div 
          className="h-32 flex items-center justify-center"
          style={{ backgroundColor: categoryColors[business.category] || "#D00000" }}
        >
          <span className="text-5xl">{categoryIcons[business.category]}</span>
        </div>
      )}
      
      <div className="p-5 space-y-5">
        {/* Title & Rating */}
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-2" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
            {business.name}
          </h2>
          <StarRating rating={business.rating} reviewCount={business.review_count} />
        </div>
        
        {/* Address */}
        <div className="flex items-start gap-3 text-zinc-300">
          <MapPin className="w-5 h-5 mt-0.5 text-red-500 flex-shrink-0" />
          <span>{business.address}</span>
        </div>
        
        {/* Description */}
        {business.description && (
          <p className="text-zinc-400 leading-relaxed">{business.description}</p>
        )}
        
        {/* Contact Buttons */}
        <div className="flex gap-3">
          {business.phone && (
            <Button 
              onClick={callPhone}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white rounded-xl h-12"
              data-testid="call-button"
            >
              <Phone className="w-4 h-4 mr-2" />
              Llamar
            </Button>
          )}
          <Button 
            onClick={openDirections}
            variant="outline"
            className="flex-1 border-zinc-700 text-white hover:bg-zinc-800 rounded-xl h-12"
            data-testid="directions-button"
          >
            <Navigation className="w-4 h-4 mr-2" />
            Cómo llegar
          </Button>
        </div>
        
        {/* WhatsApp */}
        {business.social_links?.whatsapp && (
          <Button 
            onClick={openWhatsApp}
            className="w-full bg-green-600 hover:bg-green-700 text-white rounded-xl h-12"
            data-testid="whatsapp-button"
          >
            <MessageCircle className="w-4 h-4 mr-2" />
            WhatsApp
          </Button>
        )}
        
        {/* Hours */}
        {business.hours && (
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-white font-semibold">
              <Clock className="w-4 h-4 text-zinc-400" />
              Horarios
            </h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {Object.entries(business.hours).map(([day, hours]) => (
                hours && (
                  <div key={day} className="flex justify-between text-zinc-400">
                    <span className="font-medium text-zinc-300">{getDayName(day)}:</span>
                    <span>{hours}</span>
                  </div>
                )
              ))}
            </div>
          </div>
        )}
        
        {/* Social Links */}
        {business.social_links && (
          <div className="flex flex-wrap gap-2 pt-2">
            {business.social_links.website && (
              <a 
                href={business.social_links.website} 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-full text-sm text-zinc-300 transition-colors"
              >
                <Globe className="w-4 h-4" /> Web
              </a>
            )}
            {business.social_links.facebook && (
              <a 
                href={business.social_links.facebook} 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-full text-sm text-zinc-300 transition-colors"
              >
                Facebook
              </a>
            )}
            {business.social_links.instagram && (
              <a 
                href={business.social_links.instagram} 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-full text-sm text-zinc-300 transition-colors"
              >
                Instagram
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// Map Controller Component
const MapController = ({ selectedBusiness }) => {
  const map = useMap();
  
  useEffect(() => {
    if (selectedBusiness) {
      map.flyTo([selectedBusiness.latitude, selectedBusiness.longitude], 16, {
        duration: 0.8
      });
    }
  }, [selectedBusiness, map]);
  
  return null;
};

// Main Map Page Component
export default function MapPage() {
  const navigate = useNavigate();
  const [businesses, setBusinesses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedBusiness, setSelectedBusiness] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 768);
  const [showBanner, setShowBanner] = useState(true);
  
  // Handle window resize
  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  
  // Fetch data
  const fetchData = useCallback(async () => {
    try {
      const [bizRes, catRes] = await Promise.all([
        axios.get(`${API}/businesses`, {
          params: {
            category: selectedCategory || undefined,
            search: searchQuery || undefined
          }
        }),
        axios.get(`${API}/categories`)
      ]);
      setBusinesses(bizRes.data);
      setCategories(catRes.data);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, searchQuery]);
  
  useEffect(() => {
    fetchData();
  }, [fetchData]);
  
  // Seed data on first load if empty
  useEffect(() => {
    const seedIfEmpty = async () => {
      try {
        const res = await axios.get(`${API}/businesses`);
        if (res.data.length === 0) {
          await axios.post(`${API}/seed`);
          fetchData();
        }
      } catch (error) {
        console.error("Error checking/seeding data:", error);
      }
    };
    seedIfEmpty();
  }, []);
  
  const handleMarkerClick = (business) => {
    setSelectedBusiness(business);
    if (!isDesktop) {
      setIsDrawerOpen(true);
    }
  };
  
  const handleCloseDetail = () => {
    setSelectedBusiness(null);
    setIsDrawerOpen(false);
  };
  
  const handleCategoryClick = (categoryName) => {
    setSelectedCategory(selectedCategory === categoryName ? null : categoryName);
  };
  
  if (loading) {
    return (
      <div className="loading-container" data-testid="loading-screen">
        <img src={LYNK_LOGO} alt="LYNK" className="h-16 mb-8 animate-pulse-subtle" />
        <div className="loading-spinner" />
        <p className="mt-4 text-zinc-500">Cargando directorio...</p>
      </div>
    );
  }
  
  return (
    <div className="app-container" data-testid="map-page">
      {/* Map */}
      <div className="map-container">
        <MapContainer
          center={IXTAPA_CENTER}
          zoom={DEFAULT_ZOOM}
          style={{ height: "100%", width: "100%" }}
          zoomControl={false}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            maxZoom={19}
          />
          
          <MapController selectedBusiness={selectedBusiness} />
          
          {businesses.map((business) => (
            <Marker
              key={business.id}
              position={[business.latitude, business.longitude]}
              icon={createMarkerIcon(business.category)}
              eventHandlers={{
                click: () => handleMarkerClick(business)
              }}
            >
              {isDesktop && (
                <Popup>
                  <div className="business-card animate-slide-up" data-testid={`business-popup-${business.id}`}>
                    {business.images && business.images.length > 0 && (
                      <img 
                        src={business.images[0]} 
                        alt={business.name}
                        className="business-card-image"
                      />
                    )}
                    <div className="business-card-content">
                      <div 
                        className="business-card-category"
                        style={{ backgroundColor: categoryColors[business.category] || "#D00000" }}
                      >
                        {categoryIcons[business.category]} {business.category}
                      </div>
                      <h3 className="business-card-name">{business.name}</h3>
                      <div className="business-card-address">
                        <MapPin className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        <span>{business.address}</span>
                      </div>
                      <div className="business-card-rating">
                        <StarRating rating={business.rating} reviewCount={business.review_count} />
                      </div>
                      <div className="business-card-actions">
                        {business.phone && (
                          <a href={`tel:${business.phone}`} className="action-btn action-btn-primary">
                            <Phone className="w-4 h-4" /> Llamar
                          </a>
                        )}
                        <button 
                          onClick={() => setSelectedBusiness(business)}
                          className="action-btn action-btn-secondary"
                        >
                          <ExternalLink className="w-4 h-4" /> Ver Más
                        </button>
                      </div>
                    </div>
                  </div>
                </Popup>
              )}
            </Marker>
          ))}
        </MapContainer>
      </div>
      
      {/* Search Overlay */}
      <div className="search-overlay">
        <div className="flex items-center gap-4 mb-3">
          <div className="logo-container">
            <img src={LYNK_LOGO} alt="LYNK" data-testid="logo" />
          </div>
          <div className="search-input-wrapper">
            <Search className="search-icon w-5 h-5" />
            <input
              type="text"
              placeholder="Buscar negocios..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
              data-testid="search-input"
            />
          </div>
        </div>
        
        {/* Category Filters */}
        <div className="category-filters" data-testid="category-filters">
          <button
            onClick={() => setSelectedCategory(null)}
            className={`category-chip ${!selectedCategory ? "active" : ""}`}
            data-testid="category-all"
          >
            Todos
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => handleCategoryClick(cat.name)}
              className={`category-chip ${selectedCategory === cat.name ? "active" : ""}`}
              data-testid={`category-${cat.name.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <span 
                className="category-chip-icon" 
                style={{ backgroundColor: cat.color }}
              >
                {categoryIcons[cat.name]}
              </span>
              {cat.name}
            </button>
          ))}
        </div>
      </div>
      
      {/* Floating Buttons */}
      <div className="floating-buttons">
        <button 
          onClick={() => navigate("/qr")}
          className="floating-btn floating-btn-secondary"
          title="Descargar App"
          data-testid="qr-button"
        >
          <QrCode className="w-5 h-5" />
        </button>
        <button 
          onClick={() => navigate("/admin")}
          className="floating-btn floating-btn-secondary"
          title="Administrar"
          data-testid="admin-button"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>
      
      {/* CTA Banner - Conecta tu negocio */}
      {showBanner && (
        <div className="cta-banner" data-testid="cta-banner">
          <button
            onClick={() => setShowBanner(false)}
            className="cta-banner-close"
            data-testid="cta-banner-close"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
          <div>
            <p className="cta-banner-title">¿Tu negocio aún no está aquí?</p>
            <p className="cta-banner-subtitle">Conecta tu negocio con quien lo está buscando</p>
          </div>
          <button
            onClick={openConnectWhatsApp}
            className="cta-banner-btn"
            data-testid="cta-whatsapp-button"
          >
            <MessageCircle className="w-5 h-5" />
            Conectar por WhatsApp
          </button>
        </div>
      )}

      {/* Desktop Modal */}
      {isDesktop && selectedBusiness && (
        <Dialog open={!!selectedBusiness} onOpenChange={handleCloseDetail}>
          <DialogContent className="sm:max-w-lg p-0 bg-zinc-900 border-zinc-800 overflow-hidden">
            <DialogHeader className="sr-only">
              <DialogTitle>{selectedBusiness.name}</DialogTitle>
            </DialogHeader>
            <button 
              onClick={handleCloseDetail}
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/50 hover:bg-black/70 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <ScrollArea className="max-h-[80vh]">
              <BusinessDetail business={selectedBusiness} onClose={handleCloseDetail} />
            </ScrollArea>
          </DialogContent>
        </Dialog>
      )}
      
      {/* Mobile Drawer */}
      {!isDesktop && (
        <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
          <DrawerContent className="bg-zinc-900 border-zinc-800 max-h-[85vh]">
            <DrawerHeader className="sr-only">
              <DrawerTitle>{selectedBusiness?.name || "Detalle"}</DrawerTitle>
            </DrawerHeader>
            <ScrollArea className="h-full">
              <BusinessDetail business={selectedBusiness} onClose={handleCloseDetail} />
            </ScrollArea>
          </DrawerContent>
        </Drawer>
      )}
    </div>
  );
}
