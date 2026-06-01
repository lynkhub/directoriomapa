import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, Plus, Pencil, Trash2, Search, MapPin, Phone, Star, X, Upload } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "../components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Label } from "../components/ui/label";
import { toast } from "sonner";
import { ScrollArea } from "../components/ui/scroll-area";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const LYNK_LOGO = "https://customer-assets.emergentagent.com/job_a0d78d00-0e00-43b3-9827-323306140fe0/artifacts/5827w7nf_4e8436d6bdafe56600e9e653fe7352d1.png";

const categoryColors = {
  "Restaurantes": "#DC2626",
  "Hoteles": "#2563EB",
  "Bares y Antros": "#7C3AED",
  "Tiendas": "#059669",
  "Servicios": "#D97706",
  "Tours": "#0891B2",
  "Playas": "#F59E0B"
};

const emptyBusiness = {
  name: "",
  category: "",
  description: "",
  address: "",
  latitude: 17.6635,
  longitude: -101.6085,
  phone: "",
  email: "",
  images: [],
  social_links: {
    facebook: "",
    instagram: "",
    twitter: "",
    website: "",
    whatsapp: ""
  },
  hours: {
    monday: "",
    tuesday: "",
    wednesday: "",
    thursday: "",
    friday: "",
    saturday: "",
    sunday: ""
  },
  rating: 0,
  review_count: 0
};

