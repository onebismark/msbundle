import { lazy, Suspense, type ComponentType } from "react";
import { createBrowserRouter, RouterProvider, type RouteObject } from "react-router-dom";
import { SiteLayout } from "./components/SiteLayout";
import { BuyData } from "./pages/BuyData";
import { TrackOrder } from "./pages/TrackOrder";
import { Help } from "./pages/Help";
import { OrderSuccess } from "./pages/OrderSuccess";
import { NotFound, PageError } from "./pages/NotFound";

/* The admin is loaded only when someone opens /admin, so customers download less. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function admin(load: () => Promise<any>, name: string): ComponentType {
  const C = lazy(() => load().then((m) => ({ default: m[name] as ComponentType })));
  return function AdminPage() {
    return (
      <Suspense fallback={<div className="p-8 text-sm text-fg-muted">Loading…</div>}>
        <C />
      </Suspense>
    );
  };
}

const AdminLayout = admin(() => import("./components/admin/AdminLayout"), "AdminLayout");
const AdminLogin = admin(() => import("./pages/admin/AdminLogin"), "AdminLogin");
const Dashboard = admin(() => import("./pages/admin/Dashboard"), "Dashboard");
const Orders = admin(() => import("./pages/admin/Orders"), "Orders");
const OrderDetail = admin(() => import("./pages/admin/OrderDetail"), "OrderDetail");
const Bundles = admin(() => import("./pages/admin/Bundles"), "Bundles");
const Earnings = admin(() => import("./pages/admin/Earnings"), "Earnings");
const Settings = admin(() => import("./pages/admin/Settings"), "Settings");
const Suppliers = admin(() => import("./pages/admin/Suppliers"), "Suppliers");
const Providers = admin(() => import("./pages/admin/Providers"), "Providers");
const SiteLayoutAdmin = admin(() => import("./pages/admin/SiteLayout"), "SiteLayout");

const routes: RouteObject[] = [
  {
    path: "/",
    Component: SiteLayout,
    errorElement: <PageError />,
    children: [
      { index: true, Component: BuyData },
      { path: "track", Component: TrackOrder },
      { path: "help", Component: Help },
      { path: "order/:id", Component: OrderSuccess },
      { path: "*", element: <NotFound /> },
    ],
  },
  { path: "/admin/login", Component: AdminLogin, errorElement: <PageError /> },
  {
    path: "/admin",
    Component: AdminLayout,
    errorElement: <PageError />,
    children: [
      { index: true, Component: Dashboard },
      { path: "orders", Component: Orders },
      { path: "orders/:id", Component: OrderDetail },
      { path: "bundles", Component: Bundles },
      { path: "suppliers", Component: Suppliers },
      { path: "providers", Component: Providers },
      { path: "site", Component: SiteLayoutAdmin },
      { path: "earnings", Component: Earnings },
      { path: "settings", Component: Settings },
      { path: "*", element: <NotFound admin /> },
    ],
  },
];

const router = createBrowserRouter(routes);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
