import { isAxiosError } from 'axios';
import { Platform } from 'react-native';
import { extractApiError, http, USE_MOCK } from '../../../services/http';
import { Order, OrderLockout, OrderRole, OrderStatus } from '../../../shared/types';

// PATTERN FOR ALL FEATURES: one function per endpoint; mock first, real call behind the same signature.

/* =========================================================
   MOCK DATA (shared). Mirrors the dashboards in the HTML screens.
   Open one with navigation.navigate('OrderDetail', { orderId: 'o2' }).
   o1 Requested (borrower)   o2 Confirmed (borrower)   o3 Active (borrower)
   o4 Overdue (borrower)     o5 Completed (borrower)   o6 Declined (borrower)
   o7 Requested (lender)     o8 Confirmed (lender)     o9 Active (lender)
========================================================= */
let mockOrders: Order[] = [
  { id: 'o1', orderNumber: 'BRB-0142', role: 'Borrower', listingTitle: 'Basic Calculator', status: 'Requested', startDate: '2026-02-02', endDate: '2026-02-05', counterpart: 'Danielo Kim R. Ang', pickupLocation: 'PUP Library Lobby', pricePerDay: 10 },
  { id: 'o2', orderNumber: 'BRB-0158', role: 'Borrower', listingTitle: 'Lab Coat (MEDIUM)', status: 'Confirmed', startDate: '2026-01-28', endDate: '2026-01-31', counterpart: 'Neo Ervine Y. Geroda', pickupLocation: 'PUP Main Gate', pricePerDay: 0 },
  { id: 'o3', orderNumber: 'BRB-0131', role: 'Borrower', listingTitle: 'T-Square', status: 'Active', startDate: '2026-01-27', endDate: '2026-01-30', counterpart: 'Aaron Bien De Guzman', pickupLocation: 'PUP Library Lobby', pricePerDay: 10 },
  { id: 'o4', orderNumber: 'BRB-0119', role: 'Borrower', listingTitle: 'Concepts of Programming Languages', status: 'Overdue', startDate: '2026-01-17', endDate: '2026-01-24', counterpart: 'John Ezekiel Lacap', pickupLocation: 'PUP Main Gate', pricePerDay: 15 },
  { id: 'o5', orderNumber: 'BRB-0139', role: 'Borrower', listingTitle: 'Basic Calculator', status: 'Completed', startDate: '2026-01-06', endDate: '2026-01-10', counterpart: 'Princess Izzy Dancal', pickupLocation: 'PUP Library Lobby', pricePerDay: 10 },
  { id: 'o6', orderNumber: 'BRB-0127', role: 'Borrower', listingTitle: 'T-Square', status: 'Declined', startDate: '2026-01-18', endDate: '2026-01-21', counterpart: 'Felicity Faith Villeta', pickupLocation: 'PUP Library Lobby', pricePerDay: 10, declineReason: 'Lender status revoked' },
  { id: 'o7', orderNumber: 'BRB-0151', role: 'Lender', listingTitle: 'T-Square', status: 'Requested', startDate: '2026-02-02', endDate: '2026-02-05', counterpart: 'Felicity Faith Villeta', pickupLocation: 'PUP Library Lobby', pricePerDay: 10 },
  { id: 'o8', orderNumber: 'BRB-0158', role: 'Lender', listingTitle: 'Lab Coat (MEDIUM)', status: 'Confirmed', startDate: '2026-01-28', endDate: '2026-01-31', counterpart: 'Danielo Kim R. Ang', pickupLocation: 'PUP Main Gate', pricePerDay: 0 },
  { id: 'o9', orderNumber: 'BRB-0146', role: 'Lender', listingTitle: 'Lab Coat (MEDIUM)', status: 'Active', startDate: '2026-01-27', endDate: '2026-01-30', counterpart: 'John Ezekiel Lacap', pickupLocation: 'PUP Main Gate', pricePerDay: 0 },
];

export function mockDeclineRequestedLendOrders() {
  mockOrders = mockOrders.map((o) => {
    if (o.role === 'Lender' && o.status === 'Requested') {
      return { ...o, status: 'Declined', declineReason: 'Lender status revoked' };
    }
    return o;
  });
}

function mockFind(id: string): Order {
  const order = mockOrders.find((o) => o.id === id);
  if (!order) throw new Error('Order not found.');
  return order;
}

function mockSetStatus(id: string, status: Order['status']): Order {
  const next = { ...mockFind(id), status };
  mockOrders = mockOrders.map((o) => (o.id === id ? next : o));
  return next;
}

