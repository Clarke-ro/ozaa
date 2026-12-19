import type {
  BillQuote,
  Channel,
  Ingredient,
  IngredientInput,
  IngredientPatch,
  Recipe,
  RecipeLine,
  StockChange,
  StockChangeInput,
  ChannelKind,
  ChannelPatch,
  ChowdeckKeysInput,
  BillQuoteRequest,
  Business,
  Call,
  ConsentInput,
  CreateOrderRequest,
  CustomLink,
  CustomLinkInput,
  FeedbackItem,
  FloorTable,
  GuestSession,
  InitializePaymentRequest,
  InsightsReport,
  Location,
  LocationInput,
  LocationPatchInput,
  LoyaltyActionDecisionInput,
  LoyaltyAnalyticsReport,
  LoyaltyAutomationAction,
  LoyaltyAutomationScanResult,
  LoyaltyAutomationsPatch,
  LoyaltyAutomationsView,
  LoyaltyCard,
  LoyaltyCustomerSummary,
  LoyaltyProgram,
  LoyaltyScanResult,
  Menu,
  OwnerCreateOrderRequest,
  SalesReport,
  ManualPaymentMethod,
  ManualPayments,
  FeePassing,
  PaymentSettings,
  PaystackKeysInput,
  MenuCategory,
  MenuCategoryInput,
  MenuItem,
  MenuItemInput,
  ModifierGroup,
  ModifierGroupInput,
  Offer,
  OnboardingInput,
  Order,
  OtpPurpose,
  LoyaltyToken,
  OwnerDashboard,
  Payment,
  ScannerDevice,
  ServiceSettings,
  ShiftReport,
  StaffMember,
  StaffRole,
  StaffUser,
  Table,
  TablePatch,
  Reservation,
  ReservationInput,
  ReservationPatch,
  ThemeInput,
  VenuePublic,
  VenueSettings,
  VenueSettingsPatch,
  VenueTheme,
  VenueTransaction,
  WaiterCall,
  WaiterReason,
  Wifi,
  WrittenReview,
  Currency,
  BusinessPatch,
  CustomerTag,
  LoyaltyCustomerDetail,
  LoyaltyScanLogEntry,
  OwnerNotification,
  OwnerNotificationKind,
  Promo,
  PromoInput,
  PromoPatch,
  StaffProfilePatch,
  VenueEvent,
  MenuSourceContentType,
  MenuImportCreateRequest,
  MenuImportJob,
  MenuImportApplyRequest,
  MenuImportApplyResult,
  PhotoStudioCreateRequest,
  PhotoStudioJob,
} from './types';
import type { LiveState } from '../live/pollMs';

/** What a waiter-call update sends: a status, a reply the guest sees (it also resolves), or a snooze. */
export type WaiterCallUpdate = {
  status?: 'acknowledged' | 'resolved';
  reply?: string;
  snoozeMinutes?: number;
};

export type NotificationPage = {
  items: OwnerNotification[];
  unreadCount: number;
  countsByKind: Record<string, number>;
  nextCursor?: string | null;
};

/** What the live stream tells its watcher: each nudge, and whether the stream is open. */
export type LiveHandlers = {
  onEvent: (event: VenueEvent) => void;
  onState: (state: LiveState) => void;
};

export type TokenSource = {
  guest: () => string | null;
  access: () => string | null;
  loyalty?: () => string | null;
};

