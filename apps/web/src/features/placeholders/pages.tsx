'use client';

import {
  Boxes,
  Car,
  ChartColumn,
  FileText,
  IndianRupee,
  ReceiptText,
  Settings,
  ShoppingCart,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { FeaturePage } from '@/components/shared/feature-page';
import { Panel } from '@/components/shared/panel';
import { Button } from '@/components/ui/button';

/** The demo has no record screens: real ones exist in your own garage. */
function InYourGarage({ title, icon, path }: { title: string; icon: LucideIcon; path: string }) {
  return (
    <div className="grid gap-4">
      <PageHeader title={title} />
      <div className="bg-card rounded-lg border">
        <EmptyState
          icon={icon}
          title={`${title} work in your own garage`}
          action={
            <Button asChild>
              <Link href={path}>Open my {title.toLowerCase()}</Link>
            </Button>
          }
          className="py-14"
        >
          They save real records, so the demo does not include them.
        </EmptyState>
      </div>
    </div>
  );
}

export const CustomersPlaceholder = () => (
  <InYourGarage title="Customers" icon={Users} path="/customers" />
);

export const VehiclesPlaceholder = () => (
  <InYourGarage title="Vehicles" icon={Car} path="/vehicles" />
);

export function EstimatesPlaceholder() {
  return (
    <FeaturePage
      title="Estimates"
      description="Prices you send to customers for approval before starting a repair."
      icon={FileText}
      emptyTitle="Estimates are not built yet"
      action="Create estimate"
      phase={6}
      abilities={[
        'List parts and labour with prices',
        'Send the customer a link to approve or decline',
        'See which approvals are still waiting',
      ]}
    />
  );
}

export function InventoryPlaceholder() {
  return (
    <FeaturePage
      title="Spare parts"
      description="The parts on your shelves, how many are left and when to reorder."
      icon={Boxes}
      emptyTitle="Stock keeping is not built yet"
      action="Add spare part"
      phase={7}
      abilities={[
        'Track stock for each part',
        'Reduce stock automatically when a part is used',
        'Get warned before a part runs out',
      ]}
    />
  );
}

export function SuppliersPlaceholder() {
  return (
    <FeaturePage
      title="Suppliers"
      description="The dealers you buy spare parts from."
      icon={Truck}
      emptyTitle="Supplier records are not built yet"
      action="Add supplier"
      phase={7}
      abilities={['Keep contact and tax details', 'See what you bought from each supplier']}
    />
  );
}

export function PurchasesPlaceholder() {
  return (
    <FeaturePage
      title="Purchases"
      description="Parts bought from suppliers and the bills that came with them."
      icon={ShoppingCart}
      emptyTitle="Purchase entry is not built yet"
      action="Record purchase"
      phase={7}
      abilities={[
        'Enter a supplier bill and add the parts to stock',
        'Later, read bills from a photo, with your confirmation',
      ]}
    />
  );
}

export function InvoicesPlaceholder() {
  return (
    <FeaturePage
      title="Invoices"
      description="Bills for completed work."
      icon={ReceiptText}
      emptyTitle="Invoicing is not built yet"
      action="Create invoice"
      phase={8}
      abilities={[
        'Turn a finished job card into a bill',
        'Download the bill as a PDF',
        'See which bills are unpaid',
      ]}
    />
  );
}

export function PaymentsPlaceholder() {
  return (
    <FeaturePage
      title="Payments"
      description="Money received by UPI, cash or card."
      icon={IndianRupee}
      emptyTitle="Payment recording is not built yet"
      action="Record payment"
      phase={8}
      abilities={['Record full and part payments', 'See what is still owed and by whom']}
    />
  );
}

export function ReportsPlaceholder() {
  return (
    <FeaturePage
      title="Reports"
      description="How the garage is doing over weeks and months."
      icon={ChartColumn}
      emptyTitle="Reports are not built yet"
      phase={8}
      abilities={[
        'Compare income and expenses',
        'See your most common services',
        'Export figures for your accountant',
      ]}
    />
  );
}

export function TeamPlaceholder() {
  return (
    <FeaturePage
      title="Team"
      description="The people who work in your garage and what each may do."
      icon={UserCog}
      emptyTitle="Team accounts are not part of the demo"
      phase={3}
      abilities={[
        'Give each mechanic their own sign-in',
        'Keep money and settings visible to the owner only',
      ]}
    />
  );
}

export function SettingsPlaceholder() {
  return (
    <FeaturePage
      title="Settings"
      description="Your garage profile and how GarageOS behaves."
      icon={Settings}
      emptyTitle="Settings are not part of the demo"
      phase={3}
      abilities={[
        'Set your garage name, address and GST number',
        'Choose opening hours and invoice numbering',
      ]}
    >
      <Panel
        title="Working now"
        description="Use the sun or moon button at the top to choose light or dark."
      >
        <div className="p-4">
          <Button asChild variant="outline">
            <Link href="/system-status">Open system status</Link>
          </Button>
        </div>
      </Panel>
    </FeaturePage>
  );
}

/** Menu pages of the demo, by address. */
export function DemoSection({ section }: { section: string }) {
  const pages: Record<string, () => React.ReactNode> = {
    customers: CustomersPlaceholder,
    vehicles: VehiclesPlaceholder,
    estimates: EstimatesPlaceholder,
    inventory: InventoryPlaceholder,
    suppliers: SuppliersPlaceholder,
    purchases: PurchasesPlaceholder,
    invoices: InvoicesPlaceholder,
    payments: PaymentsPlaceholder,
    reports: ReportsPlaceholder,
    team: TeamPlaceholder,
    settings: SettingsPlaceholder,
  };
  const Page = pages[section];
  return Page ? <Page /> : null;
}
