import {
  Boxes,
  Car,
  ChartColumn,
  ClipboardList,
  FileText,
  IndianRupee,
  LayoutDashboard,
  ReceiptText,
  Settings,
  ShoppingCart,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_GROUPS: { label?: string; items: NavItem[] }[] = [
  { items: [{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    label: 'Workshop',
    items: [
      { href: '/job-cards', label: 'Job cards', icon: ClipboardList },
      { href: '/customers', label: 'Customers', icon: Users },
      { href: '/vehicles', label: 'Vehicles', icon: Car },
      { href: '/estimates', label: 'Estimates', icon: FileText },
    ],
  },
  {
    label: 'Parts',
    items: [
      { href: '/inventory', label: 'Spare parts', icon: Boxes },
      { href: '/suppliers', label: 'Suppliers', icon: Truck },
      { href: '/purchases', label: 'Purchases', icon: ShoppingCart },
    ],
  },
  {
    label: 'Money',
    items: [
      { href: '/invoices', label: 'Invoices', icon: ReceiptText },
      { href: '/payments', label: 'Payments', icon: IndianRupee },
      { href: '/reports', label: 'Reports', icon: ChartColumn },
    ],
  },
  {
    label: 'Manage',
    items: [
      { href: '/team', label: 'Team', icon: UserCog },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export const pageTitle = (pathname: string) =>
  pathname === '/system-status'
    ? 'System status'
    : (NAV_ITEMS.find((item) => item.href === pathname)?.label ?? 'GarageOS');
