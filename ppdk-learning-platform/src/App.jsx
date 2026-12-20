import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import StudentDashboard from "./Pages/StudentDashboard";
import Literacy from "./Pages/Learning/LiteracyPages";
import NumeracyPages from "./Pages/Learning/NumeracyPages";

import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" />} />
        <Route path="/dashboard" element={<StudentDashboard />} />
        <Route path="/literacy" element={<Literacy />} />
        <Route path="/numeracy" element={<NumeracyPages />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;