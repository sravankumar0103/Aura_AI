import { Navigate, Route, Routes } from "react-router-dom";
import { Nav } from "./components/Nav";
import Kiosk from "./pages/Kiosk";
import Register from "./pages/Register";
import Admin from "./pages/Admin";

export default function App() {
  return (
    <div className="app-bg min-h-full">
      <Nav />
      <main className="max-w-7xl mx-auto px-5 md:px-8 py-8">
        <Routes>
          <Route path="/" element={<Kiosk />} />
          {/* Old links still work — send them to the single attendance page. */}
          <Route path="/kiosk" element={<Navigate to="/" replace />} />
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="/register" element={<Register />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </main>
    </div>
  );
}
