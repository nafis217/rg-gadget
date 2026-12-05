/** Types and role rules for the admin back office (mirrors the API's admin controllers). */

export const ADMIN_ROLES = ["SuperAdmin", "Manager", "Inventory", "OrderStaff", "Support", "Marketing"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface Me {
  userId: string;
  email: string;
  fullName: string;
  roles: string[];
}

/** Which roles may open each admin area. Matches the API's authorization policies. */
export const AREA_ROLES = {
  dashboard: ADMIN_ROLES,
  catalog: ["SuperAdmin", "Manager", "Inventory"],
  inventory: ["SuperAdmin", "Manager", "Inventory"],
  orders: ["SuperAdmin", "Manager", "OrderStaff"],
  marketing: ["SuperAdmin", "Manager", "Marketing"],
  requests: ["SuperAdmin", "Manager", "Support"],
  settings: ["SuperAdmin", "Manager"],
  staff: ["SuperAdmin"],
} as const satisfies Record<string, readonly AdminRole[]>;

export type AdminArea = keyof typeof AREA_ROLES;

export const isAdmin = (me: Me | undefined) => !!me && me.roles.some((r) => (ADMIN_ROLES as readonly string[]).includes(r));

export const canAccess = (me: Me | undefined, area: AdminArea) =>
  !!me && me.roles.some((r) => (AREA_ROLES[area] as readonly string[]).includes(r));

export const ORDER_STATUSES = ["Pending", "Paid", "Packing", "Shipped", "Delivered", "Cancelled", "Returned"] as const;

export interface Dashboard {
  days: number;
  totalSalesPhp: number;
  orderCount: number;
  averageOrderPhp: number;
  ordersByStatus: { status: string; count: number }[];
  pendingVerifications: number;
  lowStock: { sku: string; product: string; variant: string; available: number; reorderLevel: number }[];
  recentOrders: { id: string; orderNumber: string; status: string; totalPhp: number; createdAt: string }[];
}

export interface AdminVariant {
  id: string;
  sku: string;
  title: string;
  colorName: string | null;
  colorHex: string | null;
  backdropHex: string | null;
  pricePhp: number;
  compareAtPhp: number | null;
  isActive: boolean;
  stock: number;
}

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  condition: string;
  publishStatus: string;
  isPreOrder: boolean;
  preOrderEta: string | null;
  category: string;
  brand: string;
  imageUrl: string | null;
  variants: AdminVariant[];
}

export interface CatalogLookups {
  categories: { slug: string; name: string }[];
  brands: { slug: string; name: string }[];
  conditions: string[];
  publishStatuses: string[];
}

export interface AdminSerial {
  id: string;
  serialOrImei: string;
  status: string;
  createdAt: string;
  sku: string;
  product: string;
}

export interface InventoryRow {
  id: string;
  sku: string;
  product: string;
  variant: string;
  location: string;
  quantityOnHand: number;
  quantityReserved: number;
  available: number;
  reorderLevel: number;
}

export interface OrderListItem {
  id: string;
  orderNumber: string;
  customerEmail: string;
  customerMobile: string;
  courierMethod: string;
  status: string;
  totalPhp: number;
  createdAt: string;
  itemCount: number;
  payment: { channel: string; status: string } | null;
}

export interface OrderList {
  total: number;
  page: number;
  pageSize: number;
  items: OrderListItem[];
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  customerEmail: string;
  customerMobile: string;
  courierMethod: string;
  subtotalPhp: number;
  discountPhp: number;
  shippingFeePhp: number;
  taxPhp: number;
  totalPhp: number;
  couponCode: string | null;
  createdAt: string;
  shippingAddress: {
    recipientName: string;
    mobileNumber: string;
    streetAddress: string;
    barangayName: string;
    cityMunName: string;
    provinceName: string;
    regionName: string;
    zipCode: string;
    landmark: string | null;
  } | null;
  items: { productName: string; variantTitle: string; sku: string; quantity: number; unitPricePhp: number; lineTotalPhp: number }[];
  history: { fromStatus: string | null; toStatus: string; note: string | null; createdAt: string }[];
  payments: { id: string; gateway: string; channel: string; status: string; amountPhp: number; paidAt: string | null; proofUrl: string | null }[];
  shipments: { id: string; courier: string; trackingNumber: string | null; estimatedDelivery: string | null; shippedAt: string | null }[];
}

export interface MarketingToggles {
  spinWheelEnabled: boolean;
  recentOrderToastEnabled: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: "Percentage" | "FixedPhp";
  discountValue: number;
  minSpendPhp: number;
  maxUses: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export interface Section {
  key: string;
  title: string;
  visible: boolean;
}

export interface ThemeVersion {
  id: string;
  name: string;
  presetKey: string | null;
  version: number;
  status: string;
  animationIntensity: string;
  publishedAt: string | null;
  violet: string;
}

export interface StoreSettings {
  legalName: string;
  dtiNumber: string;
  storeAddress: string;
  phone: string;
  email: string;
  warrantyTerms: string;
  codMaxPhp: number;
  freeShippingThresholdPhp: number;
  bankTransferInstructions: string;
}

export interface StaffMember {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  twoFactorEnabled: boolean;
  lastLoginAt: string | null;
  roles: string[];
}

export interface CustomerRequests {
  statuses: Record<"trade-in" | "warranty" | "privacy", string[]>;
  tradeIns: { id: string; customerName: string; customerEmail: string; customerMobile: string; deviceModel: string; conditionNotes: string; estimatedPhp: number | null; status: string; createdAt: string }[];
  warrantyClaims: { id: string; orderNumber: string; serialOrImei: string | null; customerEmail: string; customerMobile: string; issueSummary: string; status: string; createdAt: string }[];
  privacyRequests: { id: string; email: string; requestType: string; status: string; notes: string | null; createdAt: string }[];
  backInStock: { id: string; email: string; sku: string; product: string; createdAt: string }[];
}

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(iso));
