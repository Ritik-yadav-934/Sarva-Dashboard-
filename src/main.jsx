import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import WarehouseDashboard from "../index.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <WarehouseDashboard />
  </StrictMode>
);
