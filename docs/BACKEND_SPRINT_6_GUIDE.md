# Backend Team Integration & Alignment Guide (Sprint 6 — Final Bug Fixes & Polishing)

This document outlines every fix and UI polish implemented on the `sprint-6` frontend branch, the **exact API endpoints, request payloads, and response contracts** expected by the mobile app, and which tickets require backend updates vs. a fresh Android APK build.

All endpoints below are relative to `EXPO_PUBLIC_API_URL` (e.g. `http://localhost:8000/api/v1`).

---

## Summary Checklist

| Ticket | Area | Needs Backend Change? | Backend / Build Requirement |
|---|---|---|---|
| **FE-BUG-6003** | Notifications Center (`NotificationsScreen`, `notificationsService.ts`) | **Yes** | Add `POST /notifications/{id}/unread/` (or `PATCH`), `DELETE /notifications/{id}/`, and `DELETE /notifications/clear-all/` |
| **FE-BUG-6004** | Completed Order Counterpart Review (`ReviewAction.tsx`, `reviewsService.ts`) | **Yes** | Return both participants' reviews on `GET /orders/{id}/review/` (and/or `GET /reviews/?order_id={id}`) with `reviewer_id`, `reviewee_id`, and `target_role` |
| **FE-BUG-5007** | Chat Page Android Scroll & Bottom Navbar (`ChatThreadScreen.tsx`, `app.json`) | No (Rebuild APK) | Rebuild Android APK (`eas build -p android`) so `softwareKeyboardLayoutMode: "resize"` & native `SafeAreaView` take effect |
| **FE-BUG-5010** | Handover Code & Dispute Response Android Navbar & Error Overlays | No (Rebuild APK) | Rebuild Android APK (`eas build -p android`) from `sprint-6` |
| **FE-BUG-6001** | Profile Page "View All" for Past Orders & Reviews (`PastOrdersScreen`, `AllReviewsScreen`) | No | Uses existing `GET /orders/` and `GET /reviews/` endpoints |
| **FE-BUG-6002** | Profile Page Animated Pull-to-Refresh (`ProfileScreen.tsx`) | No | Uses existing profile, orders, verification, and reviews endpoints |

---

## 1. Sprint 6 Tickets Requiring Backend Alignment

### **FE-BUG-6003: Notifications Center — Clear All & Per-Notification Kebab Actions**
- **What Frontend Did:**
  - Replaced the `"Mark all as read"` header action in `NotificationsScreen.tsx` with **`"Clear all notifications"`** (with a destructive confirmation modal).
  - Added a kebab menu (`⋮`) on every notification card with three actions:
    1. **Mark as Read**
    2. **Mark as Unread**
    3. **Remove Notification**
  - Added `markAsUnread(id)`, `removeNotification(id)`, and `clearAllNotifications(ids)` in `notificationsService.ts` with optimistic UI updates and automatic rollback on failure.
- **What Backend Needs to Implement / Align:**
  1. **Mark single notification as unread — `POST /notifications/{id}/unread/`** *(or `PATCH /notifications/{id}/` with `{ "is_read": false }`)*:
     - Scope strictly to `Notification.objects.filter(pk=id, recipient=request.user)`.
     - Set `is_read = False` (and `read_at = None` if tracked) and return HTTP `200 OK` (or `204 No Content`).
     - *(Frontend tries `POST /notifications/{id}/unread/` first, then automatically falls back to `PATCH /notifications/{id}/` `{ "is_read": false, "read": false }`.)*
  2. **Remove single notification — `DELETE /notifications/{id}/`**:
     - Delete (or soft-hide) the notification belonging to `request.user`.
     - Return HTTP `204 No Content` (or `200 OK`).
  3. **Clear all notifications — `DELETE /notifications/clear-all/`** *(or `POST /notifications/clear-all/`)*:
     - Delete (or soft-hide) all notifications belonging to `request.user`.
     - Return HTTP `204 No Content` (or `200 OK`).
     - *(Note: If the bulk endpoint returns `404`/`405`, the frontend falls back to calling `DELETE /notifications/{id}/` for each visible notification ID, so implementing `DELETE /notifications/{id}/` + `DELETE /notifications/clear-all/` makes bulk clearing a single fast query.)*

---

### **FE-BUG-6004: Display Counterparty Review on Completed Order Detail Page**
- **What Frontend Did:**
  - Added `getOrderReviewsPair(order, viewerRole)` in `reviewsService.ts` and updated `ReviewAction.tsx` on `OrderDetailScreen.tsx` (shown when order status is `Completed`).
  - `OrderDetailScreen` now independently displays:
    1. **Your Review** (or the **`Rate & Review`** button if the signed-in user has not reviewed yet).
    2. **Lender's Review** (when viewed by the Borrower) / **Borrower's Review** (when viewed by the Lender), showing the counterparty's name, 1–5 star rating, written comment, and submission date (or a subtle pending card if the counterparty hasn't reviewed yet).
  - Updated `getOrderReview(orderId)` so `ReviewFormScreen` checks the **current user's** reviewer ID and never mistakes the counterparty's review for `"Already Reviewed"`.
