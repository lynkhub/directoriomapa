import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Download, Share2, Smartphone, DownloadCloud, MessageCircle } from "lucide-react";
import { Button } from "../components/ui/button";
import { toast } from "sonner";

const LYNK_LOGO = "https://customer-assets.emergentagent.com/job_a0d78d00-0e00-43b3-9827-323306140fe0/artifacts/5827w7nf_4e8436d6bdafe56600e9e653fe7352d1.png";
const IXTAPA_LOGO = "https://customer-assets.emergentagent.com/job_a0d78d00-0e00-43b3-9827-323306140fe0/artifacts/48edcouo_Sin%20t%C3%ADtulo-3.png";

export default function QRPage() {
  const navigate = useNavigate();
  const appUrl = window.location.origin;
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) {
      toast.info("Para instalar: abre el menú del navegador y elige 'Agregar a pantalla de inicio'.");
      return;
    }
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") {
      toast.success("¡App instalada!");
    }
    setInstallPrompt(null);
  };

  const connectWhatsApp = () => {
    const msg = "¡Hola! Quiero conectar mi negocio con LYNK para aparecer en el mapa.";
    window.open(`https://wa.me/527551049666?text=${encodeURIComponent(msg)}`, "_blank");
  };
  
  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "LYNK IXTAPA",
          text: "Descubre los mejores negocios de Ixtapa",
          url: appUrl
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Error sharing:", error);
        }
      }
    } else {
      navigator.clipboard.writeText(appUrl);
      toast.success("Enlace copiado al portapapeles");
    }
  };
  
  const handleDownloadQR = () => {
    const svg = document.getElementById("qr-code");
    if (!svg) return;
    
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      
      const pngFile = canvas.toDataURL("image/png");
      const downloadLink = document.createElement("a");
      downloadLink.download = "lynk-ixtapa-qr.png";
      downloadLink.href = pngFile;
      downloadLink.click();
    };
    
    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
    toast.success("QR descargado");
  };
  
  return (
    <div className="qr-container" data-testid="qr-page">
      {/* Back Button */}
      <Button 
        variant="ghost"
        onClick={() => navigate("/")}
        className="absolute top-4 left-4 text-zinc-400 hover:text-white hover:bg-zinc-800"
        data-testid="back-button"
      >
        <ArrowLeft className="w-5 h-5 mr-2" />
        Volver al Mapa
      </Button>
      
      {/* Logo */}
      <div className="flex flex-col items-center gap-2 mb-8">
        <img src={LYNK_LOGO} alt="LYNK" className="h-16 md:h-20" />
        <img src={IXTAPA_LOGO} alt="IXTAPA" className="h-10 md:h-12 opacity-80" />
      </div>
      
      {/* Title */}
      <h1 
        className="text-3xl md:text-4xl font-bold text-white mb-4 uppercase tracking-tight"
        style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
      >
        Escanea para acceder
      </h1>
      <p className="text-zinc-400 mb-8 max-w-md">
        Escanea el código QR con la cámara de tu celular para acceder al directorio de negocios de Ixtapa
      </p>
      
      {/* QR Code */}
      <div className="qr-code-wrapper" data-testid="qr-code-wrapper">
        <QRCodeSVG
          id="qr-code"
          value={appUrl}
          size={220}
          level="H"
          includeMargin={false}
          fgColor="#050505"
          bgColor="#FFFFFF"
        />
      </div>
      
      {/* Instructions */}
      <div className="flex items-center gap-3 text-zinc-400 mt-6 mb-6">
        <Smartphone className="w-5 h-5" />
        <span>Funciona como app instalable (PWA)</span>
      </div>

      {/* Install App Button */}
      <Button
        onClick={handleInstall}
        className="bg-white text-black hover:bg-zinc-200 px-8 h-12 mb-8 font-semibold"
        data-testid="install-app-button"
      >
        <DownloadCloud className="w-5 h-5 mr-2" />
        Instalar App
      </Button>
      
      {/* Action Buttons */}
      <div className="flex gap-4">
        <Button
          onClick={handleDownloadQR}
          className="bg-red-600 hover:bg-red-700 text-white px-6"
          data-testid="download-qr-button"
        >
          <Download className="w-4 h-4 mr-2" />
          Descargar QR
        </Button>
        <Button
          onClick={handleShare}
          variant="outline"
          className="border-zinc-700 text-zinc-300 hover:bg-zinc-800 px-6"
          data-testid="share-button"
        >
          <Share2 className="w-4 h-4 mr-2" />
          Compartir
        </Button>
      </div>
      
      {/* URL Display */}
      <div className="mt-8 px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-lg">
        <p className="text-zinc-500 text-sm">URL de la app:</p>
        <p className="text-white font-mono text-sm break-all">{appUrl}</p>
      </div>

      {/* Connect Business - WhatsApp CTA */}
      <div className="mt-6 w-full max-w-md text-center">
        <p className="text-zinc-400 text-sm mb-3">¿Tu negocio aún no está aquí?</p>
        <Button
          onClick={connectWhatsApp}
          className="w-full h-12 bg-[#25D366] hover:bg-[#1fbe5a] text-[#052e16] font-semibold"
          data-testid="qr-whatsapp-button"
        >
          <MessageCircle className="w-5 h-5 mr-2" />
          Conectar mi negocio por WhatsApp
        </Button>
      </div>
    </div>
  );
}
