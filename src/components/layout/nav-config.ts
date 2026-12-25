'use client';

import {
  LayoutDashboard,
  UserCheck,
  Car,
  Route,
  Ticket,
  Star,
  LifeBuoy,
  ShieldAlert,
  Building2,
  Map as MapIcon,
  Sliders,
  Settings,
  Wallet,
  FileCheck2,
  ShieldCheck,
  Download,
  Bell,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  pending?: boolean;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [{ label: 'Dashboard', href: '/', icon: LayoutDashboard }],
  },
  {
    title: 'Verification',
    items: [
      { label: 'Drivers KYC', href: '/drivers', icon: UserCheck },
      { label: 'Vehicles', href: '/vehicles', icon: Car },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Rides', href: '/rides', icon: Route },
      { label: 'Bookings', href: '/bookings', icon: Ticket },
      { label: 'Reviews', href: '/reviews', icon: Star },
      { label: 'Support Desk', href: '/support', icon: LifeBuoy },
      { label: 'SOS Alerts', href: '/sos', icon: ShieldAlert },
    ],
  },
  {
    title: 'Catalog & Settings',
    items: [
      { label: 'Cities', href: '/cities', icon: Building2 },
      { label: 'Service Areas', href: '/service-areas', icon: MapIcon },
      { label: 'Document Types', href: '/document-types', icon: FileCheck2 },
      { label: 'Vehicle Types', href: '/vehicle-types', icon: Car },
      { label: 'City Config', href: '/city-config', icon: Sliders },
      { label: 'Booking Settings', href: '/settings', icon: Settings },
    ],
  },
  {
    title: 'Security & Audit',
    items: [{ label: 'Audit Logs', href: '/audit-logs', icon: ShieldCheck }],
  },
  {
    title: 'Coming Soon',
    items: [
      { label: 'Payouts', href: '/payouts', icon: Wallet, pending: true },
      { label: 'Reconciliation', href: '/reconciliation', icon: FileCheck2, pending: true },
      { label: 'Exports', href: '/exports', icon: Download, pending: true },
      { label: 'Notifications', href: '/notifications', icon: Bell, pending: true },
    ],
  },
];
