import {
  createBrowserRouter,
  RouterProvider,
  type RouteObject,
} from "react-router-dom";
import { SiteLayout } from "./components/SiteLayout";
import { BuyData } from "./pages/BuyData";
import { TrackOrder } from "./pages/TrackOrder";
import { Help } from "./pages/Help";
import { OrderSuccess } from "./pages/OrderSuccess";
import { AdminLayout } from "./components/admin/AdminLayout";
import { AdminLogin } from "./pages/admin/AdminLogin";
import { Dashboard } from "./pages/admin/Dashboard";
import { Orders } from "./pages/admin/Orders";
import { OrderDetail } from "./pages/admin/OrderDetail";
import { Bundles } from "./pages/admin/Bundles";
import { Earnings } from "./pages/admin/Earnings";
import { Settings } from "./pages/admin/Settings";
import { Suppliers } from "./pages/admin/Suppliers";
import { Providers } from "./pages/admin/Providers";

const routes: RouteObject[] = [
  {
    path: "/",
    Component: SiteLayout,
    children: [
      { index: true, Component: BuyData },
      { path: "track", Component: TrackOrder },
      { path: "help", Component: Help },
      { path: "order/:id", Component: OrderSuccess },
    ],
  },
  { path: "/admin/login", Component: AdminLogin },
  {
    path: "/admin",
    Component: AdminLayout,
    children: [
      { index: true, Component: Dashboard },
      { path: "orders", Component: Orders },
      { path: "orders/:id", Component: OrderDetail },
      { path: "bundles", Component: Bundles },
      { path: "suppliers", Component: Suppliers },
      { path: "providers", Component: Providers },
      { path: "earnings", Component: Earnings },
      { path: "settings", Component: Settings },
    ],
  },
  { path: "*", Component: BuyData },
];

const router = createBrowserRouter(routes);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