export type ApiClient = {
  requestOtp(
    body: { phone: string; purpose: OtpPurpose },
    call?: Call,
  ): Promise<{ expiresInSeconds: number; resendInSeconds: number }>;
  verifyOtp(body: { phone: string; code: string; purpose: OtpPurpose }): Promise<LoyaltyToken>;
  getMe(): Promise<StaffUser>;
  /** Says yes to an invite in StaffUser.pendingInvites. The answer lists the venue in `venues`. */
  acceptMyInvite(membershipId: string): Promise<StaffUser>;
  /** Says no to an invite. It goes from the owner's staff list too. */
  declineMyInvite(membershipId: string): Promise<void>;
  createGuestSession(body: {
    venueSlug: string;
    tableCode?: string;
    /** The table's key from its QR code (?k=…). Needed with tableCode. */
    tableKey?: string;
    language?: 'en' | 'tw' | 'ga' | 'ee' | 'fr';
  }): Promise<GuestSession>;
  getVenue(slug: string, call?: Call): Promise<VenuePublic>;
  getMenu(slug: string, call?: Call): Promise<Menu>;
  getWifi(slug: string): Promise<Wifi>;
  listOffers(slug: string): Promise<{ items: Offer[] }>;
  createOrder(body: CreateOrderRequest, call: Call): Promise<Order>;
  getOrder(orderId: string, call?: Call): Promise<Order>;
  quoteBill(orderId: string, body: BillQuoteRequest): Promise<BillQuote>;
  initializePayment(body: InitializePaymentRequest, call: Call): Promise<Payment>;
  getPayment(reference: string): Promise<Payment>;
  verifyPayment(reference: string): Promise<Payment>;
  callWaiter(body: { reason: WaiterReason; note?: string }, call: Call): Promise<WaiterCall>;
  getWaiterCall(id: string): Promise<WaiterCall>;
  getVenueLoyaltyProgram(slug: string): Promise<LoyaltyProgram>;
  getMyLoyaltyCard(slug: string): Promise<LoyaltyCard>;
  joinLoyalty(
    slug: string,
    body: { firstName?: string; birthdayMonthDay?: string; consent: ConsentInput },
  ): Promise<LoyaltyCard>;
  leaveLoyalty(slug: string): Promise<void>;
  redeemReward(
    slug: string,
    body: { rewardId: string; orderId?: string },
    call: Call,
  ): Promise<LoyaltyCard>;
  createReview(
    body: {
      stars: number;
      highlights?: ('food' | 'service' | 'speed' | 'value' | 'vibe' | 'cleanliness')[];
      text?: string;
      orderId?: string;
    },
    call: Call,
  ): Promise<{ id: string; googleReviewUrl: string | null }>;
  getLeaderboard(slug: string): Promise<{
    period: string;
    entries: { rank: number; nickname: string; score: number; sample?: boolean }[];
    stampRule: { enabled: boolean; minScore: number };
  }>;
  submitScore(
    slug: string,
    body: { score: number; runId: string; durationMs: number; nickname?: string },
    call?: Call,
  ): Promise<{ rank: number | null; stampEarned: boolean }>;
  sendFeedback(body: { message: string; contactPhone?: string }): Promise<void>;
  ownerOnboard(body: OnboardingInput): Promise<StaffUser>;
  ownerGetVenue(venueId: string): Promise<VenueSettings>;
  ownerUpdateVenue(venueId: string, body: VenueSettingsPatch): Promise<VenueSettings>;
  ownerSetTheme(venueId: string, body: ThemeInput): Promise<VenueTheme>;
  ownerCreateMediaUpload(
    venueId: string,
    body: { kind: 'banner' | 'logo' | 'dish_photo'; contentType: string; sizeBytes: number },
  ): Promise<{ mediaId: string; uploadUrl: string; expiresAt: string }>;
  ownerGetServices(venueId: string): Promise<ServiceSettings>;
  ownerSetServices(venueId: string, body: ServiceSettings): Promise<ServiceSettings>;
  ownerListStaff(venueId: string): Promise<{ items: StaffMember[] }>;
  ownerInviteStaff(
    venueId: string,
    body: { phone: string; role: StaffRole; firstName: string; email?: string },
  ): Promise<StaffMember>;
  ownerRevokeStaff(venueId: string, staffId: string): Promise<void>;
  /** Owner only. The owner's own role can't change, and nobody can be made owner (409). */
  ownerUpdateStaff(
    venueId: string,
    staffId: string,
    body: { role?: Exclude<StaffRole, 'owner'>; tableCodes?: string[] },
  ): Promise<StaffMember>;
  /** "End shift": signs them out on every device. */
  ownerSignOutStaff(venueId: string, staffId: string): Promise<void>;
  /** Clears their PIN; they sign in with an SMS code next time and set a new one. */
  ownerResetStaffPin(venueId: string, staffId: string): Promise<void>;
  /** Sets this staff member's 4-digit counter PIN bound to one device. */
  setStaffPin(body: { pin: string; deviceId: string }): Promise<void>;
  /** Quick counter sign-in with a 4-digit PIN on a device that already signed in by code. */
  loginWithPin(body: {
    phone: string;
    pin: string;
    deviceId: string;
  }): Promise<{ signInToken: string }>;
  ownerListCategories(venueId: string): Promise<{ items: MenuCategory[] }>;
  ownerCreateCategory(venueId: string, body: MenuCategoryInput): Promise<MenuCategory>;
  ownerUpdateCategory(
    venueId: string,
    categoryId: string,
    body: MenuCategoryInput,
  ): Promise<MenuCategory>;
  ownerDeleteCategory(venueId: string, categoryId: string): Promise<void>;
  ownerCreateItem(venueId: string, body: MenuItemInput): Promise<MenuItem>;
  ownerUpdateItem(venueId: string, itemId: string, body: MenuItemInput): Promise<MenuItem>;
  /** The add-on library: groups many dishes share. It comes back in Menu.modifierGroups. */
  ownerCreateModifierGroup(venueId: string, body: ModifierGroupInput): Promise<ModifierGroup>;
  ownerUpdateModifierGroup(
    venueId: string,
    groupId: string,
    body: ModifierGroupInput,
  ): Promise<ModifierGroup>;
  /** Also takes the group off every dish that used it. */
  ownerDeleteModifierGroup(venueId: string, groupId: string): Promise<void>;
  /** Private 24h auto-swept upload slot for a menu source file (photo, PDF, CSV, Excel, Word). */
  ownerCreateMenuSourceUpload(
    venueId: string,
    body: { filename: string; contentType: MenuSourceContentType; sizeBytes: number },
    call?: Call,
  ): Promise<{ mediaId: string; uploadUrl: string; expiresAt: string }>;
  /** Starts reading a menu from uploaded files, a website link, or pasted text. */
  ownerCreateMenuImport(
    venueId: string,
    body: MenuImportCreateRequest,
    call?: Call,
  ): Promise<MenuImportJob>;
  /** Polls reading progress and extracted draft dishes for an import job. */
  ownerGetMenuImport(venueId: string, importId: string): Promise<MenuImportJob>;
  /** Applies the owner's confirmed dishes and shared add-on groups into the venue menu. */
  ownerApplyMenuImport(
    venueId: string,
    importId: string,
    body: MenuImportApplyRequest,
    call?: Call,
  ): Promise<MenuImportApplyResult>;
  /** Starts a Photo Studio job: cutout, retouch, or opt-in sample dish photos. */
  ownerCreatePhotoStudioJob(
    venueId: string,
    body: PhotoStudioCreateRequest,
    call?: Call,
  ): Promise<PhotoStudioJob>;
  /** Polls per-dish Photo Studio progress, before/after results, and monthly allowance. */
  ownerGetPhotoStudioJob(venueId: string, jobId: string): Promise<PhotoStudioJob>;
  /** Restores the EXIF-stripped original photo for a dish after a Photo Studio edit. */
  ownerRevertItemPhoto(venueId: string, itemId: string): Promise<MenuItem>;
  /** Stock (Phase 8): ingredients, their changes, and each dish's recipe. */
  ownerListIngredients(venueId: string): Promise<{ items: Ingredient[] }>;
  ownerCreateIngredient(venueId: string, body: IngredientInput): Promise<Ingredient>;
  ownerUpdateIngredient(
    venueId: string,
    ingredientId: string,
    body: IngredientPatch,
  ): Promise<Ingredient>;
  /** Also takes the ingredient off every recipe. */
  ownerDeleteIngredient(venueId: string, ingredientId: string): Promise<void>;
  ownerListStockChanges(venueId: string, ingredientId: string): Promise<{ items: StockChange[] }>;
  ownerAddStockChange(
    venueId: string,
    ingredientId: string,
    body: StockChangeInput,
    call?: Call,
  ): Promise<Ingredient>;
  ownerGetRecipe(venueId: string, menuItemId: string): Promise<Recipe>;
  ownerSetRecipe(
    venueId: string,
    menuItemId: string,
    body: { lines: RecipeLine[] },
  ): Promise<Recipe>;
  ownerDeleteItem(venueId: string, itemId: string): Promise<void>;
  ownerListTables(venueId: string): Promise<{ items: Table[] }>;
  ownerCreateTables(venueId: string, body: { codes: string[] }): Promise<{ items: Table[] }>;
  ownerUpdateTable(venueId: string, tableId: string, body: TablePatch): Promise<Table>;
  /** A new key for the table: its old QR code and the visits started with it stop working. */
  ownerRotateTableKey(venueId: string, tableId: string): Promise<Table>;
  /** One venue day ("2026-12-09"). Search runs in the app, so a phone never goes in a URL. */
  ownerListReservations(venueId: string, date: string): Promise<{ items: Reservation[] }>;
  ownerCreateReservation(
    venueId: string,
    body: ReservationInput,
    call?: Call,
  ): Promise<Reservation>;
  ownerUpdateReservation(venueId: string, id: string, body: ReservationPatch): Promise<Reservation>;
  ownerCancelReservation(venueId: string, id: string): Promise<Reservation>;
  ownerMarkNoShow(venueId: string, id: string): Promise<Reservation>;
  ownerSeatReservation(venueId: string, id: string, tableId?: string): Promise<Reservation>;
  ownerRecordDeposit(
    venueId: string,
    id: string,
    body: { method: ManualPaymentMethod },
    call?: Call,
  ): Promise<Reservation>;
  ownerRefundDeposit(venueId: string, id: string): Promise<Reservation>;
  ownerGetTableQr(
    venueId: string,
    tableId: string,
    format?: 'svg' | 'png' | 'pdf',
  ): Promise<string>;
  /**
   * `since` (inclusive) and `until` (exclusive) are ISO times; leave both out for the newest orders.
   * `updatedSince` asks only for orders changed since then. `live` keeps the ones still in the kitchen.
   * `status` keeps only those statuses. A full page has `nextCursor`; pass it back as `cursor`
   * for the orders before it.
   */
  ownerListOrders(
    venueId: string,
    filter?: {
      since?: string;
      until?: string;
      updatedSince?: string;
      live?: boolean;
      status?: Order['status'][];
      cursor?: string;
    },
  ): Promise<{ items: Order[]; nextCursor?: string | null }>;
  /** One order. Use this for the order page, including orders older than the newest 300. */
  ownerGetOrder(orderId: string): Promise<Order>;
  ownerCreateOrder(venueId: string, body: OwnerCreateOrderRequest, call: Call): Promise<Order>;
  ownerSetOrderStatus(
    orderId: string,
    body: { status: Order['status']; cancelReason?: string },
  ): Promise<Order>;
  /** Open calls by default (snoozed ones hidden). open false with since gives the day's history. */
  ownerListWaiterCalls(
    venueId: string,
    query?: { open?: boolean; since?: string },
  ): Promise<{ items: WaiterCall[] }>;
  ownerUpdateWaiterCall(id: string, body: WaiterCallUpdate): Promise<WaiterCall>;
  ownerGetLoyalty(venueId: string): Promise<LoyaltyProgram>;
  ownerSetLoyalty(venueId: string, body: LoyaltyProgram): Promise<LoyaltyProgram>;
  ownerListLoyaltyMembers(
    venueId: string,
  ): Promise<{ items: LoyaltyCard[]; nextCursor?: string | null }>;
  ownerConfirmRedemption(
    venueId: string,
    body: { code: string },
    call?: Call,
  ): Promise<LoyaltyCard>;
  ownerGetLoyaltyAnalytics(
    venueId: string,
    range?: '7d' | '30d' | '90d',
  ): Promise<LoyaltyAnalyticsReport>;
  ownerListLoyaltyCustomers(
    venueId: string,
    query?: { search?: string; wantsOffers?: boolean; tag?: CustomerTag },
  ): Promise<{
    items: LoyaltyCustomerSummary[];
    totalCount: number;
    countsByTag?: Record<string, number>;
  }>;
  ownerGetLoyaltyCustomer(venueId: string, customerId: string): Promise<LoyaltyCustomerDetail>;
  /** Act 843 erasure: their card, stamps and consent go; paid orders stay without name or phone. */
  ownerRemoveLoyaltyCustomer(venueId: string, customerId: string): Promise<void>;
  ownerStampLoyaltyCustomer(
    venueId: string,
    customerId: string,
    call?: Call,
  ): Promise<LoyaltyScanResult>;
  ownerListLoyaltyScans(venueId: string, since?: string): Promise<{ items: LoyaltyScanLogEntry[] }>;
  ownerScanLoyaltyCard(
    venueId: string,
    body: { qrPayload: string; action: 'stamp' | 'redeem' },
  ): Promise<LoyaltyScanResult>;
  ownerGetLoyaltyAutomations(venueId: string): Promise<LoyaltyAutomationsView>;
  ownerUpdateLoyaltyAutomations(
    venueId: string,
    body: LoyaltyAutomationsPatch,
  ): Promise<LoyaltyAutomationsView>;
  ownerScanLoyaltyAutomations(venueId: string): Promise<LoyaltyAutomationScanResult>;
  ownerDecideLoyaltyAction(
    venueId: string,
    actionId: string,
    body: LoyaltyActionDecisionInput,
  ): Promise<LoyaltyAutomationAction>;
  ownerGetDashboard(venueId: string): Promise<OwnerDashboard>;
  ownerGetFloor(venueId: string): Promise<{ items: FloorTable[] }>;
  ownerListTransactions(venueId: string): Promise<{ items: VenueTransaction[] }>;
  ownerRefundTransaction(transactionId: string, call?: Call): Promise<VenueTransaction>;
  ownerListWrittenReviews(venueId: string): Promise<{ items: WrittenReview[] }>;
  ownerReplyToReview(reviewId: string, body: { text: string }, call?: Call): Promise<WrittenReview>;
  /** With range custom, pass the window too. */
  ownerGetInsights(
    venueId: string,
    range?: InsightsReport['range'],
    window?: { since: string; until: string },
  ): Promise<InsightsReport>;
  ownerRecordManualPayment(
    orderId: string,
    body: { method: ManualPaymentMethod },
    call?: Call,
  ): Promise<Order>;
  /** Sends a Paystack Mobile Money approval prompt to a customer at the counter. */
  ownerStartCounterMomo(
    orderId: string,
    body: { phone: string; provider: 'mtn' | 'vod' | 'atl' },
    call: Call,
  ): Promise<Payment>;
  /** Polls live Paystack status of a counter payment for this venue. */
  ownerGetPayment(reference: string): Promise<Payment>;
  /** Owner only. The Paystack secret key is never returned, only `secretKeyHint`. */
  ownerGetPaymentSettings(venueId: string): Promise<PaymentSettings>;
  ownerSetManualPayments(venueId: string, body: ManualPayments): Promise<PaymentSettings>;
  /** Owner only. How much of Paystack's fee guests pay on in-app payments. */
  ownerSetFeePassing(venueId: string, body: FeePassing): Promise<PaymentSettings>;
  ownerConnectPaystack(venueId: string, body: PaystackKeysInput): Promise<PaymentSettings>;
  ownerDisconnectPaystack(venueId: string): Promise<PaymentSettings>;
  ownerTestPaystack(venueId: string): Promise<{ ok: boolean; checkedAt: string; message?: string }>;
  /** Table, online and Chowdeck, always in that order (docs/connectors-plan.md). */
  ownerListChannels(venueId: string): Promise<{ channels: Channel[] }>;
  ownerUpdateChannel(venueId: string, channel: ChannelKind, body: ChannelPatch): Promise<Channel>;
  /** Queues the menu for an outside channel; the answer's sync state is `pending`. */
  ownerPublishChannel(venueId: string, channel: ChannelKind): Promise<Channel>;
  /** Owner only. The keys are never returned, only `secretKeyHint`. */
  ownerConnectChowdeck(venueId: string, body: ChowdeckKeysInput): Promise<Channel>;
  ownerDisconnectChowdeck(venueId: string): Promise<Channel>;
  /** Real order figures; `since` (inclusive) and `until` (exclusive) are ISO times. */
  ownerGetSales(venueId: string, filter?: { since?: string; until?: string }): Promise<SalesReport>;
  /** End-of-shift cash drawer & payment reconciliation (Z-report). */
  ownerGetShiftReport(
    venueId: string,
    filter?: { since?: string; until?: string },
  ): Promise<ShiftReport>;
  ownerListFeedback(
    venueId: string,
    query?: { state?: 'all' | 'new' | 'archived'; search?: string },
  ): Promise<{ items: FeedbackItem[] }>;
  ownerArchiveFeedback(
    venueId: string,
    feedbackId: string,
    body: { archived: boolean },
  ): Promise<FeedbackItem>;
  ownerAskFeedbackAi(
    venueId: string,
    body: { question: string },
  ): Promise<{ reply: string; suggestions?: string[] }>;
  ownerListCustomLinks(venueId: string): Promise<{ items: CustomLink[] }>;
  ownerCreateCustomLink(venueId: string, body: CustomLinkInput): Promise<CustomLink>;
  ownerUpdateCustomLink(
    venueId: string,
    linkId: string,
    body: CustomLinkInput,
  ): Promise<CustomLink>;
  ownerDeleteCustomLink(venueId: string, linkId: string): Promise<void>;
  ownerGetBusiness(): Promise<{ business: Business; locations: Location[] }>;
  ownerUpdateBusiness(body: BusinessPatch): Promise<Business>;
  ownerCreateLocation(body: LocationInput): Promise<Location>;
  ownerUpdateLocation(locationId: string, body: LocationPatchInput): Promise<Location>;
  ownerListScannerDevices(venueId: string): Promise<{ items: ScannerDevice[] }>;
  ownerPairScannerDevice(
    venueId: string,
    body: { name: string; code?: string },
  ): Promise<ScannerDevice>;
  ownerRevokeScannerDevice(venueId: string, deviceId: string): Promise<void>;
  deleteAccount(body: { confirmText: string }): Promise<void>;
  ownerListPromos(venueId: string): Promise<{ items: Promo[] }>;
  ownerCreatePromo(venueId: string, body: PromoInput): Promise<Promo>;
  ownerUpdatePromo(venueId: string, promoId: string, body: PromoPatch): Promise<Promo>;
  ownerDeletePromo(venueId: string, promoId: string): Promise<void>;
  ownerListNotifications(
    venueId: string,
    query?: { kind?: OwnerNotificationKind; unread?: boolean },
  ): Promise<NotificationPage>;
  /** Leave ids out to mark everything read. */
  ownerMarkNotificationsRead(venueId: string, ids?: string[]): Promise<{ unreadCount: number }>;
  updateMyProfile(body: StaffProfilePatch): Promise<StaffUser>;
  /**
   * Opens the venue's live stream and keeps it open, reconnecting after 1, 2, 4 … 30 s when it
   * drops. Returns a function that closes it for good. Not a promise: it runs until closed.
   */
  ownerWatchVenue(venueId: string, handlers: LiveHandlers): () => void;
};

export type { Currency };
