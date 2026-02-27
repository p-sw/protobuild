import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppShell } from "./AppShell";
import { DocPage } from "./DocPage";
import { LandingPage } from "./LandingPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppShell />,
    children: [
      {
        index: true,
        element: <LandingPage />,
      },
      {
        path: "tutorials/installation",
        element: <DocPage slug="tutorial-installation" />,
      },
      {
        path: "tutorials/usage",
        element: <DocPage slug="tutorial-usage" />,
      },
      {
        path: "tutorials/proto-grammar",
        element: <Navigate to="/tutorials/proto-grammar/controller" replace />,
      },
      {
        path: "tutorials/proto-grammar/controller",
        element: <DocPage slug="tutorial-proto-grammar-controller" />,
      },
      {
        path: "tutorials/proto-grammar/interface",
        element: <DocPage slug="tutorial-proto-grammar-interface" />,
      },
      {
        path: "tutorials/proto-grammar/route",
        element: <DocPage slug="tutorial-proto-grammar-route" />,
      },
      {
        path: "tutorials/proto-grammar/path",
        element: <DocPage slug="tutorial-proto-grammar-path" />,
      },
      {
        path: "tutorials/proto-grammar/throws",
        element: <DocPage slug="tutorial-proto-grammar-throws" />,
      },
      {
        path: "tutorials/proto-grammar/doc-comment",
        element: <DocPage slug="tutorial-proto-grammar-doc-comment" />,
      },
      {
        path: "reference",
        element: <Navigate to="/reference/cli" replace />,
      },
      {
        path: "reference/cli",
        element: <DocPage slug="reference-cli" />,
      },
      {
        path: "reference/config",
        element: <DocPage slug="reference-config" />,
      },
      {
        path: "reference/proto-grammar",
        element: <DocPage slug="reference-proto-grammar" />,
      },
      {
        path: "reference/types",
        element: <DocPage slug="reference-types" />,
      },
      {
        path: "reference/plugin-api",
        element: <DocPage slug="reference-plugin-api" />,
      },
      {
        path: "reference/errors",
        element: <DocPage slug="reference-errors" />,
      },
      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