export default function AdminPage() {
  const navigate = useNavigate();
  const [businesses, setBusinesses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState(null);
  const [formData, setFormData] = useState(emptyBusiness);
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  
  const fetchData = async () => {
    try {
      const [bizRes, catRes] = await Promise.all([
        axios.get(`${API}/businesses`, { params: { active_only: false } }),
        axios.get(`${API}/categories`)
      ]);
      setBusinesses(bizRes.data);
      setCategories(catRes.data);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Error al cargar los datos");
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => {
    fetchData();
  }, []);
  
  const filteredBusinesses = businesses.filter(biz =>
    biz.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    biz.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    biz.address.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  const handleOpenDialog = (business = null) => {
    if (business) {
      setEditingBusiness(business);
      setFormData({
        ...business,
        social_links: business.social_links || emptyBusiness.social_links,
        hours: business.hours || emptyBusiness.hours
      });
    } else {
      setEditingBusiness(null);
      setFormData(emptyBusiness);
    }
    setIsDialogOpen(true);
  };
  
  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingBusiness(null);
    setFormData(emptyBusiness);
    setImageUrl("");
  };
  
  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };
  
  const handleSocialLinkChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      social_links: { ...prev.social_links, [field]: value }
    }));
  };
  
  const handleHoursChange = (day, value) => {
    setFormData(prev => ({
      ...prev,
      hours: { ...prev.hours, [day]: value }
    }));
  };
  
  const handleAddImage = () => {
    if (imageUrl.trim()) {
      setFormData(prev => ({
        ...prev,
        images: [...prev.images, imageUrl.trim()]
      }));
      setImageUrl("");
    }
  };
  
  const handleRemoveImage = (index) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const res = await axios.post(`${API}/upload`, data, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      const fullUrl = `${BACKEND_URL}${res.data.url}`;
      setFormData(prev => ({ ...prev, images: [...prev.images, fullUrl] }));
      toast.success("Imagen subida exitosamente");
    } catch (error) {
      console.error("Error uploading file:", error);
      toast.error(error.response?.data?.detail || "Error al subir la imagen");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };
  
  const handleSubmit = async () => {
    if (!formData.name || !formData.category || !formData.address) {
      toast.error("Por favor completa los campos obligatorios");
      return;
    }
    
    try {
      if (editingBusiness) {
        await axios.put(`${API}/businesses/${editingBusiness.id}`, formData);
        toast.success("Negocio actualizado exitosamente");
      } else {
        await axios.post(`${API}/businesses`, formData);
        toast.success("Negocio creado exitosamente");
      }
      handleCloseDialog();
      fetchData();
    } catch (error) {
      console.error("Error saving business:", error);
      toast.error("Error al guardar el negocio");
    }
  };
  
  const handleDelete = async (businessId) => {
    if (!window.confirm("¿Estás seguro de eliminar este negocio?")) return;
    
    try {
      await axios.delete(`${API}/businesses/${businessId}`);
      toast.success("Negocio eliminado exitosamente");
      fetchData();
    } catch (error) {
      console.error("Error deleting business:", error);
      toast.error("Error al eliminar el negocio");
    }
  };
  
  const handleSeedData = async () => {
    try {
      await axios.post(`${API}/seed`);
      toast.success("Datos de ejemplo cargados");
      fetchData();
    } catch (error) {
      console.error("Error seeding data:", error);
      toast.error("Error al cargar datos de ejemplo");
    }
  };
  
  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner" />
      </div>
    );
  }
  
  return (
    <div className="admin-container" data-testid="admin-page">
      {/* Header */}
      <div className="admin-header">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => navigate("/")}
            className="text-white hover:bg-zinc-800"
            data-testid="back-button"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <img src={LYNK_LOGO} alt="LYNK" className="h-10" />
          <h1 className="admin-title">Panel de Administración</h1>
        </div>
        <div className="flex items-center gap-3">
          <Button 
            variant="outline"
            onClick={handleSeedData}
            className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
            data-testid="seed-button"
          >
            Cargar Datos Demo
          </Button>
          <Button 
            onClick={() => handleOpenDialog()}
            className="bg-red-600 hover:bg-red-700"
            data-testid="add-business-button"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nuevo Negocio
          </Button>
        </div>
      </div>
      
      {/* Search */}
      <div className="relative max-w-md mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
        <Input
          placeholder="Buscar negocios..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 bg-zinc-900 border-zinc-800 text-white"
          data-testid="admin-search-input"
        />
      </div>
      
      {/* Table */}
      <div className="rounded-xl border border-zinc-800 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-zinc-800 hover:bg-transparent">
              <TableHead className="text-zinc-400">Nombre</TableHead>
              <TableHead className="text-zinc-400">Categoría</TableHead>
              <TableHead className="text-zinc-400">Dirección</TableHead>
              <TableHead className="text-zinc-400">Teléfono</TableHead>
              <TableHead className="text-zinc-400">Rating</TableHead>
              <TableHead className="text-zinc-400 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredBusinesses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-zinc-500 py-8">
                  No hay negocios registrados
                </TableCell>
              </TableRow>
            ) : (
              filteredBusinesses.map((business) => (
                <TableRow 
                  key={business.id} 
                  className="border-zinc-800 hover:bg-zinc-900/50"
                  data-testid={`business-row-${business.id}`}
                >
                  <TableCell className="font-medium text-white">{business.name}</TableCell>
                  <TableCell>
                    <span 
                      className="px-2 py-1 rounded-full text-xs font-medium text-white"
                      style={{ backgroundColor: categoryColors[business.category] || "#666" }}
                    >
                      {business.category}
                    </span>
                  </TableCell>
                  <TableCell className="text-zinc-400 max-w-[200px] truncate">{business.address}</TableCell>
                  <TableCell className="text-zinc-400">{business.phone || "-"}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 fill-yellow-500 text-yellow-500" />
                      <span className="text-white">{business.rating.toFixed(1)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenDialog(business)}
                        className="text-zinc-400 hover:text-white hover:bg-zinc-800"
                        data-testid={`edit-button-${business.id}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(business.id)}
                        className="text-zinc-400 hover:text-red-500 hover:bg-zinc-800"
                        data-testid={`delete-button-${business.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      
      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl bg-zinc-900 border-zinc-800 max-h-[90vh] overflow-hidden p-0">
          <DialogHeader className="p-6 pb-0">
            <DialogTitle className="text-white text-xl">
              {editingBusiness ? "Editar Negocio" : "Nuevo Negocio"}
            </DialogTitle>
            <DialogDescription className="text-zinc-500">
              Completa la información del negocio. Los campos con * son obligatorios.
            </DialogDescription>
          </DialogHeader>
          
          <ScrollArea className="max-h-[calc(90vh-140px)] px-6">
            <div className="space-y-6 py-4">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-zinc-300">Nombre *</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => handleInputChange("name", e.target.value)}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    placeholder="Nombre del negocio"
                    data-testid="input-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-300">Categoría *</Label>
                  <Select 
                    value={formData.category} 
                    onValueChange={(value) => handleInputChange("category", value)}
                  >
                    <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white" data-testid="select-category">
                      <SelectValue placeholder="Seleccionar categoría" />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-800 border-zinc-700">
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.name} className="text-white">
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label className="text-zinc-300">Descripción</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => handleInputChange("description", e.target.value)}
                  className="bg-zinc-800 border-zinc-700 text-white min-h-[80px]"
                  placeholder="Descripción del negocio"
                  data-testid="input-description"
                />
              </div>
              
              <div className="space-y-2">
                <Label className="text-zinc-300">Dirección *</Label>
                <Input
                  value={formData.address}
                  onChange={(e) => handleInputChange("address", e.target.value)}
                  className="bg-zinc-800 border-zinc-700 text-white"
                  placeholder="Dirección completa"
                  data-testid="input-address"
                />
              </div>
              
              {/* Coordinates */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-zinc-300">Latitud</Label>
                  <Input
                    type="number"
                    step="0.0001"
                    value={formData.latitude}
                    onChange={(e) => handleInputChange("latitude", parseFloat(e.target.value))}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    data-testid="input-latitude"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-300">Longitud</Label>
                  <Input
                    type="number"
                    step="0.0001"
                    value={formData.longitude}
                    onChange={(e) => handleInputChange("longitude", parseFloat(e.target.value))}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    data-testid="input-longitude"
                  />
                </div>
              </div>
              
              {/* Contact */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-zinc-300">Teléfono</Label>
                  <Input
                    value={formData.phone}
                    onChange={(e) => handleInputChange("phone", e.target.value)}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    placeholder="+52 755 123 4567"
                    data-testid="input-phone"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-300">Email</Label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    placeholder="contacto@negocio.com"
                    data-testid="input-email"
                  />
                </div>
              </div>
              
              {/* Images */}
              <div className="space-y-2">
                <Label className="text-zinc-300">Imágenes</Label>
                <div className="flex gap-2">
                  <Input
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="bg-zinc-800 border-zinc-700 text-white flex-1"
                    placeholder="Pega una URL de imagen"
                    data-testid="input-image-url"
                  />
                  <Button 
                    type="button"
                    onClick={handleAddImage}
                    className="bg-zinc-700 hover:bg-zinc-600"
                    data-testid="add-image-button"
                  >
                    Agregar URL
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-px bg-zinc-800 flex-1" />
                  <span className="text-zinc-500 text-xs">o sube desde tu dispositivo</span>
                  <div className="h-px bg-zinc-800 flex-1" />
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/gif,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="file-upload-input"
                  data-testid="file-upload-input"
                />
                <Button
                  type="button"
                  onClick={() => document.getElementById("file-upload-input").click()}
                  disabled={uploading}
                  className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-60"
                  data-testid="upload-file-button"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {uploading ? "Subiendo..." : "Subir imagen (archivo)"}
                </Button>
                {formData.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {formData.images.map((img, index) => (
                      <div key={index} className="relative group">
                        <img src={img} alt="" className="w-20 h-20 object-cover rounded-lg" />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(index)}
                          className="absolute -top-2 -right-2 p-1 bg-red-600 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3 text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              {/* Social Links */}
              <div className="space-y-3">
                <Label className="text-zinc-300">Redes Sociales</Label>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    value={formData.social_links?.website || ""}
                    onChange={(e) => handleSocialLinkChange("website", e.target.value)}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    placeholder="Sitio Web"
                    data-testid="input-website"
                  />
                  <Input
                    value={formData.social_links?.facebook || ""}
                    onChange={(e) => handleSocialLinkChange("facebook", e.target.value)}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    placeholder="Facebook"
                    data-testid="input-facebook"
                  />
                  <Input
                    value={formData.social_links?.instagram || ""}
                    onChange={(e) => handleSocialLinkChange("instagram", e.target.value)}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    placeholder="Instagram"
                    data-testid="input-instagram"
                  />
                  <Input
                    value={formData.social_links?.whatsapp || ""}
                    onChange={(e) => handleSocialLinkChange("whatsapp", e.target.value)}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    placeholder="WhatsApp"
                    data-testid="input-whatsapp"
                  />
                </div>
              </div>
              
              {/* Hours */}
              <div className="space-y-3">
                <Label className="text-zinc-300">Horarios</Label>
                <div className="grid grid-cols-2 gap-3">
                  {["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"].map((day) => (
                    <div key={day} className="flex items-center gap-2">
                      <span className="text-zinc-400 w-20 text-sm capitalize">
                        {day === "monday" ? "Lunes" : 
                         day === "tuesday" ? "Martes" :
                         day === "wednesday" ? "Miércoles" :
                         day === "thursday" ? "Jueves" :
                         day === "friday" ? "Viernes" :
                         day === "saturday" ? "Sábado" : "Domingo"}
                      </span>
                      <Input
                        value={formData.hours?.[day] || ""}
                        onChange={(e) => handleHoursChange(day, e.target.value)}
                        className="bg-zinc-800 border-zinc-700 text-white flex-1"
                        placeholder="09:00 - 18:00"
                        data-testid={`input-hours-${day}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Rating */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-zinc-300">Rating (0-5)</Label>
                  <Input
                    type="number"
                    min="0"
                    max="5"
                    step="0.1"
                    value={formData.rating}
                    onChange={(e) => handleInputChange("rating", parseFloat(e.target.value))}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    data-testid="input-rating"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-300">Número de Reseñas</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.review_count}
                    onChange={(e) => handleInputChange("review_count", parseInt(e.target.value))}
                    className="bg-zinc-800 border-zinc-700 text-white"
                    data-testid="input-review-count"
                  />
                </div>
              </div>
            </div>
          </ScrollArea>
          
          <DialogFooter className="p-6 pt-4 border-t border-zinc-800">
            <Button 
              variant="outline" 
              onClick={handleCloseDialog}
              className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
              data-testid="cancel-button"
            >
              Cancelar
            </Button>
            <Button 
              onClick={handleSubmit}
              className="bg-red-600 hover:bg-red-700"
              data-testid="save-button"
            >
              {editingBusiness ? "Guardar Cambios" : "Crear Negocio"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