- **What Backend Needs to Implement / Align:**
  1. **`GET /orders/{orderId}/review/` — Return BOTH participants' reviews for the order** (accessible to either the order's borrower or lender):
     - Do **not** return `404` when `request.user` hasn't submitted a review yet if the counterparty *has* submitted one!
     - Recommended response shape (either this explicit object or a JSON array `[...]` of all reviews on the order — the frontend supports both):
       ```json
       {
         "my_review": {
           "id": 21,
           "order_id": 42,
           "rating": 5,
           "comment": "Smooth handoff and item worked great!",
           "created_at": "2026-12-05T10:00:00Z",
           "reviewer": {
             "id": 8,
             "full_name": "Neo Ervine Y. Geroda",
             "is_verified": true
           },
           "reviewee_id": 5,
           "target_role": "lender"
         },
         "counterpart_review": {
           "id": 22,
           "order_id": 42,
           "rating": 5,
           "comment": "Great borrower! Returned right on time.",
           "created_at": "2026-12-05T11:15:00Z",
           "reviewer": {
             "id": 5,
             "full_name": "Princess Izzy Dancal",
             "is_verified": true
           },
           "reviewee_id": 8,
           "target_role": "borrower"
         }
       }
       ```
       *(When one side hasn't reviewed yet, set `"my_review": null` or `"counterpart_review": null`, or return a 1-element array with `reviewer.id`, `reviewee_id`, and `target_role` populated so the client knows which side wrote it.)*
  2. **`GET /reviews/?order_id={orderId}`**:
     - Allow filtering `GET /reviews/` by `order_id` for participants of that order as a secondary lookup.

---

## 2. Frontend-Only & Native Android APK Fixes (No Backend Code Changes Needed)

### **FE-BUG-5007: Chat Page Scroll Cut-Off & Bottom Navbar Overlap (Oppo A98 360×800px)**
- **What Frontend Did:**
  - Removed `justifyContent: 'flex-end'` from non-empty `FlatList` `contentContainerStyle` in `ChatThreadScreen.tsx` (which caused Android `FlatList` to clip scrollable messages mid-page) and added `minHeight: 0` flex bounds + `onLayout`/`onContentSizeChange` auto-scroll.
  - Wrapped the chat composer in native `<SafeAreaView edges={['bottom']}>`, compacted quick-reply chips into a single horizontal scroll row for `360 × 800px` screens, gated `KeyboardAvoidingView` on Android to active keyboard visibility so it never locks a truncated height after keyboard dismissal, and added `"softwareKeyboardLayoutMode": "resize"` to `app.json`.
- **QA / Release Note:** Requires a **new Android APK build** (`eas build --platform android`) so the `app.json` Android keyboard resize mode is compiled into `AndroidManifest.xml`.

### **FE-BUG-5010: Handover Code & Dispute Response Navbar Safe Area & Error Overlays (Oppo A98 360×800px)**
- **What Frontend Did:**
  - Wrapped sticky footers on `HandoverCodeScreen.tsx` and `DisputeResponseScreen.tsx` in native `<SafeAreaView edges={['bottom']}>` with Android bottom fallback padding, and moved `"Confirm Pickup"` into the sticky footer on `HandoverCodeScreen` so primary actions stay pinned cleanly above the Android navigation bar.
  - Wired centered, design-system-styled `<Modal>` error overlays (with `shadow.card`, border, icon badge, and primary action button) across all load, validation, code-attempt, lockout, and submission error paths.

### **FE-BUG-6001: "View All" Buttons for Past Orders & Reviews on Profile Page**
- **What Frontend Did:**
  - Added `"View All"` buttons and 3-item previews to both **Past Orders** (Borrower & Lender profile views) and **Reviews Received** (`ReviewsSection.tsx`).
  - Added dedicated full-list screens `PastOrdersScreen.tsx` (with status filter chips & pull-to-refresh) and `AllReviewsScreen.tsx` (with average rating summary, star filter chips, & pull-to-refresh), registered in `src/navigation/index.tsx` and `src/navigation/types.ts`.

### **FE-BUG-6002: Animated Loading Indicator on Profile Page Refresh**
- **What Frontend Did:**
  - Added pull-to-refresh (`RefreshControl`), a header refresh button with an inline spinner, and an animated `"Refreshing profile..."` indicator banner on `ProfileScreen.tsx` that reloads user profile, verification status, lender status, borrowing limit, orders, notifications, and reviews in parallel.
