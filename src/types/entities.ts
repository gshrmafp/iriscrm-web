// Hand-written response/domain types.
//
// The backend's OpenAPI spec (see `npm run gen:api-types` -> api.generated.ts)
// documents request bodies but not response schemas, so these types are
// derived from the Sales Module Requirements doc (Section 6, Core Data Model)
// and the shape of each endpoint's description. Adjust as the real API
// responses are observed.

export type Role =
  | "SUPER_ADMIN"
  | "REGIONAL_ADMIN"
  | "SALES_MANAGER"
  | "SALES_EXECUTIVE"
  | "AUDITOR"
  | "HR_ADMIN";

export interface Region {
  id: string;
  code: string;
  name: string;
  active: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  regionId: string;
  reportingToId?: string | null;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type PermissionEffect = "GRANT" | "DENY";

export interface PermissionOverride {
  id: string;
  userId: string;
  permissionKey: string;
  effect: PermissionEffect;
  grantedById?: string;
  reason?: string;
  expiresAt?: string | null;
  createdAt?: string;
}

export interface EffectivePermissions {
  role: Role;
  roleDefaults: string[];
  effectivePermissions: string[];
  overrides: PermissionOverride[];
}

/** GET /permissions/matrix (Super Admin): every key and the roles holding it by default. */
export interface PermissionMatrix {
  roles: Role[];
  keys: { key: string; roles: Role[] }[];
}

// Lead Source is now an admin-managed picklist rather than a fixed enum —
// any non-empty string matching an active PicklistOption(LEAD_SOURCE) code.
export type LeadSource = string;

export type PicklistType = "LEAD_SOURCE" | "PRODUCT_INTEREST";

export interface PicklistOption {
  id: string;
  listType: PicklistType;
  code: string;
  label: string;
  active: boolean;
  sortOrder: number;
}

export type LeadStatus = "NEW" | "QUALIFIED" | "LOST";

// Composite "Lead Journey" stage filter — folds Lead.status/currentStep and
// Opportunity.stage into the same 7 stages shown on a lead's own journey
// timeline (see leads/[id]/page.tsx's Lead Journey accordion).
export type LeadStageFilter =
  | "NEW_LEAD"
  | "CONTACTED"
  | "QUALIFIED"
  | "QUOTATION"
  | "MEETING"
  | "PURCHASE_ORDER"
  | "LOST";

// Snapshot of which of the 7 named lifecycle stages was active at the exact
// moment a follow-up/meeting was logged. Set automatically by the backend
// on every POST /leads/:id/follow-ups and POST /leads/:id/meetings call —
// never sent by the client, only read back.
export type LoggedAtStage =
  | "NEW_LEAD"
  | "CONTACTED"
  | "QUOTATION"
  | "FOLLOWUP"
  | "MEETING"
  | "PURCHASE_ORDER"
  | "LOST";

export interface FollowUp {
  id: string;
  leadId: string;
  note: string;
  channel: string;
  nextActionAt?: string | null;
  createdBy: string;
  createdAt: string;
  loggedAtStage?: LoggedAtStage | null;
}

export interface LeadMeeting {
  id: string;
  leadId: string;
  note: string;
  gpsLatitude?: number | string | null;
  gpsLongitude?: number | string | null;
  visitLocation?: string | null;
  createdBy: string;
  createdAt: string;
  loggedAtStage?: LoggedAtStage | null;
}

export interface Lead {
  id: string;
  refNo: string;
  contactName?: string | null;
  companyName?: string;
  contactPhone?: string;
  contactEmail?: string;
  gpsLatitude?: number | string | null;
  gpsLongitude?: number | string | null;
  visitLocation?: string | null;
  status: LeadStatus;
  lostReason?: string | null;
  currentStep?: number;
  step1CompletedAt?: string | null;
  step2CompletedAt?: string | null;
  step3CompletedAt?: string | null;
  remarks?: string | null;
  discussionNote?: string | null;
  qualificationPath?: string | null;
  regionId: string;
  ownerId: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  followUps?: FollowUp[];
  meetings?: LeadMeeting[];
  opportunity?: Opportunity | null;
}

export type DealType = "INSTALLATION" | "AMC" | "PRODUCT" | "MAINTENANCE";

export type OpportunityStage =
  | "QUOTATION"
  | "FOLLOWUP"
  | "MEETING"
  | "PURCHASE_ORDER"
  | "LOST";

export interface StageHistoryEntry {
  id: string;
  fromStage: OpportunityStage | null;
  toStage: OpportunityStage;
  remark?: string;
  actorId: string;
  createdAt: string;
}

export interface Opportunity {
  id: string;
  leadId: string;
  dealType: DealType;
  /** Serialized as a decimal string by the API. */
  value: string;
  stage: OpportunityStage;
  probability?: number;
  expectedClose: string | null;
  wonAt?: string | null;
  ownerId: string;
  regionId: string;
  lostReason?: string | null;
  createdAt: string;
  updatedAt: string;
  initialQuotationRef?: string | null;
  initialQuotationDate?: string | null;
  initialQuotationAmount?: string | null;
  poNumber?: string | null;
  poDate?: string | null;
  poRemarks?: string | null;
  poGpsLatitude?: number | string | null;
  poGpsLongitude?: number | string | null;
  poLocation?: string | null;
  poAmount?: string | null;
  stageHistory?: StageHistoryEntry[];
  quotations?: Quotation[];
  /** Included by the list endpoint (GET /opportunities). */
  lead?: Pick<Lead, "id" | "refNo" | "contactName" | "companyName"> | null;
}

export type QuotationStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "SENT"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED";

// Numeric fields below are serialized as decimal strings by the API
// (Postgres Decimal -> JSON). Parse with Number(...) before doing arithmetic
// or calling toLocaleString.
export interface QuotationLine {
  id: string;
  catalogItemId?: string;
  description: string;
  qty: string;
  unitPrice: string;
  discount?: string;
  /** Absolute tax amount for this line (not a percentage). */
  tax?: string;
  lineTotal?: string;
}

export interface Quotation {
  id: string;
  opportunityId: string;
  version: number;
  status: QuotationStatus;
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  grandTotal: string;
  validTill?: string | null;
  approvedById?: string | null;
  approvedAt?: string | null;
  lines: QuotationLine[];
  createdAt: string;
  updatedAt: string;
}

export interface CatalogItem {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  basePrice: string;
  taxClass: string;
  active: boolean;
}

export type PriceRuleType =
  | "REGION_OVERRIDE"
  | "VOLUME_SLAB"
  | "CUSTOMER_TIER"
  | "PROMOTIONAL";

export interface PriceRule {
  id: string;
  catalogItemId: string;
  regionId?: string;
  ruleType: PriceRuleType;
  value: number;
  effectiveFrom: string;
  effectiveTo?: string;
}

export interface ResolvedPrice {
  catalogItem: CatalogItem;
  price: number;
}

export type AmcType = "COMPREHENSIVE" | "NON_COMPREHENSIVE";
export type AmcFrequency = "MONTHLY" | "QUARTERLY" | "ANNUAL";

export interface AmcContract {
  id: string;
  customerId: string;
  opportunityId: string;
  type: AmcType;
  frequency: AmcFrequency;
  start: string;
  end: string;
  value: number;
  status: string;
}

export interface Project {
  id: string;
  opportunityId: string;
  customerId: string;
  site: string;
  timeline?: string;
  status: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  regionId: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface DecodedAccessToken {
  sub?: string;
  role?: Role;
  regionId?: string;
  exp?: number;
  iat?: number;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: {
    formErrors?: string[];
    fieldErrors?: Record<string, string[]>;
  };
}

// --- Sales Query Management (Jira-style CRM communication, Phase 1) --------

export type DepartmentMemberRole = "MANAGER" | "EMPLOYEE";

export interface Department {
  id: string;
  code: string;
  name: string;
  regionId: string | null;
  active: boolean;
}

export interface DepartmentMemberEntry {
  id: string;
  departmentId: string;
  userId: string;
  roleInDept: DepartmentMemberRole;
  user?: { id: string; name: string; email: string };
}

export interface DepartmentMembership {
  departmentId: string;
  roleInDept: DepartmentMemberRole;
}

export type MeetingType = "WALK_IN" | "SCHEDULED" | "REFERRAL";
export type QueryPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type SalesQueryStatus =
  | "NEW"
  | "ASSIGNED"
  | "UNDER_REVIEW"
  | "WAITING_FOR_CUSTOMER"
  | "WAITING_FOR_INTERNAL_TEAM"
  | "QUOTATION_PREPARATION"
  | "QUOTATION_PREPARED"
  | "QUOTATION_SENT"
  | "NEGOTIATION"
  | "WON"
  | "LOST"
  | "CANCELLED"
  | "CLOSED";

export interface QueryAttachment {
  id: string;
  queryId: string;
  commentId?: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
}

export type CommentEntityType = "LEAD" | "OPPORTUNITY";

// Non-threaded comment shared by Leads and Opportunities — same conventions
// as QueryComment, minus the pinning/reactions/threading/attachments that
// only Sales Queries need.
export interface EntityComment {
  id: string;
  entityType: CommentEntityType;
  entityId: string;
  body: string;
  isInternalNote: boolean;
  mentionedUserIds: string[];
  authorId: string;
  author?: { id: string; name: string; email: string; role: Role };
  edited: boolean;
  editedAt?: string | null;
  deleted: boolean;
  deletedAt?: string | null;
  createdAt: string;
}

export interface QueryComment {
  id: string;
  queryId: string;
  parentId?: string | null;
  body: string;
  isInternalNote: boolean;
  mentionedUserIds: string[];
  authorId: string;
  edited: boolean;
  editedAt?: string | null;
  deleted: boolean;
  deletedAt?: string | null;
  isPinned: boolean;
  pinnedAt?: string | null;
  pinnedBy?: string | null;
  createdAt: string;
  replies?: QueryComment[];
  attachments?: QueryAttachment[];
}

export interface QueryActivityEntry {
  id: string;
  queryId: string;
  actorId: string;
  action:
    | "CREATED"
    | "ASSIGNED"
    | "OWNER_CHANGED"
    | "STATUS_CHANGED"
    | "PRIORITY_CHANGED"
    | "DUE_DATE_UPDATED"
    | "COMMENT_ADDED"
    | "ATTACHMENT_ADDED"
    | "FOLLOW_UP_ADDED"
    | "REASSIGNED";
  fromStatus?: SalesQueryStatus | null;
  toStatus?: SalesQueryStatus | null;
  remark?: string | null;
  createdAt: string;
}

export interface SalesQuery {
  id: string;
  refNo: string;
  customerId?: string | null;
  customerName: string;
  companyName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  address?: string | null;
  gstNumber?: string | null;
  city?: string | null;
  meetingType: MeetingType;
  visitDate?: string | null;
  visitLocation?: string | null;
  gpsLatitude?: number | null;
  gpsLongitude?: number | null;
  subject?: string | null;
  requirement: string;
  priority: QueryPriority;
  productInterest?: string | null;
  quantity?: number | null;
  budget?: string | null;
  estimatedValue?: string | null;
  expectedDeliveryDate?: string | null;
  dueDate?: string | null;
  slaDeadline?: string | null;
  tags?: string[] | null;
  labels?: string[] | null;
  status: SalesQueryStatus;
  closeReason?: string | null;
  departmentId?: string | null;
  department?: Department | null;
  regionId: string;
  ownerId: string;
  assignedToId?: string | null;
  assignedTo?: User | null;
  owner?: User | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  comments?: QueryComment[];
  attachments?: QueryAttachment[];
  activities?: QueryActivityEntry[];
  followUps?: QueryFollowUp[];
}

export type FollowUpStatus =
  | "PENDING"
  | "COMPLETED"
  | "RESCHEDULED"
  | "OVERDUE"
  | "CANCELLED";
// `channel` is a free-text column on the backend (String, not an enum) —
// these are just the values the create/update DTOs' zod schema accepts.
export type FollowUpChannel =
  | "call"
  | "meeting"
  | "email"
  | "whatsapp"
  | "on_site"
  | "other";

export interface QueryFollowUp {
  id: string;
  queryId: string;
  title: string;
  note?: string | null;
  scheduledAt: string;
  reminderMinutes?: number | null;
  channel?: FollowUpChannel | string | null;
  assignedToId?: string | null;
  assignedTo?: { id: string; name: string; email: string } | null;
  status: FollowUpStatus;
  customerResponse?: string | null;
  outcome?: string | null;
  completedAt?: string | null;
  rescheduledCount?: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | "QUERY_CREATED"
  | "QUERY_ASSIGNED"
  | "QUERY_STATUS_CHANGED"
  | "QUERY_COMMENT_ADDED"
  | "QUERY_MENTIONED"
  | "QUERY_CLOSED"
  | "QUERY_PRIORITY_CHANGED"
  | "QUERY_ATTACHMENT_UPLOADED"
  | "QUERY_DUE_DATE_UPDATED"
  | "FOLLOW_UP_DUE"
  | "FOLLOW_UP_OVERDUE"
  // Shared by Lead and Opportunity @mentions (EntityComment).
  | "ENTITY_MENTIONED"
  // HRMS attendance
  | "ATTENDANCE_PUNCH_OUT_REMINDER"
  | "ATTENDANCE_MISSED_PUNCH"
  | "REGULARIZATION_REQUESTED"
  | "REGULARIZATION_DECIDED"
  // HRMS leave
  | "LEAVE_REQUESTED"
  | "LEAVE_DECIDED"
  | "LEAVE_CANCELLED"
  | "COMP_OFF_REQUESTED"
  | "COMP_OFF_DECIDED"
  | "LEAVE_APPROVAL_REMINDER";

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  entityType: string;
  entityId: string;
  title: string;
  body?: string | null;
  readAt?: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// HRMS
// ---------------------------------------------------------------------------

export type EmploymentType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERN" | "CONSULTANT";
export type EmployeeLifecycleStatus = "ONBOARDING" | "PROBATION" | "CONFIRMED" | "NOTICE" | "EXITED";
export type Gender = "MALE" | "FEMALE" | "OTHER" | "UNDISCLOSED";
export type HrDocumentCategory =
  | "RESUME"
  | "OFFER_LETTER"
  | "APPOINTMENT_LETTER"
  | "ID_PROOF"
  | "ADDRESS_PROOF"
  | "EDUCATION"
  | "EXPERIENCE"
  | "POLICY"
  | "OTHER";

export interface Designation {
  id: string;
  code: string;
  name: string;
  level?: number | null;
  active: boolean;
}

// Employee code = user.id (e.g. EMP042).
export interface Employee {
  id: string;
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    status: "ACTIVE" | "INACTIVE";
    regionId: string;
    region: { id: string; code: string; name: string };
    reportingTo: { id: string; name: string } | null;
  };
  phone?: string | null;
  personalEmail?: string | null;
  dateOfBirth?: string | null;
  gender?: Gender | null;
  currentAddress?: string | null;
  permanentAddress?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRel?: string | null;
  designationId?: string | null;
  designation?: { id: string; code: string; name: string } | null;
  departmentId?: string | null;
  department?: { id: string; code: string; name: string } | null;
  employmentType: EmploymentType;
  lifecycleStatus: EmployeeLifecycleStatus;
  joiningDate?: string | null;
  probationStartsOn?: string | null;
  probationEndsOn?: string | null;
  confirmedOn?: string | null;
  noticePeriodDays?: number | null;
  exitDate?: string | null;
  workLocation?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeStatutory {
  employeeId: string;
  masked: boolean;
  bankName: string | null;
  ifsc: string | null;
  bankAccount: string | null;
  pan: string | null;
  aadhaar: string | null;
  uan: string | null;
  pfNumber: string | null;
  esiNumber: string | null;
  updatedAt: string | null;
}

export interface EmployeeLifecycleEvent {
  id: string;
  eventType: string;
  fromValue: string | null;
  toValue: string | null;
  // Display names resolved by the API (department, designation, branch, manager).
  fromLabel: string | null;
  toLabel: string | null;
  actorName: string | null;
  effectiveDate: string;
  note: string | null;
  actorId: string;
  createdAt: string;
}

export interface HrDocument {
  id: string;
  category: HrDocumentCategory;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: string;
  verifiedById: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export type OnboardingTaskOwner = "HR" | "MANAGER" | "EMPLOYEE";

export interface OnboardingTask {
  id: string;
  employeeId: string;
  title: string;
  description?: string | null;
  owner: OnboardingTaskOwner;
  dueDate?: string | null;
  sortOrder: number;
  doneAt?: string | null;
  doneById?: string | null;
  createdAt: string;
}

export interface OnboardingChecklist {
  tasks: OnboardingTask[];
  total: number;
  done: number;
}

export interface OnboardingTemplateTask {
  id: string;
  templateId: string;
  title: string;
  description?: string | null;
  owner: OnboardingTaskOwner;
  dueOffsetDays: number;
  sortOrder: number;
}

export interface OnboardingTemplate {
  id: string;
  name: string;
  active: boolean;
  tasks: OnboardingTemplateTask[];
  createdAt: string;
  updatedAt: string;
}

export interface OrgChartNode {
  employeeId: string | null;
  userId: string;
  name: string;
  role: Role;
  reportingToId: string | null;
  lifecycleStatus: EmployeeLifecycleStatus;
  designation: { id: string; name: string } | null;
  department: { id: string; name: string } | null;
  region: { id: string; name: string } | null;
  /** The signed-in user's own card. */
  isSelf?: boolean;
  /** A manager above you shown for context only (outside your directory view, no profile link). */
  context?: boolean;
}

// ── HRMS attendance ─────────────────────────────────────────────────────────

export type PunchType = "IN" | "OUT";
export type PunchSource = "MOBILE" | "WEB" | "SYSTEM";
export type AttendanceStatus =
  | "PRESENT"
  | "LATE"
  | "HALF_DAY"
  | "ABSENT"
  | "WEEKLY_OFF"
  | "MISSED_PUNCH"
  | "REGULARIZED"
  | "ON_LEAVE"
  | "HOLIDAY"
  | "WFH"
  | "ON_DUTY";
export type RegularizationStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface Geofence {
  id: string;
  regionId: string;
  region: { id: string; code: string; name: string };
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  radiusM: number;
  active: boolean;
  assignedEmployees: number;
  createdAt: string;
  updatedAt: string;
}

export interface AllowedFence {
  id: string;
  name: string;
  address: string | null;
  regionId: string;
  latitude: number;
  longitude: number;
  radiusM: number;
}

export interface Shift {
  id: string;
  name: string;
  startMinute: number;
  endMinute: number;
  graceMinutes: number;
  halfDayMinutes: number;
  fullDayMinutes: number;
  weeklyOffs: number[];
  autoCheckoutAfterMinutes: number;
  reminderBeforeEndMinutes: number;
  isOrgDefault: boolean;
  active: boolean;
  assignmentCount?: number;
  branchDefaultCount?: number;
}

export interface ShiftSummary {
  id: string;
  name: string;
  startMinute: number;
  endMinute: number;
  graceMinutes: number;
  halfDayMinutes: number;
  fullDayMinutes: number;
  weeklyOffs: number[];
  startAt: string;
  endAt: string;
  isWeeklyOff: boolean;
}

export interface AttendancePunch {
  id: string;
  employeeId: string;
  type: PunchType;
  source: PunchSource;
  punchedAt: string;
  clientTime: string | null;
  workDate: string;
  latitude: number | null;
  longitude: number | null;
  accuracyM: number | null;
  nearestGeofenceId: string | null;
  nearestGeofence?: { id?: string; name: string; radiusM?: number } | null;
  distanceM: number | null;
  withinGeofence: boolean;
  bypassAnywhere: boolean;
  address?: string | null;
  hasSelfie: boolean;
  selfiePurgedAt: string | null;
  deviceModel: string | null;
  platform: string | null;
  employee?: AttendanceEmployee;
}

export interface AttendanceEmployee {
  id: string;
  userId: string;
  user: { name: string; regionId: string; region: { id: string; name: string } | null };
  designation: { id: string; name: string } | null;
  department: { id: string; name: string } | null;
}

export interface AttendanceDay {
  id: string;
  employeeId: string;
  workDate: string;
  shiftId: string | null;
  shift?: { id: string; name: string } | null;
  shiftStartAt: string | null;
  shiftEndAt: string | null;
  firstInAt: string | null;
  lastOutAt: string | null;
  workedMinutes: number;
  lateMinutes: number;
  status: AttendanceStatus;
  hasOpenPunch: boolean;
  autoClosed: boolean;
  regularizationId: string | null;
  employee?: AttendanceEmployee;
}

export interface MyAttendanceToday {
  employee: { id: string; userId: string; name: string; punchAnywhere: boolean };
  serverTime: string;
  workDate: string;
  shift: ShiftSummary | null;
  day: AttendanceDay | null;
  punches: AttendancePunch[];
  nextAction: PunchType;
  openSince: string | null;
  fences: AllowedFence[];
  maxAccuracyM: number;
  leaveToday?: { requestId: string; code: string; name: string; color: string; weight: number; kind: "LEAVE" | "WFH" | "ON_DUTY" } | null;
  holidayToday?: { id: string; name: string } | null;
}

export interface AttendanceMonth {
  month: string;
  days: AttendanceDay[];
  summary: Partial<Record<AttendanceStatus, number>>;
  workedMinutes: number;
  employee?: AttendanceEmployee;
}

export type BoardState = "IN" | "OUT" | "NOT_IN" | "ABSENT" | "WEEKLY_OFF" | "MISSED_PUNCH";

export interface AttendanceBoard {
  workDate: string;
  counts: Record<BoardState | "LATE" | "TOTAL", number>;
  rows: { employee: AttendanceEmployee; day: AttendanceDay | null; state: BoardState }[];
}

export interface RegularizationRequest {
  id: string;
  employeeId: string;
  workDate: string;
  requestedInAt: string;
  requestedOutAt: string;
  reason: string;
  status: RegularizationStatus;
  approverUserId: string | null;
  approverName: string | null;
  decidedById: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionRemark: string | null;
  createdAt: string;
  employee?: { id: string; userId: string; user: { name: string; regionId: string } };
}

// ── HRMS leave ──────────────────────────────────────────────────────────────

export type LeaveKind = "PAID" | "UNPAID" | "COMP_OFF" | "PER_EVENT" | "ATTENDANCE";
export type LeaveSession = "FULL" | "FIRST_HALF" | "SECOND_HALF";
export type LeaveRequestStatus = "PENDING_MANAGER" | "PENDING_HR" | "APPROVED" | "REJECTED" | "CANCELLED";
export type LeaveLedgerKind =
  | "ACCRUAL"
  | "CARRY_FORWARD"
  | "LAPSE"
  | "LEAVE_DEBIT"
  | "LEAVE_REVERSAL"
  | "ADJUSTMENT"
  | "COMP_OFF_CREDIT"
  | "COMP_OFF_EXPIRY";

export interface LeaveType {
  id: string;
  code: string;
  name: string;
  description: string | null;
  color: string;
  kind: LeaveKind;
  accrualPerMonth: number | null;
  perRequestDays: number | null;
  maxCarryForward: number | null;
  maxBalance: number | null;
  monthlyCap: number | null;
  allowHalfDay: boolean;
  allowNegative: boolean;
  noticeDays: number;
  maxBackdatedDays: number;
  maxConsecutiveDays: number | null;
  attachmentAfterDays: number | null;
  gender: Gender | null;
  minServiceDays: number | null;
  allowedInProbation: boolean;
  countNonWorkingDays: boolean;
  requiresHrApproval: boolean;
  compOffExpiryDays: number | null;
  active: boolean;
  sortOrder: number;
  tracksBalance: boolean;
  /** Only on the admin list (includeInactive): how much history the type has. */
  usage?: { requests: number; ledgerEntries: number };
}

export interface LeaveBalance {
  leaveType: LeaveType;
  tracksBalance: boolean;
  opening: number;
  accrued: number;
  adjusted: number;
  used: number;
  lapsed: number;
  pending: number;
  balance: number;
  available: number;
}

export interface LeaveBreakdownDay {
  date: string;
  weight: number;
  session: LeaveSession;
  nonWorking?: "WEEKLY_OFF" | "HOLIDAY";
  holidayName?: string;
}

export interface LeavePreview {
  days: number;
  breakdown: LeaveBreakdownDay[];
  available: number | null;
  balanceAfter: number | null;
  issue: { code: string; message: string; details: Record<string, unknown> | null } | null;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  leaveType: LeaveType;
  fromDate: string;
  toDate: string;
  fromSession: LeaveSession;
  toSession: LeaveSession;
  days: number;
  dayBreakdown: LeaveBreakdownDay[];
  dateLabel: string;
  reason: string;
  hasAttachment: boolean;
  attachmentName: string | null;
  status: LeaveRequestStatus;
  managerApproverId: string | null;
  managerApproverName: string | null;
  managerDecidedAt: string | null;
  managerDecidedByName: string | null;
  managerRemark: string | null;
  hrDecidedAt: string | null;
  hrDecidedByName: string | null;
  hrRemark: string | null;
  cancelledAt: string | null;
  cancelledByName: string | null;
  cancelReason: string | null;
  /** Branch HR admins who give the final approval (the HR step). */
  hrApprovers?: { id: string; name: string }[];
  createdAt: string;
  employee: {
    employeeId: string;
    userId: string;
    name: string;
    department: { id: string; name: string } | null;
    designation: { id: string; name: string } | null;
    region: { id: string; name: string };
  };
}

export interface LeaveInboxItem extends LeaveRequest {
  canAct: boolean;
  balance: { available: number; balance: number } | null;
  teamOverlap: { name: string; leaveType: string; dateLabel: string }[];
}

export interface CompOffClaim {
  id: string;
  workDate: string;
  days: number;
  reason: string;
  status: LeaveRequestStatus;
  managerApproverId: string | null;
  managerDecidedAt: string | null;
  managerRemark: string | null;
  hrDecidedAt: string | null;
  hrRemark: string | null;
  createdAt: string;
  employee: { employeeId: string; userId: string; name: string; department: string | null };
  canAct?: boolean;
}

export interface CompOffEligibleDay {
  date: string;
  workedMinutes: number;
  days: number;
  reason: "WEEKLY_OFF" | "HOLIDAY";
  holidayName: string | null;
}

export interface PageInfo {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface LeaveInbox {
  leaves: LeaveInboxItem[];
  compOffs: CompOffClaim[];
  counts: { leaves: number; compOffs: number };
  pagination: { leaves: PageInfo; compOffs: PageInfo };
}

export interface Holiday {
  id: string;
  name: string;
  date: string;
  year: number;
  regionId: string | null;
  region?: { id: string; name: string } | null;
}

export interface LeaveLedgerEntry {
  id: string;
  leaveTypeId: string;
  leaveType: { id: string; code: string; name: string; color: string };
  year: number;
  kind: LeaveLedgerKind;
  days: number;
  note: string | null;
  expiresOn: string | null;
  createdAt: string;
  createdByName: string | null;
}

export interface TeamCalendar extends PageInfo {
  month: string;
  /** Totals for the whole list (not just this page). */
  stats: { people: number; onLeave: number; approvedDays: number; holidays: number };
  people: {
    employeeId: string;
    userId: string;
    name: string;
    designation: string | null;
    department: { id: string; name: string } | null;
    regionId: string;
    weeklyOffs: number[];
    isSelf: boolean;
    limited: boolean;
  }[];
  requests: {
    id: string;
    employeeId: string;
    fromDate: string;
    toDate: string;
    status: LeaveRequestStatus;
    days: number;
    dayBreakdown: LeaveBreakdownDay[];
    leaveType: { id: string; code: string; name: string; color: string };
  }[];
  holidays: { id: string; name: string; date: string; regionId: string | null }[];
}

export interface LeaveBalanceReport extends PageInfo {
  year: number;
  rows: {
    employeeId: string;
    userId: string;
    name: string;
    email: string;
    department: string | null;
    region: string;
    balances: (Omit<LeaveBalance, "leaveType"> & { leaveTypeId: string; code: string })[];
  }[];
}
