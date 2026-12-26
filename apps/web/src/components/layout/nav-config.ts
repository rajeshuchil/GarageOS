import type { Permission } from '@garageos/shared';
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
  /** Who sees the link. The page and the API check it again. */
  permission?: Permission;
}

export const NAV_GROUPS: { label?: string; items: NavItem[] }[] = [
  { items: [{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    label: 'Workshop',
    items: [
      {
        href: '/job-cards',
        label: 'Job cards',
        icon: ClipboardList,
        permission: 'work:view-assigned',
      },
      { href: '/customers', label: 'Customers', icon: Users, permission: 'customers:manage' },
      { href: '/vehicles', label: 'Vehicles', icon: Car, permission: 'vehicles:manage' },
      { href: '/estimates', label: 'Estimates', icon: FileText, permission: 'estimates:manage' },
    ],
  },
  {
    label: 'Parts',
    items: [
      { href: '/inventory', label: 'Spare parts', icon: Boxes, permission: 'inventory:manage' },
      { href: '/suppliers', label: 'Suppliers', icon: Truck, permission: 'inventory:manage' },
      {
        href: '/purchases',
        label: 'Purchases',
        icon: ShoppingCart,
        permission: 'inventory:manage',
      },
    ],
  },
  {
    label: 'Money',
    items: [
      { href: '/invoices', label: 'Invoices', icon: ReceiptText, permission: 'finance:view' },
      { href: '/payments', label: 'Payments', icon: IndianRupee, permission: 'finance:view' },
      { href: '/reports', label: 'Reports', icon: ChartColumn, permission: 'reports:view' },
    ],
  },
  {
    label: 'Manage',
    items: [
      { href: '/team', label: 'Team', icon: UserCog, permission: 'team:view' },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export const pageTitle = (pathname: string) => {
  const path = pathname.replace(/^\/demo(?=\/)/, '');
  // A record's own page, such as /vehicles/<id>/edit, belongs to its section.
  const section = NAV_ITEMS.find((item) => path === item.href || path.startsWith(`${item.href}/`));
  return section?.label ?? 'GarageOS';
};