// Backend status strings -> UI labels (see BACKEND_API_COORDINATION_GUIDE, section 2.1).
// handover_pending is still "Confirmed" for the UI (the handover action is shown);
// return_pending is still "Active" (the return action is shown).
const STATUS_MAP: Record<string, OrderStatus> = {
  requested: 'Requested',
  pending: 'Requested',
  confirmed: 'Confirmed',
  handover_pending: 'Confirmed',
  in_possession: 'Active',
  active: 'Active',
  return_pending: 'Active',
  overdue: 'Overdue',
  unreturned: 'Unreturned',
  returned: 'Returned',
  completed: 'Completed',
  disputed: 'Disputed',
  declined: 'Declined',
  rejected: 'Declined',
  expired: 'Expired',
  cancelled: 'Cancelled',
  canceled: 'Cancelled',
};

export function mapBackendStatus(raw: unknown): OrderStatus {
  const value = typeof raw === 'string' ? raw : (raw as any)?.name;
  if (!value || typeof value !== 'string') return 'Requested';
  const key = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return STATUS_MAP[key] ?? 'Requested';
}

// Server message for axios failures, own message for local errors (e.g. a malformed code payload).
function errorMessage(error: unknown): string {
  if (isAxiosError(error)) return extractApiError(error);
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

// Lockout fields shared by GET /orders/{id}/ and GET /codes/verify-*/?order_id=.
export function parseLockout(raw: any): OrderLockout | undefined {
  if (!raw || (raw.is_locked_out === undefined && raw.remaining_lockout_seconds === undefined && raw.locked_until === undefined)) {
    return undefined;
  }
  const remaining = Number(raw.remaining_lockout_seconds ?? raw.remaining_seconds ?? 0);
  const remainingLockoutSeconds = Number.isFinite(remaining) ? Math.max(0, Math.floor(remaining)) : 0;
  return {
    isLockedOut: Boolean(raw.is_locked_out) || remainingLockoutSeconds > 0,
    lockedUntil: typeof raw.locked_until === 'string' ? raw.locked_until : undefined,
    remainingLockoutSeconds,
    failedAttempts: Number(raw.failed_attempts ?? 0) || 0,
  };
}

export function normalizeOrder(raw: any, defaultRole?: OrderRole): Order {
  if (!raw) return raw;
  const id = String(raw.id ?? raw.order_id ?? '');
  const listingId =
    raw.listingId != null
      ? String(raw.listingId)
      : raw.listing_id != null
      ? String(raw.listing_id)
      : raw.listing?.id != null
      ? String(raw.listing.id)
      : undefined;
  const listingTitle = raw.listingTitle || raw.listing_title || raw.listing?.title || 'Listing';
  const status = mapBackendStatus(raw.status);
  const startDate = raw.startDate || raw.start_date || '';
  const endDate = raw.endDate || raw.end_date || '';

  // The backend exposes borrower/lender explicitly (FE-BUG-3002). Never infer one from the other.
  const rawBorrowerId = raw.borrowerId ?? raw.borrower_id ?? raw.borrower?.id;
  const rawLenderId =
    raw.lenderId ??
    raw.lender_id ??
    raw.lender?.id ??
    raw.listing?.lender_id ??
    raw.listing?.lender?.id;
  const borrowerId = rawBorrowerId != null ? String(rawBorrowerId) : undefined;
  const lenderId = rawLenderId != null ? String(rawLenderId) : undefined;
  const borrowerName =
    raw.borrower_name || raw.borrower?.full_name || raw.borrower_full_name || '';
  const lenderName =
    raw.lender_name ||
    raw.lender?.full_name ||
    raw.listing?.lender?.full_name ||
    raw.lender_full_name ||
    '';

  // With a known viewer role, always derive the counterpart from the explicit names.
  // `raw.counterpart` is only a fallback because it is relative to whoever made the request.
  let counterpart = '';
  if (defaultRole === 'Borrower') {
    counterpart = lenderName || raw.counterpart || 'Lender';
  } else if (defaultRole === 'Lender') {
    counterpart = borrowerName || raw.counterpart || 'Borrower';
  } else {
    counterpart = raw.counterpart || lenderName || borrowerName || 'Counterpart';
  }

  const explicitRole: OrderRole | undefined = raw.role
    ? (String(raw.role).toLowerCase() === 'lender' ? 'Lender' : 'Borrower')
    : undefined;
  const role: OrderRole = explicitRole || defaultRole || 'Borrower';
  const orderNumber = raw.orderNumber || (id ? `BRB-${String(id).padStart(4, '0')}` : undefined);
  const pickupLocation = raw.pickupLocation || raw.pickup_location?.name || raw.pickup_location || raw.listing?.pickup_location?.name || '';
  const rawPrice = raw.pricePerDay ?? raw.price_per_day ?? raw.rate_per_day ?? raw.listing?.rate_per_day ?? raw.listing?.price_per_day;
  const pricePerDay = rawPrice != null ? Number(rawPrice) : undefined;

  const declineReason =
    raw.declineReason ||
    raw.decline_reason ||
    raw.declined_reason ||
    raw.rejection_reason ||
    (status === 'Declined' ? (raw.reason || raw.cancellation_reason) : undefined) ||
    undefined;
  const cancelReason =
    raw.cancelReason ||
    raw.cancel_reason ||
    raw.cancellation_reason ||
    (status === 'Cancelled' ? raw.reason : undefined) ||
    undefined;

  const hasDispute =
    Boolean(
      raw.has_dispute ??
        raw.hasDispute ??
        raw.dispute_id ??
        raw.dispute ??
        raw.damage_report_id ??
        raw.damage_report ??
        filedDisputeOrderIds.has(id),
    ) || status === 'Disputed';
  const hasBorrowerResponse = Boolean(
    raw.has_borrower_response ??
      raw.hasBorrowerResponse ??
      raw.borrower_response ??
      filedBorrowerResponseOrderIds.has(id),
  );

  return {
    id,
    listingId,
    listingTitle,
    status,
    startDate,
    endDate,
    counterpart,
    role,
    orderNumber,
    pickupLocation: typeof pickupLocation === 'string' ? pickupLocation : '',
    pricePerDay,
    borrowerId,
    lenderId,
    borrowerName: borrowerName || undefined,
    lenderName: lenderName || undefined,
    lockout: parseLockout(raw),
    declineReason,
    cancelReason,
    hasDispute,
    hasBorrowerResponse,
    review: raw.review,
    reviews: Array.isArray(raw.reviews) ? raw.reviews : undefined,
  };
}

/**
 * Determine the viewer's role on an order deterministically.
 * Always prefer exact user IDs (`lenderId`/`borrowerId`) over names so
 * accounts with identical or overlapping first names never swap roles.
 */
export function resolveOrderRole(
  order: Pick<Order, 'role' | 'borrowerId' | 'lenderId' | 'borrowerName' | 'lenderName'> | null | undefined,
  currentUser: { id?: number | string | null; full_name?: string | null } | null | undefined,
  fallbackRole?: OrderRole,
): OrderRole {
  if (order && currentUser) {
    if (currentUser.id != null) {
      const uid = String(currentUser.id);
      if (order.lenderId && uid === order.lenderId) return 'Lender';
      if (order.borrowerId && uid === order.borrowerId) return 'Borrower';
    }
    if (!order.lenderId && !order.borrowerId && currentUser.full_name) {
      const userNorm = currentUser.full_name.trim().toLowerCase();
      const lenderNorm = (order.lenderName || '').trim().toLowerCase();
      const borrowerNorm = (order.borrowerName || '').trim().toLowerCase();
      if (lenderNorm && userNorm === lenderNorm && userNorm !== borrowerNorm) {
        return 'Lender';
      }
      if (borrowerNorm && userNorm === borrowerNorm && userNorm !== lenderNorm) {
        return 'Borrower';
      }
    }
  }
  return fallbackRole ?? order?.role ?? 'Borrower';
}

// Dashboard payloads group orders in several arrays (active_borrows, pending_requests, ...).
// Collect every order-like object (has an id and a status) and de-duplicate by id.
function collectDashboardOrders(data: any, role: OrderRole): Order[] {
  const byId = new Map<string, Order>();
  const walk = (node: any, depth: number) => {
    if (!node || depth > 3) return;
    if (Array.isArray(node)) {
      for (const item of node) {
        if (item && typeof item === 'object' && item.id != null && item.status != null) {
          const order = normalizeOrder(item, role);
          byId.set(order.id, order);
        }
      }
    } else if (typeof node === 'object') {
      for (const value of Object.values(node)) walk(value, depth + 1);
    }
  };
  walk(data, 0);
  return Array.from(byId.values());
}

async function getDashboardOrders(role: OrderRole): Promise<Order[]> {
  const path = role === 'Borrower' ? '/users/me/borrower-dashboard/' : '/users/me/lender-dashboard/';
  const { data } = await http.get<any>(path);
  return collectDashboardOrders(data, role);
}

/* =========================================================
   SHARED READS (owner: Danielo, CP-201). Do not change signatures.
   The backend now moves orders to Overdue / Expired whenever these endpoints are read
   (FE-BUG-3007), so the UI only reads `status`; no client-side timestamp checks.
========================================================= */

// Default fallback max number of active or pending borrow requests when backend config is unavailable.
export const BORROWING_LIMIT = 3;

function parsePositiveLimit(raw: unknown): number | undefined {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined;
}

// Fetch admin-configured borrowing_limit dynamically (FE-BUG-5011).
export async function getBorrowingLimit(): Promise<number> {
  if (USE_MOCK) return BORROWING_LIMIT;

  const extractLimit = (data: any): number | undefined => {
    if (!data || typeof data !== 'object') return undefined;
    return (
      parsePositiveLimit(data.borrowing_limit) ??
      parsePositiveLimit(data.max_borrowing_limit) ??
      parsePositiveLimit(data.borrow_limit) ??
      parsePositiveLimit(data.max_active_borrows) ??
      parsePositiveLimit(data.limit) ??
      parsePositiveLimit(data.config?.borrowing_limit) ??
      parsePositiveLimit(data.system_config?.borrowing_limit) ??
      parsePositiveLimit(data.borrowing?.limit)
    );
  };

  // 1. Primary: borrower dashboard payload often includes borrowing_limit
  try {
    const { data } = await http.get<any>('/users/me/borrower-dashboard/');
    const found = extractLimit(data);
    if (found) return found;
  } catch {
    // Fall through to system config endpoints
  }

  // 2. Fallback: public/authenticated system config endpoints
  const configPaths = ['/config/', '/system-config/', '/settings/borrowing-limit/', '/auth/me/'];
  for (const path of configPaths) {
    try {
      const { data } = await http.get<any>(path);
      const found = extractLimit(data);
      if (found) return found;
    } catch {
      // Try next endpoint
    }
  }

  return BORROWING_LIMIT;
}

// All of the signed-in user's orders; pass a role to get only one side.
export async function getMyOrders(role?: OrderRole): Promise<Order[]> {
  if (USE_MOCK) return role ? mockOrders.filter((o) => o.role === role) : mockOrders;
  try {
    const { data } = await http.get<any>('/orders/', { params: role ? { role: role.toLowerCase() } : undefined });
    const list = Array.isArray(data) ? data : (data?.results ?? []);
    if (Array.isArray(list)) {
      const orders = list.map((item) => normalizeOrder(item, role));
      return role ? orders.filter((o) => o.role === role) : orders;
    }
  } catch {
    // Fall back to the dashboard endpoints, which also trigger the automatic status updates.
    if (role) return getDashboardOrders(role);
    const [borrowed, lent] = await Promise.all([getDashboardOrders('Borrower'), getDashboardOrders('Lender')]);
    return [...borrowed, ...lent];
  }
  return [];
}

export async function getOrder(orderId: string, role?: OrderRole): Promise<Order> {
  if (USE_MOCK) return mockFind(orderId);
  try {
    const { data } = await http.get<any>(`/orders/${orderId}/`);
    return normalizeOrder(data, role);
  } catch (err: any) {
    if (mockOrders.some((o) => o.id === orderId)) {
      return mockFind(orderId);
    }
    const message = extractApiError(err);
    throw new Error(message);
  }
}

/* =========================================================
   CP-501 Request to borrow a listing (owner: Member B)
========================================================= */

export interface BorrowRequestInput {
  listingId: string;
  startDate: string;
  endDate: string;
  message?: string;
}

// Machine-readable codes returned by POST /orders/ (HTTP 400). Branch on `error.code`.
export type BorrowRequestErrorCode =
  | 'borrowing_limit_reached'
  | 'date_conflict'
  | 'own_listing'
  | 'listing_unavailable'
  | 'unknown';

export class BorrowRequestError extends Error {
  code: BorrowRequestErrorCode;
  conflictingRange?: { startDate: string; endDate: string };
  borrowingLimit?: number;

  constructor(
    code: BorrowRequestErrorCode,
    message: string,
    conflictingRange?: { startDate: string; endDate: string },
    borrowingLimit?: number,
  ) {
    super(message);
    this.name = 'BorrowRequestError';
    this.code = code;
    this.conflictingRange = conflictingRange;
    this.borrowingLimit = borrowingLimit;
    Object.setPrototypeOf(this, BorrowRequestError.prototype);
  }
}

const BORROW_ERROR_CODES: BorrowRequestErrorCode[] = [
  'borrowing_limit_reached',
  'date_conflict',
  'own_listing',
  'listing_unavailable',
];

export async function createBorrowRequest(
  input: BorrowRequestInput
): Promise<Order> {
  // Validate listing ID before making an API request.
  const listingId = Number(input.listingId);

  if (!Number.isInteger(listingId) || listingId <= 0) {
    throw new Error('Invalid listing ID. Please try again.');
  }

  // Validate date inputs.
  if (!input.startDate || !input.endDate) {
    throw new Error('Please select your borrowing dates.');
  }

  if (input.startDate > input.endDate) {
    throw new Error('The return date cannot be earlier than the start date.');
  }

  // Mock behavior.
  if (USE_MOCK) {
    const order: Order = {
      id: `o${mockOrders.length + 1}`,
      orderNumber: `BRB-${String(200 + mockOrders.length)}`,
      role: 'Borrower',
      listingTitle: 'Requested listing',
      status: 'Requested',
      startDate: input.startDate,
      endDate: input.endDate,
      counterpart: 'Lender',
      pickupLocation: 'PUP Main Gate',
    };

    mockOrders = [...mockOrders, order];
    return order;
  }

  const payload = {
    listing_id: listingId,
    start_date: input.startDate,
    end_date: input.endDate,
    ...(input.message?.trim()
      ? { notes: input.message.trim() }
      : {}),
  };

  try {
    const { data } = await http.post<any>('/orders/', payload);

    return normalizeOrder(data, 'Borrower');
  } catch (error: any) {
    const response = error?.response?.data ?? {};
    const rawCode = String(response.code ?? '').toLowerCase();
    const detail = extractApiError(error);

    const code: BorrowRequestErrorCode = (BORROW_ERROR_CODES as string[]).includes(rawCode)
      ? (rawCode as BorrowRequestErrorCode)
      : 'unknown';

    const range = response.conflicting_range;
    const conflictingRange =
      range?.start_date && range?.end_date
        ? { startDate: String(range.start_date), endDate: String(range.end_date) }
        : undefined;

    const borrowingLimit =
      parsePositiveLimit(response.borrowing_limit) ??
      parsePositiveLimit(response.limit) ??
      parsePositiveLimit(response.max_limit);

    throw new BorrowRequestError(code, detail, conflictingRange, borrowingLimit);
  }
}

/* =========================================================
   CP-502  Accept or decline a borrow request  (owner: Member B)
========================================================= */

export async function respondToRequest(orderId: string, decision: 'accept' | 'decline'): Promise<Order> {
  if (USE_MOCK) return mockSetStatus(orderId, decision === 'accept' ? 'Confirmed' : 'Declined');
  try {
    const { data } = await http.post<any>(`/orders/${orderId}/${decision}/`);
    return normalizeOrder(data, 'Lender');
  } catch (error: any) {
    const message = extractApiError(error);
    throw new Error(message);
  }
}

/* =========================================================
   CP-503  Cancel a Requested or Confirmed order  (owner: Danielo)
========================================================= */

// Both parties can cancel before pickup. `reason` is required, `details` optional (HTML 41).
export async function cancelOrder(orderId: string, reason: string, details?: string): Promise<Order> {
  if (USE_MOCK) return mockSetStatus(orderId, 'Cancelled');
  const fullReason = details && details.trim() ? `${reason}: ${details.trim()}` : reason;
  try {
    const { data } = await http.post<any>(`/orders/${orderId}/cancel/`, { reason: fullReason });
    return normalizeOrder(data);
  } catch (error: any) {
    const message = extractApiError(error);
    throw new Error(message);
  }
}

/* =========================================================
   CP-504 / CP-505  Handover and return codes  (owner: Member B)
   Lender shows the handover code, Borrower enters it; Borrower shows the return code,
   Lender enters it. Codes are single-use, expire, and lock after repeated wrong tries.
   The SERVER owns the expiry and lockout clocks, so screens always re-read them on mount
   (FE-BUG-3003 / FE-BUG-3004). Nothing important lives only in app memory.

   GET  /orders/{id}/handover-code/            active code + original expiry (never regenerates)
   POST /codes/generate-handover/              issue / renew a code      { order_id }
   GET  /codes/verify-handover/?order_id=      lockout status, no guess sent
   POST /codes/verify-handover/                submit a code             { order_id, code }
   (same four for `return`; verify-return also takes `flagged`)
========================================================= */

export type CodeKind = 'handover' | 'return';

export interface OrderCode {
  code: string;
  expiresAt: string; // ISO timestamp from the server
  remainingSeconds?: number;
  isExpired?: boolean;
}

export type OrderCodeErrorKind = 'incorrect' | 'expired' | 'used' | 'locked';
export class OrderCodeError extends Error {
  kind: OrderCodeErrorKind;
  lockedUntil?: string;
  remainingSeconds?: number;
  failedAttempts?: number;

  constructor(
    kind: OrderCodeErrorKind,
    extra: { lockedUntil?: string; remainingSeconds?: number; failedAttempts?: number; message?: string } = {},
  ) {
    super(extra.message || `Code ${kind}.`);
    this.name = 'OrderCodeError';
    this.kind = kind;
    this.lockedUntil = extra.lockedUntil;
    this.remainingSeconds = extra.remainingSeconds;
    this.failedAttempts = extra.failedAttempts;
    Object.setPrototypeOf(this, OrderCodeError.prototype);
  }
}

export const CODE_LOCKOUT_MAX_ATTEMPTS = 5;
const CODE_LOCKOUT_MOCK_MS = 15 * 60 * 1000;
const MOCK_CODES: Record<CodeKind, string> = { handover: '630528', return: '531846' };
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

const orderIdParam = (orderId: string): number | string => {
  const n = Number(orderId);
  return Number.isInteger(n) && n > 0 ? n : orderId;
};

// ---- mock state (only used when EXPO_PUBLIC_USE_MOCK is on) ----
const mockIssuedCodes = new Map<string, OrderCode>();
const mockLockouts = new Map<string, { failed: number; lockedUntil: number | null }>();

function mockLockoutState(kind: CodeKind, orderId: string): OrderLockout {
  const key = `${kind}:${orderId}`;
  const saved = mockLockouts.get(key);
  if (!saved) return { isLockedOut: false, remainingLockoutSeconds: 0, failedAttempts: 0 };
  const remaining = saved.lockedUntil ? Math.max(0, Math.ceil((saved.lockedUntil - Date.now()) / 1000)) : 0;
  if (saved.lockedUntil && remaining === 0) {
    mockLockouts.delete(key);
    return { isLockedOut: false, remainingLockoutSeconds: 0, failedAttempts: 0 };
  }
  return {
    isLockedOut: remaining > 0,
    lockedUntil: saved.lockedUntil ? new Date(saved.lockedUntil).toISOString() : undefined,
    remainingLockoutSeconds: remaining,
    failedAttempts: saved.failed,
  };
}

function mockRegisterFailure(kind: CodeKind, orderId: string): never {
  const key = `${kind}:${orderId}`;
  const failed = (mockLockouts.get(key)?.failed ?? 0) + 1;
  if (failed >= CODE_LOCKOUT_MAX_ATTEMPTS) {
    const lockedUntil = Date.now() + CODE_LOCKOUT_MOCK_MS;
    mockLockouts.set(key, { failed, lockedUntil });
    throw new OrderCodeError('locked', {
      lockedUntil: new Date(lockedUntil).toISOString(),
      remainingSeconds: Math.ceil(CODE_LOCKOUT_MOCK_MS / 1000),
      failedAttempts: failed,
    });
  }
  mockLockouts.set(key, { failed, lockedUntil: null });
  throw new OrderCodeError('incorrect', { failedAttempts: failed });
}

function parseOrderCode(data: any): OrderCode {
  const code = data?.code_value ?? data?.code;
  let expiresAt = data?.expires_at ?? data?.expiresAt;
  const remaining = Number(data?.remaining_seconds);

  if ((!expiresAt || !Number.isFinite(new Date(expiresAt).getTime())) && Number.isFinite(remaining)) {
    expiresAt = new Date(Date.now() + remaining * 1000).toISOString();
  }
  if (!code || !expiresAt || !Number.isFinite(new Date(expiresAt).getTime())) {
    throw new Error('The code API did not return a valid code and expiration timestamp.');
  }
  return {
    code: String(code),
    expiresAt: String(expiresAt),
    remainingSeconds: Number.isFinite(remaining) ? remaining : undefined,
    isExpired: Boolean(data?.is_expired),
  };
}

function isUsable(value: OrderCode | null | undefined): value is OrderCode {
  if (!value || value.isExpired) return false;
  return new Date(value.expiresAt).getTime() > Date.now();
}

// Reads the active code and its ORIGINAL expiry. Never regenerates. Returns null if there is none.
async function fetchActiveCode(kind: CodeKind, orderId: string): Promise<OrderCode | null> {
  if (USE_MOCK) {
    const mock = mockIssuedCodes.get(`${kind}:${orderId}`);
    return isUsable(mock) ? mock : null;
  }
  try {
    const { data } = await http.get<any>(`/orders/${orderId}/${kind}-code/`);
    if (!data?.has_active_code && !(data?.code_value ?? data?.code)) {
      return null;
    }
    const parsed = parseOrderCode(data);
    return isUsable(parsed) ? parsed : null;
  } catch (error: any) {
    // 404 / 400 = no active code yet; anything else is a real failure.
    const status = error?.response?.status;
    if (status === 404 || status === 400 || status === 410) return null;
    if (!isAxiosError(error)) return null; // malformed payload: treat as no usable code and regenerate
    throw new Error(extractApiError(error));
  }
}

// Issues a NEW code (or renews an expired one) and a fresh expiry.
async function issueCode(kind: CodeKind, orderId: string): Promise<OrderCode> {
  if (USE_MOCK) {
    const result: OrderCode = {
      code: MOCK_CODES[kind],
      expiresAt: new Date(Date.now() + THREE_HOURS_MS).toISOString(),
    };
    mockIssuedCodes.set(`${kind}:${orderId}`, result);
    return result;
  }
  try {
    const { data } = await http.post<any>(`/codes/generate-${kind}/`, { order_id: orderIdParam(orderId) });
    return parseOrderCode(data);
  } catch (error: any) {
    throw new Error(errorMessage(error));
  }
}

async function getOrIssueCode(kind: CodeKind, orderId: string): Promise<OrderCode> {
  const active = await fetchActiveCode(kind, orderId);
  if (active) return active;
  return issueCode(kind, orderId);
}

// Lockout status without sending a guess.
export async function getCodeLockout(kind: CodeKind, orderId: string): Promise<OrderLockout> {
  if (USE_MOCK) return mockLockoutState(kind, orderId);
  const { data } = await http.get<any>(`/codes/verify-${kind}/`, { params: { order_id: orderIdParam(orderId) } });
  return (
    parseLockout(data) ?? { isLockedOut: false, remainingLockoutSeconds: 0, failedAttempts: 0 }
  );
}

// Maps a failed verify request to an OrderCodeError (or a plain Error with the server message).
function toCodeError(error: any): Error {
  const data = error?.response?.data ?? {};
  const status = error?.response?.status;
  const rawCode = data.error_code ?? data.code;
  const serverCode = typeof rawCode === 'string' ? rawCode.toLowerCase() : '';
  const fallbackFieldDetail = Array.isArray(rawCode) && rawCode[0] ? String(rawCode[0]) : '';
  const detail = (
    typeof data.detail === 'string' && data.detail ? data.detail : fallbackFieldDetail
  ).toLowerCase();
  const failedAttempts = data.failed_attempts != null ? Number(data.failed_attempts) : undefined;

  if (status === 429 || serverCode === 'lockout_active' || detail.includes('locked')) {
    const remaining = Number(data.remaining_seconds ?? data.remaining_lockout_seconds);
    return new OrderCodeError('locked', {
      lockedUntil: typeof data.locked_until === 'string' ? data.locked_until : undefined,
      remainingSeconds: Number.isFinite(remaining) ? remaining : undefined,
      failedAttempts,
    });
  }
  if (serverCode === 'invalid_code' || detail.includes('invalid') || detail.includes('incorrect')) {
    return new OrderCodeError('incorrect', { failedAttempts });
  }
  if (serverCode === 'code_expired' || detail.includes('expire')) {
    return new OrderCodeError('expired');
  }
  if (serverCode === 'code_used' || detail.includes('already been used') || detail.includes('used')) {
    return new OrderCodeError('used');
  }
  return new Error(extractApiError(error));
}

/* ---------- CP-504 handover ---------- */

// Used by the Lender "show code" screen: reuses the active code, generates only when none/expired.
export async function getOrGenerateHandoverCode(orderId: string): Promise<OrderCode> {
  return getOrIssueCode('handover', orderId);
}

// "Request New Code" button.
export async function generateHandoverCode(orderId: string): Promise<OrderCode> {
  return issueCode('handover', orderId);
}

// Kept so existing imports keep compiling; the server is now the source of truth.
export function clearHandoverCodeCache(orderId: string): void {
  mockIssuedCodes.delete(`handover:${orderId}`);
}

export function getHandoverLockout(orderId: string): Promise<OrderLockout> {
  return getCodeLockout('handover', orderId);
}

// Throws OrderCodeError. On success the order becomes Active.
export async function confirmHandover(orderId: string, code: string): Promise<Order> {
  if (USE_MOCK) {
    if (mockLockoutState('handover', orderId).isLockedOut) {
      const l = mockLockoutState('handover', orderId);
      throw new OrderCodeError('locked', { lockedUntil: l.lockedUntil, remainingSeconds: l.remainingLockoutSeconds });
    }
    if (code !== MOCK_CODES.handover) mockRegisterFailure('handover', orderId);
    mockLockouts.delete(`handover:${orderId}`);
    clearHandoverCodeCache(orderId);
    return mockSetStatus(orderId, 'Active');
  }
  try {
    const { data } = await http.post<any>('/codes/verify-handover/', { order_id: orderIdParam(orderId), code });
    return normalizeOrder(data, 'Borrower');
  } catch (error: any) {
    throw toCodeError(error);
  }
}

/* ---------- CP-505 return ---------- */
// `damaged` sends flagged:true; the order becomes Disputed and stays that way until an admin
// resolves it. This is intentional (it blocks "Completed" while a damage claim is open).

export async function getOrGenerateReturnCode(orderId: string): Promise<OrderCode> {
  return getOrIssueCode('return', orderId);
}

export async function generateReturnCode(orderId: string): Promise<OrderCode> {
  return issueCode('return', orderId);
}

export function getReturnLockout(orderId: string): Promise<OrderLockout> {
  return getCodeLockout('return', orderId);
}

export async function confirmReturn(
  orderId: string,
  code: string,
  options: { damaged: boolean; description?: string }
): Promise<Order> {
  if (USE_MOCK) {
    const l = mockLockoutState('return', orderId);
    if (l.isLockedOut) {
      throw new OrderCodeError('locked', { lockedUntil: l.lockedUntil, remainingSeconds: l.remainingLockoutSeconds });
    }
    if (code !== MOCK_CODES.return) mockRegisterFailure('return', orderId);
    mockLockouts.delete(`return:${orderId}`);
    mockIssuedCodes.delete(`return:${orderId}`);
    return mockSetStatus(orderId, options.damaged ? 'Disputed' : 'Completed');
  }
  try {
    const { data } = await http.post<any>('/codes/verify-return/', {
      order_id: orderIdParam(orderId),
      code,
      flagged: options.damaged,
    });
    return normalizeOrder(data, 'Lender');
  } catch (error: any) {
    throw toCodeError(error);
  }
}

/* =========================================================
   Damage report with photo/video evidence (FE-BUG-3005 part 2)
   POST /orders/{id}/damage-report/  multipart: description + evidence (repeatable)
========================================================= */

export interface DamageEvidenceFile {
  uri: string;
  kind: 'photo' | 'video';
  fileName?: string | null;
  mimeType?: string | null;
  file?: File; // web only: the picker's real File when available
}

export interface DamageReportResult {
  id: number | string;
  status: string;
}

const filedDisputeOrderIds = new Set<string>();
const filedBorrowerResponseOrderIds = new Set<string>();

export function isDisputeFiledLocally(orderId?: string | null): boolean {
  return Boolean(orderId && filedDisputeOrderIds.has(String(orderId)));
}

export function hasDisputeFiled(
  order?: Pick<Order, 'id' | 'status' | 'hasDispute'> | null,
  orderId?: string | null,
): boolean {
  if (!order) return isDisputeFiledLocally(orderId);
  return (
    Boolean(order.hasDispute) ||
    order.status === 'Disputed' ||
    isDisputeFiledLocally(order.id ?? orderId)
  );
}

export function hasBorrowerResponded(
  order?: Pick<Order, 'id' | 'hasBorrowerResponse'> | null,
  orderId?: string | null,
): boolean {
  const id = order?.id ?? orderId;
  return Boolean(order?.hasBorrowerResponse) || Boolean(id && filedBorrowerResponseOrderIds.has(String(id)));
}

function normalizeEvidenceMeta(item: DamageEvidenceFile): { name: string; type: string } {
  const defaultType = item.kind === 'photo' ? 'image/jpeg' : 'video/mp4';
  const defaultExt = item.kind === 'photo' ? '.jpg' : '.mp4';
  const rawMime = (item.mimeType || '').trim();
  const type = rawMime.includes('/') ? rawMime : defaultType;

  const uriTail = item.uri ? item.uri.split('/').pop()?.split('?')[0] : '';
  const candidateName = (item.fileName || uriTail || '').trim() || `evidence${defaultExt}`;
  const match = candidateName.match(/(\.[a-z0-9]{2,5})$/i);
  const ext = match ? match[1].toLowerCase() : defaultExt;
  const rawStem = match ? candidateName.slice(0, -ext.length) : candidateName;
  const safeStem = rawStem.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 36) || 'evidence';
  return { name: `${safeStem}${ext}`, type };
}

