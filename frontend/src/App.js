import { BrowserRouter, Routes, Route } from "react-router-dom";
import "@/App.css";
import MapPage from "./pages/MapPage";
import AdminPage from "./pages/AdminPage";
import QRPage from "./pages/QRPage";
import { Toaster } from "./components/ui/sonner";

function App() {
  return (
    <>
      <Toaster position="top-center" richColors />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MapPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/qr" element={<QRPage />} />
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;
