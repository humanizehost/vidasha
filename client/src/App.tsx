import React, {lazy} from 'react';
import {Routes, Route, Navigate} from 'react-router-dom';
import {Login} from './pages/login';
import {RoleGuard} from './components/shell';
const named = <K extends string>(load: () => Promise<any>, key: K) => lazy(() => load().then(m => ({default: m[key]})));
const BuyerTracking = lazy(() => import('./pages/buyer-tracking'));
const KioskDashboard = named(() => import('./pages/kiosk'), 'KioskDashboard');
const KioskCatalogue = named(() => import('./pages/kiosk'), 'KioskCatalogue');
const KioskDetail = named(() => import('./pages/kiosk'), 'KioskDetail');
const KioskWishlist = named(() => import('./pages/kiosk'), 'KioskWishlist');
const KioskCart = named(() => import('./pages/kiosk'), 'KioskCart');
const KioskCheckout = named(() => import('./pages/kiosk'), 'KioskCheckout');
const KioskInvoice = named(() => import('./pages/kiosk'), 'KioskInvoice');
const SellerCustomers = named(() => import('./pages/kiosk'), 'SellerCustomers');
const Products = named(() => import('./pages/admin'), 'Products');
const Import = named(() => import('./pages/admin'), 'Import');
const Buyers = named(() => import('./pages/admin'), 'Buyers');
const AdminOrders = named(() => import('./pages/admin'), 'AdminOrders');
const AdminPayments = named(() => import('./pages/admin'), 'AdminPayments');
const SettingsPage = named(() => import('./pages/admin'), 'SettingsPage');
const AdminInvoice = named(() => import('./pages/admin'), 'AdminInvoice');
const AdminOverview = lazy(() => import('./pages/admin-insights'));
const SellerOrders = named(() => import('./pages/seller-orders'), 'SellerOrders');
const SellerOrderDetail = named(() => import('./pages/seller-orders'), 'SellerOrderDetail');
const SellerPayments = named(() => import('./pages/seller-payments'), 'SellerPayments');
const AdminSellers = lazy(() => import('./pages/admin-sellers'));
const AdminProductEditor = lazy(() => import('./pages/admin-product-editor'));

export default function App() {
  return <Routes>
    {/* The first screen is the sign-in page. Admins reach theirs by its direct address only. */}
    <Route path="/" element={<Navigate to="/seller/login" replace />} />
    <Route path="/buyer/track" element={<React.Suspense fallback={<div className="p-6">Loading order tracking…</div>}><BuyerTracking /></React.Suspense>} />
    <Route path="/staff" element={<Navigate to="/seller" replace />} />
    <Route path="/staff/login" element={<Navigate to="/seller/login" replace />} />
    <Route path="/buyer/*" element={<Navigate to="/seller" replace />} />
    <Route path="/seller/login" element={<Login role="seller" />} />
    <Route path="/admin/login" element={<Login role="admin" />} />
    <Route path="/seller" element={<RoleGuard role="seller" />}>
      <Route index element={<KioskDashboard />} /><Route path="catalogue" element={<KioskCatalogue />} /><Route path="catalogue/:id" element={<KioskDetail />} />
      <Route path="wishlist" element={<KioskWishlist />} /><Route path="cart" element={<KioskCart />} /><Route path="checkout" element={<KioskCheckout />} />
      <Route path="orders" element={<SellerOrders />} /><Route path="orders/:id" element={<SellerOrderDetail />} /><Route path="invoices/:id" element={<KioskInvoice />} />
      <Route path="customers" element={<SellerCustomers />} /><Route path="payments" element={<SellerPayments />} />
    </Route>
    <Route path="/admin" element={<RoleGuard role="admin" />}>
      <Route index element={<AdminOverview />} /><Route path="sellers" element={<AdminSellers />} />
      <Route path="products" element={<Products />} /><Route path="products/new" element={<AdminProductEditor />} /><Route path="products/:id/edit" element={<AdminProductEditor />} />
      <Route path="import" element={<Import />} /><Route path="buyers" element={<Buyers />} /><Route path="orders" element={<AdminOrders />} />
      <Route path="payments" element={<AdminPayments />} /><Route path="settings" element={<SettingsPage />} /><Route path="invoices/:id" element={<AdminInvoice />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
