import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import "@fontsource-variable/sora";
import "@fontsource/ibm-plex-mono";
import "./index.css";
import { router } from "./app/routes";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <RouterProvider router={router} />,
);