function multipartRequestConfig() {
  return Platform.OS !== 'web'
    ? { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 }
    : { timeout: 120000 };
}

async function appendEvidence(form: FormData, item: DamageEvidenceFile): Promise<void> {
  const { name, type } = normalizeEvidenceMeta(item);

  if (Platform.OS === 'web') {
    if (item.file) {
      form.append('evidence', item.file);
      return;
    }
    const res = await fetch(item.uri);
    const blob = await res.blob();
    form.append('evidence', new File([blob], name, { type: blob.type || type }));
    return;
  }
  form.append('evidence', { uri: item.uri, name, type } as any);
}

export async function submitDamageReport(
  orderId: string,
  description: string,
  files: DamageEvidenceFile[],
  returnCode?: string,
): Promise<DamageReportResult> {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 500));
    mockSetStatus(orderId, 'Disputed');
    filedDisputeOrderIds.add(String(orderId));
    return { id: 1, status: 'submitted' };
  }
  try {
    const form = new FormData();
    form.append('description', description.trim());
    if (returnCode?.trim()) {
      form.append('return_code', returnCode.trim());
    }
    for (const item of files) await appendEvidence(form, item);
    // Explicitly set multipart Content-Type on native (matching listingsService) so Android/iOS serialize FormData reliably.
    const { data } = await http.post<any>(
      `/orders/${orderId}/damage-report/`,
      form,
      multipartRequestConfig(),
    );
    filedDisputeOrderIds.add(String(orderId));
    return { id: data?.id, status: String(data?.status ?? 'submitted') };
  } catch (error: any) {
    throw new Error(errorMessage(error));
  }
}

// OWNER: Danielo | CP-903
export async function submitDisputeResponse(
  orderId: string,
  description: string,
  files: DamageEvidenceFile[],
): Promise<{ id?: number; status: string }> {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 500));
    filedBorrowerResponseOrderIds.add(String(orderId));
    return { id: 1, status: 'response_submitted' };
  }
  try {
    const form = new FormData();
    form.append('description', description.trim());
    for (const item of files) await appendEvidence(form, item);
    const { data } = await http.post<any>(
      `/orders/${orderId}/dispute-response/`,
      form,
      multipartRequestConfig(),
    );
    filedBorrowerResponseOrderIds.add(String(orderId));
    return { id: data?.id, status: String(data?.status ?? 'response_submitted') };
  } catch (error: any) {
    throw new Error(errorMessage(error));
  }
}
