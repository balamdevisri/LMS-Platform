import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit as fsLimit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { API_BASE_URL, API_CONFIGURED } from '@/config/api';
import { db, firebaseApp, firebaseAuth } from '@/lib/firebase';

const EXPECTED_PROJECT_ID = 'kaizenq-9f2a1';
const ALLOWED_COUPON_FIELDS = [
  'id',
  'code',
  'description',
  'discount_type',
  'discount_value',
  'max_discount_amount',
  'min_purchase_amount',
  'applicable_courses',
  'max_uses',
  'used_count',
  'per_user_limit',
  'is_active',
  'is_archived',
  'active',
  'start_date',
  'expires_at',
  'version',
  'created_at',
  'updated_at',
  'created_by',
] as const;
const REQUIRED_COUPON_FIELDS = ['code', 'discount_type', 'discount_value'] as const;

export interface CouponItem {
  id: string;
  code: string;
  description?: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxDiscountAmount?: number | null;
  minPurchaseAmount?: number | null;
  applicableCourses?: string[] | null;
  startDate?: string | null;
  endDate?: string | null;
  totalUsageLimit?: number | null;
  perUserLimit?: number | null;
  totalUsed: number;
  isActive: boolean;
  isArchived: boolean;
  version: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CouponUsageItem {
  id: string;
  couponId: string;
  couponCode: string;
  orderId: string;
  paymentId: string;
  userId: string;
  userEmail?: string;
  courseId: string;
  courseTitle?: string;
  originalPrice: number;
  discountAmount: number;
  finalPrice: number;
  usedAt: string;
}

export interface ValidateCouponParams {
  couponCode: string;
  courseId: string;
  coursePrice?: number;
}

export interface CouponValidationResponse {
  success: boolean;
  valid: boolean;
  code?: string;
  couponId?: string;
  discountType?: 'percentage' | 'fixed';
  discountValue?: number;
  originalPrice?: number;
  discountAmount?: number;
  finalPrice?: number;
  message?: string;
  error?: string;
  data?: any;
}

export interface CreateCouponPayload {
  code: string;
  description?: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxDiscountAmount?: number | null;
  minPurchaseAmount?: number | null;
  applicableCourses?: string[] | null;
  startDate?: string | null;
  endDate?: string | null;
  totalUsageLimit?: number | null;
  perUserLimit?: number | null;
  isActive?: boolean;
}

export interface UpdateCouponPayload extends Partial<CreateCouponPayload> {
  expectedRevision?: number;
}

class CouponService {
  /**
   * Ensure Firebase Auth has finished restoring its session before running
   * protected Firestore admin operations (prevents race conditions where a
   * cached localStorage user renders the admin panel before currentUser loads).
   */
  private async ensureFirebaseAdminSession(forceRefresh = false): Promise<{
    uid: string;
    email: string | null;
    token: string | null;
  }> {
    if (!firebaseAuth) {
      throw Object.assign(
        new Error('Firebase Authentication is not configured in this environment.'),
        { code: 'auth/not-configured' }
      );
    }

    if (typeof (firebaseAuth as any).authStateReady === 'function') {
      await (firebaseAuth as any).authStateReady();
    }

    const currentUser = firebaseAuth.currentUser;
    if (!currentUser) {
      throw Object.assign(
        new Error(
          'Your Firebase admin session is not active. Please sign out and sign back in with your authorized admin account.'
        ),
        { code: 'unauthenticated' }
      );
    }

    const token = await currentUser.getIdToken(forceRefresh).catch(() => null);
    return {
      uid: currentUser.uid,
      email: currentUser.email,
      token,
    };
  }

  /**
   * Execute an admin Firestore operation, retrying once with a force-refreshed
   * ID token if Firestore rejects due to stale claims or expired token.
   */
  private async runWithAdminAuth<T>(
    operationName: string,
    fn: (session: { uid: string; email: string | null; token: string | null }) => Promise<T>
  ): Promise<T> {
    const session = await this.ensureFirebaseAdminSession(false);
    try {
      return await fn(session);
    } catch (err: any) {
      const code = String(err?.code || '').toLowerCase();
      if (code === 'permission-denied' || code === 'unauthenticated') {
        const refreshed = await this.ensureFirebaseAdminSession(true);
        try {
          return await fn(refreshed);
        } catch (retryErr: any) {
          console.error(`[CouponService] ${operationName} permission error`, {
            code: retryErr?.code,
            message: retryErr?.message,
            uid: refreshed.uid,
            email: refreshed.email,
          });
          throw retryErr;
        }
      }
      console.error(`[CouponService] ${operationName} failed`, {
        code: err?.code,
        message: err?.message,
      });
      throw err;
    }
  }

  private formatCouponError(err: any, action: string): string {
    const code = String(err?.code || '').toLowerCase();
    const rawMsg = String(err?.message || '').trim();
    if (code === 'unauthenticated' || code === 'auth/not-configured') {
      return rawMsg || `Authentication required to ${action}. Please sign in with your admin account.`;
    }
    if (code === 'permission-denied' || rawMsg.toLowerCase().includes('missing or insufficient permissions')) {
      const email = firebaseAuth?.currentUser?.email;
      const accountHint = email ? ` (${email})` : '';
      return `Missing or insufficient permissions to ${action}${accountHint}. Confirm this account has role "admin" in Firestore (profiles/{uid}), admin custom claim, or is the configured admin email, and ensure the latest firestore.rules are deployed.`;
    }
    return rawMsg || `Failed to ${action}.`;
  }

  /**
   * Public / Student: Validate a coupon code for a specific course
   */
  async validateCoupon(
    params: ValidateCouponParams,
    token?: string,
    userId?: string
  ): Promise<CouponValidationResponse> {
    try {
      if (!API_CONFIGURED) throw new Error('backend not configured');
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else if (userId) {
        headers['x-user-id'] = userId;
      }

      const res = await fetch(`${API_BASE_URL}/coupons/validate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          couponCode: params.couponCode.trim().toUpperCase(),
          courseId: params.courseId,
          coursePrice: params.coursePrice,
        }),
      });

      const data = await res.json();
      if (data?.success || data?.valid) return data;
    } catch (err: any) {
      console.warn('[CouponService] Backend validateCoupon unavailable, checking Supabase:', err?.message);
    }

    // Cloud Firestore coupons fallback validation
    try {
      if (db) {
        const code = params.couponCode.trim().toUpperCase();
        const snap = await getDocs(query(collection(db, 'coupons'), where('code', '==', code), fsLimit(1)));
        const row = snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as any);

        if (row && row.is_active !== false && row.is_archived !== true) {
          const coursePrice = Number(params.coursePrice ?? 0);
          if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
            return { success: false, valid: false, message: 'This coupon has expired' };
          }
          if (row.max_uses && (row.used_count || 0) >= row.max_uses) {
            return { success: false, valid: false, message: 'Coupon usage limit reached' };
          }
          if (row.min_purchase_amount && coursePrice < Number(row.min_purchase_amount)) {
            return { success: false, valid: false, message: `Minimum purchase of ₹${row.min_purchase_amount} required` };
          }
          const isPercent = String(row.discount_type || '').toLowerCase() === 'percentage';
          let discountAmount = isPercent
            ? Math.round((coursePrice * Number(row.discount_value || 0)) / 100)
            : Math.round(Number(row.discount_value || 0));
          if (row.max_discount_amount && discountAmount > Number(row.max_discount_amount)) {
            discountAmount = Number(row.max_discount_amount);
          }
          discountAmount = Math.min(discountAmount, coursePrice);
          const finalPrice = Math.max(0, coursePrice - discountAmount);
          return {
            success: true,
            valid: true,
            couponId: row.id,
            discountType: isPercent ? 'percentage' : 'fixed',
            discountValue: Number(row.discount_value || 0),
            discountAmount,
            originalPrice: coursePrice,
            finalPrice,
            message: 'Coupon applied!',
          };
        }
      }
    } catch (fsErr) {
      console.warn('[CouponService] Firestore validateCoupon notice:', fsErr);
    }

    return {
      success: false,
      valid: false,
      error: 'Invalid or inactive coupon code',
      message: 'Invalid or inactive coupon code',
    };
  }

  private mapDbCoupon(row: any): CouponItem {
    const rawType = String(row.discount_type || 'percentage').toLowerCase();
    return {
      id: row.id,
      code: row.code,
      description: row.description || '',
      discountType: rawType === 'percentage' ? 'percentage' : 'fixed',
      discountValue: Number(row.discount_value || 0),
      maxDiscountAmount: row.max_discount_amount != null ? Number(row.max_discount_amount) : null,
      minPurchaseAmount: row.min_purchase_amount != null ? Number(row.min_purchase_amount) : null,
      applicableCourses: Array.isArray(row.applicable_courses) ? row.applicable_courses : [],
      totalUsageLimit: row.max_uses != null ? Number(row.max_uses) : null,
      totalUsed: Number(row.used_count || 0),
      perUserLimit: row.per_user_limit != null ? Number(row.per_user_limit) : 1,
      isActive: row.is_active !== false,
      isArchived: Boolean(row.is_archived),
      startDate: row.start_date || null,
      endDate: row.expires_at || null,
      version: Number(row.version || 1),
      createdAt: row.created_at || new Date().toISOString(),
      updatedAt: row.updated_at || new Date().toISOString(),
    } as CouponItem;
  }

  /**
   * Admin: List coupons with search and active filters
   */
  async listCoupons(
    params: { search?: string; isActive?: boolean; includeArchived?: boolean } = {},
    token?: string
  ): Promise<{ success: boolean; data: CouponItem[]; count: number; error?: string }> {
    if (API_CONFIGURED) {
      try {
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const qs = new URLSearchParams();
        if (params.search) qs.append('search', params.search);
        if (params.isActive !== undefined) qs.append('isActive', String(params.isActive));
        if (params.includeArchived) qs.append('includeArchived', 'true');

        const res = await fetch(`${API_BASE_URL}/coupons?${qs.toString()}`, { headers });
        const data = await res.json();

        if (data.success && data.data) {
          return {
            success: true,
            data: data.data.coupons || [],
            count: data.data.count || 0,
          };
        }
      } catch {}
    }

    // Cloud Firestore coupons source
    try {
      if (db) {
        const snap = await this.runWithAdminAuth('listCoupons', () =>
          getDocs(collection(db!, 'coupons'))
        );
        let rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
        rows.sort((a, b) => {
          const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
          const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
          return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
        });
        if (!params.includeArchived) {
          rows = rows.filter((r) => r.is_archived !== true);
        }
        if (params.isActive !== undefined) {
          rows = rows.filter((r) => r.is_active === params.isActive);
        }
        if (params.search) {
          const s = params.search.toLowerCase();
          rows = rows.filter((r) => String(r.code || '').toLowerCase().includes(s));
        }
        const mapped = rows.map((r) => this.mapDbCoupon(r));
        return { success: true, data: mapped, count: mapped.length };
      }
    } catch (err: any) {
      const msg = this.formatCouponError(err, 'load coupons');
      return { success: false, data: [], count: 0, error: msg };
    }
    return { success: false, data: [], count: 0, error: 'Database unavailable.' };
  }

  private describeFieldType(value: unknown): string {
    if (value === null) return 'null';
    if (Array.isArray(value)) return `array(${value.length})`;
    if (typeof value === 'number' && Number.isNaN(value)) return 'NaN';
    return typeof value;
  }

  private validateCouponRowAgainstRules(row: Record<string, any>) {
    const keys = Object.keys(row);
    const allowedSet = new Set<string>(ALLOWED_COUPON_FIELDS);
    const unexpectedFields = keys.filter((k) => !allowedSet.has(k));
    const missingRequiredFields = REQUIRED_COUPON_FIELDS.filter((k) => !(k in row));
    const fieldChecks: Array<{ field: string; type: string; value: unknown; ok: boolean; reason?: string }> = [];

    const check = (field: string, ok: boolean, reason?: string) => {
      fieldChecks.push({
        field,
        type: this.describeFieldType(row[field]),
        value: row[field],
        ok,
        ...(ok ? {} : { reason }),
      });
    };

    const optNum = (field: string, minVal: number) => {
      const v = row[field];
      const ok = !(field in row) || v === null || (typeof v === 'number' && Number.isFinite(v) && v >= minVal);
      check(field, ok, ok ? undefined : `Expected null or finite number >= ${minVal}`);
    };
    const optBool = (field: string) => {
      const v = row[field];
      const ok = !(field in row) || v === null || typeof v === 'boolean';
      check(field, ok, ok ? undefined : 'Expected null or boolean');
    };
    const optDate = (field: string) => {
      const v = row[field];
      const ok = !(field in row) || v === null || (typeof v === 'string' && v.length <= 64);
      check(field, ok, ok ? undefined : 'Expected null, timestamp, or string <= 64 chars');
    };

    check('code', typeof row.code === 'string' && row.code.length >= 1 && row.code.length <= 64, 'Expected string length 1..64');
    check(
      'discount_type',
      row.discount_type === 'percentage' || row.discount_type === 'fixed',
      "Expected 'percentage' or 'fixed'"
    );
    check(
      'discount_value',
      typeof row.discount_value === 'number' &&
        Number.isFinite(row.discount_value) &&
        row.discount_value > 0 &&
        (row.discount_type !== 'percentage' || row.discount_value <= 100),
      'Expected finite number > 0 (and <= 100 for percentage)'
    );
    check(
      'description',
      !('description' in row) || row.description === null || (typeof row.description === 'string' && row.description.length <= 500),
      'Expected null or string <= 500 chars'
    );
    check(
      'id',
      !('id' in row) || (typeof row.id === 'string' && row.id.length >= 1 && row.id.length <= 128),
      'Expected string length 1..128'
    );
    check(
      'created_by',
      !('created_by' in row) || row.created_by === null || (typeof row.created_by === 'string' && row.created_by.length <= 128),
      'Expected null or string <= 128 chars'
    );
    check(
      'applicable_courses',
      !('applicable_courses' in row) ||
        row.applicable_courses === null ||
        (Array.isArray(row.applicable_courses) && row.applicable_courses.length <= 200),
      'Expected null or array <= 200 items'
    );

    optNum('max_discount_amount', 0);
    optNum('min_purchase_amount', 0);
    optNum('max_uses', 0);
    optNum('used_count', 0);
    optNum('per_user_limit', 0);
    optNum('version', 1);
    optBool('is_active');
    optBool('is_archived');
    optBool('active');
    optDate('start_date');
    optDate('expires_at');
    optDate('created_at');
    optDate('updated_at');

    const failedFields = fieldChecks.filter((f) => !f.ok);
    return {
      schemaValid: unexpectedFields.length === 0 && missingRequiredFields.length === 0 && failedFields.length === 0,
      unexpectedFields,
      missingRequiredFields,
      failedFields,
      fieldTypes: Object.fromEntries(keys.map((k) => [k, this.describeFieldType(row[k])])),
      fieldChecks,
    };
  }

  private async logCouponDiagnostics(docPath: string, row: Record<string, any>) {
    const appProjectId = firebaseApp?.options?.projectId ?? null;
    const authProjectId = firebaseAuth?.app?.options?.projectId ?? null;
    const dbProjectId = db?.app?.options?.projectId ?? null;
    const currentUser = firebaseAuth?.currentUser ?? null;

    let tokenInfo: Record<string, unknown> | null = null;
    if (currentUser) {
      try {
        const res = await currentUser.getIdTokenResult(false);
        tokenInfo = {
          signInProvider: res.signInProvider ?? null,
          authTime: res.authTime,
          expirationTime: res.expirationTime,
          claimKeys: Object.keys(res.claims || {}),
          adminClaim: res.claims?.admin ?? null,
          roleClaim: res.claims?.role ?? null,
          emailVerifiedClaim: res.claims?.email_verified ?? null,
          subMatchesCurrentUid: res.claims?.sub === currentUser.uid,
        };
      } catch (err: any) {
        tokenInfo = { errorCode: err?.code ?? null, errorMessage: err?.message ?? String(err) };
      }
    }

    let profileCheck: Record<string, unknown> | null = null;
    if (currentUser && db) {
      const profilePath = `profiles/${currentUser.uid}`;
      try {
        const snap = await getDoc(doc(db, 'profiles', currentUser.uid));
        const data = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
        const rawRole = data ? data.role : undefined;
        profileCheck = {
          path: profilePath,
          exists: snap.exists(),
          docId: snap.id,
          uidMatches: snap.id === currentUser.uid,
          roleValue: rawRole ?? null,
          roleType: typeof rawRole,
          isExactAdmin: rawRole === 'admin',
          isLowercaseAdmin: typeof rawRole === 'string' && rawRole.toLowerCase() === 'admin',
        };
      } catch (err: any) {
        profileCheck = {
          path: profilePath,
          readFailed: true,
          errorCode: err?.code ?? null,
          errorMessage: err?.message ?? String(err),
        };
      }
    }

    const ruleValidation = this.validateCouponRowAgainstRules(row);

    console.group('[CouponDiagnostics] createCoupon pre-flight check');
    console.info('1. Firebase Auth:', {
      isCurrentUserNull: currentUser === null,
      uid: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      providers: currentUser?.providerData?.map((p) => p.providerId) ?? [],
      tokenClaims: tokenInfo,
    });
    console.info('2. Firebase Project:', {
      expectedProjectId: EXPECTED_PROJECT_ID,
      appProjectId,
      authProjectId,
      dbProjectId,
      matchesExpected:
        appProjectId === EXPECTED_PROJECT_ID &&
        authProjectId === EXPECTED_PROJECT_ID &&
        dbProjectId === EXPECTED_PROJECT_ID,
      frontendAndFirestoreMatch: appProjectId === dbProjectId && authProjectId === dbProjectId,
    });
    console.info('3. Admin Profile:', profileCheck);
    console.info('4. Write Target & Schema Validation:', {
      collectionPath: docPath,
      schemaValid: ruleValidation.schemaValid,
      unexpectedFields: ruleValidation.unexpectedFields,
      missingRequiredFields: ruleValidation.missingRequiredFields,
      failedFields: ruleValidation.failedFields,
      fieldTypes: ruleValidation.fieldTypes,
      payload: row,
    });
    console.groupEnd();

    return {
      appProjectId,
      authUid: currentUser?.uid ?? null,
      ruleValidation,
    };
  }

  /**
   * Admin: Create a new coupon
   */
  async createCoupon(
    payload: CreateCouponPayload,
    token?: string
  ): Promise<{ success: boolean; data?: CouponItem; error?: string; message?: string }> {
    const now = new Date().toISOString();
    const docId = `cpn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const discountType = payload.discountType === 'fixed' ? 'fixed' : 'percentage';
    const discountValue = Number(payload.discountValue);
    const dbRow = {
      id: docId,
      code: payload.code.trim().toUpperCase(),
      description: (payload.description || '').trim(),
      discount_type: discountType,
      discount_value: discountValue,
      max_discount_amount:
        discountType === 'percentage' && payload.maxDiscountAmount != null
          ? Number(payload.maxDiscountAmount)
          : null,
      min_purchase_amount:
        payload.minPurchaseAmount != null ? Number(payload.minPurchaseAmount) : 0,
      applicable_courses: Array.isArray(payload.applicableCourses)
        ? payload.applicableCourses
        : [],
      max_uses: payload.totalUsageLimit != null ? Number(payload.totalUsageLimit) : null,
      used_count: 0,
      per_user_limit: payload.perUserLimit != null ? Number(payload.perUserLimit) : 1,
      is_active: payload.isActive !== false,
      is_archived: false,
      active: payload.isActive !== false,
      start_date: payload.startDate || null,
      expires_at: payload.endDate || null,
      version: 1,
      created_at: now,
      updated_at: now,
    };

    if (API_CONFIGURED) {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch(`${API_BASE_URL}/coupons`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.success && data?.data) {
          if (db) {
            const mirrorId = String(data.data.id || docId);
            await this.runWithAdminAuth('mirrorCoupon', (session) =>
              setDoc(
                doc(db!, 'coupons', mirrorId),
                { ...dbRow, id: mirrorId, created_by: session.uid },
                { merge: true }
              )
            ).catch((err) => {
              console.warn('[CouponService] Mirror coupon to Firestore skipped:', err?.code || err?.message);
            });
          }
          return data;
        }
      } catch {}
    }

    try {
      if (db) {
        const docPath = `coupons/${docId}`;
        const created = await this.runWithAdminAuth('createCoupon', async (session) => {
          const row = { ...dbRow, created_by: session.uid };
          const diag = await this.logCouponDiagnostics(docPath, row);
          try {
            await setDoc(doc(db!, 'coupons', docId), row);
            console.info('[CouponDiagnostics] createCoupon succeeded:', {
              collectionPath: docPath,
              uid: diag.authUid,
              projectId: diag.appProjectId,
            });
            return row;
          } catch (writeErr: any) {
            console.error('[CouponDiagnostics] createCoupon setDoc failed:', {
              uid: diag.authUid,
              projectId: diag.appProjectId,
              collectionPath: docPath,
              errorCode: writeErr?.code ?? null,
              errorMessage: writeErr?.message ?? String(writeErr),
              fieldTypes: diag.ruleValidation.fieldTypes,
              failedRuleChecks: diag.ruleValidation.failedFields,
              unexpectedFields: diag.ruleValidation.unexpectedFields,
              missingRequiredFields: diag.ruleValidation.missingRequiredFields,
            });
            throw writeErr;
          }
        });
        return { success: true, data: this.mapDbCoupon(created), message: 'Coupon created in Firestore' };
      }
    } catch (err: any) {
      const msg = this.formatCouponError(err, 'create coupon');
      return { success: false, error: msg, message: msg };
    }
    return { success: false, error: 'Database unavailable', message: 'Database unavailable' };
  }

  /**
   * Admin: Update coupon with optimistic concurrency support
   */
  async updateCoupon(
    id: string,
    payload: UpdateCouponPayload,
    token?: string
  ): Promise<{ success: boolean; data?: CouponItem; error?: string; conflict?: boolean; message?: string }> {
    if (API_CONFIGURED) {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/coupons/${id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(payload),
        });
        if (res.status === 409) {
          const data = await res.json();
          return { success: false, conflict: true, error: data.message || 'Revision conflict', message: data.message };
        }
        const data = await res.json();
        if (data?.success) return data;
      } catch {}
    }

    try {
      if (db) {
        const patch: Record<string, any> = { updated_at: new Date().toISOString() };
        if (payload.code !== undefined) patch.code = payload.code.trim().toUpperCase();
        if (payload.description !== undefined) patch.description = payload.description.trim();
        if (payload.discountType !== undefined) patch.discount_type = payload.discountType === 'fixed' ? 'fixed' : 'percentage';
        if (payload.discountValue !== undefined) patch.discount_value = Number(payload.discountValue);
        if (payload.maxDiscountAmount !== undefined) {
          patch.max_discount_amount = payload.maxDiscountAmount != null ? Number(payload.maxDiscountAmount) : null;
        }
        if (payload.minPurchaseAmount !== undefined) {
          patch.min_purchase_amount = payload.minPurchaseAmount != null ? Number(payload.minPurchaseAmount) : 0;
        }
        if (payload.applicableCourses !== undefined) {
          patch.applicable_courses = Array.isArray(payload.applicableCourses) ? payload.applicableCourses : [];
        }
        if (payload.totalUsageLimit !== undefined) {
          patch.max_uses = payload.totalUsageLimit != null ? Number(payload.totalUsageLimit) : null;
        }
        if (payload.perUserLimit !== undefined) {
          patch.per_user_limit = payload.perUserLimit != null ? Number(payload.perUserLimit) : 1;
        }
        if (payload.isActive !== undefined) {
          patch.is_active = Boolean(payload.isActive);
          patch.active = Boolean(payload.isActive);
        }
        if (payload.startDate !== undefined) patch.start_date = payload.startDate || null;
        if (payload.endDate !== undefined) patch.expires_at = payload.endDate || null;
        if (payload.expectedRevision !== undefined) patch.version = Number(payload.expectedRevision) + 1;

        const mapped = await this.runWithAdminAuth('updateCoupon', async () => {
          const ref = doc(db!, 'coupons', id);
          await updateDoc(ref, patch);
          const snap = await getDoc(ref);
          return this.mapDbCoupon({ id: snap.id, ...(snap.data() || patch) });
        });
        return { success: true, data: mapped };
      }
    } catch (err: any) {
      const msg = this.formatCouponError(err, 'update coupon');
      return { success: false, error: msg, message: msg };
    }
    return { success: false, error: 'Failed to update coupon' };
  }

  /**
   * Admin: Toggle Active/Inactive status
   */
  async toggleCoupon(
    id: string,
    isActive: boolean,
    token?: string
  ): Promise<{ success: boolean; data?: CouponItem; error?: string }> {
    if (API_CONFIGURED) {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/coupons/${id}/toggle`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ isActive }),
        });
        const data = await res.json();
        if (data?.success) return data;
      } catch {}
    }

    try {
      if (db) {
        const mapped = await this.runWithAdminAuth('toggleCoupon', async () => {
          const ref = doc(db!, 'coupons', id);
          await updateDoc(ref, {
            is_active: isActive,
            active: isActive,
            updated_at: new Date().toISOString(),
          });
          const snap = await getDoc(ref);
          return this.mapDbCoupon({ id: snap.id, ...(snap.data() || {}) });
        });
        return { success: true, data: mapped };
      }
    } catch (err: any) {
      return { success: false, error: this.formatCouponError(err, 'update coupon status') };
    }
    return { success: false, error: 'Failed to toggle coupon' };
  }

  /**
   * Admin: Archive coupon (soft delete)
   */
  async archiveCoupon(id: string, token?: string): Promise<{ success: boolean; error?: string }> {
    if (API_CONFIGURED) {
      try {
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/coupons/${id}`, {
          method: 'DELETE',
          headers,
        });
        const data = await res.json();
        if (data?.success) return data;
      } catch {}
    }

    try {
      if (db) {
        await this.runWithAdminAuth('archiveCoupon', () =>
          updateDoc(doc(db!, 'coupons', id), {
            is_archived: true,
            is_active: false,
            active: false,
            updated_at: new Date().toISOString(),
          })
        );
        return { success: true };
      }
    } catch (err: any) {
      return { success: false, error: this.formatCouponError(err, 'archive coupon') };
    }
    return { success: false, error: 'Failed to archive coupon' };
  }

  /**
   * Admin: Permanently delete a coupon document
   */
  async deleteCoupon(id: string, token?: string): Promise<{ success: boolean; error?: string }> {
    if (API_CONFIGURED) {
      try {
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/coupons/${id}`, {
          method: 'DELETE',
          headers,
        });
        const data = await res.json();
        if (data?.success) return data;
      } catch {}
    }

    try {
      if (db) {
        await this.runWithAdminAuth('deleteCoupon', () =>
          deleteDoc(doc(db!, 'coupons', id))
        );
        return { success: true };
      }
    } catch (err: any) {
      return { success: false, error: this.formatCouponError(err, 'delete coupon') };
    }
    return { success: false, error: 'Failed to delete coupon' };
  }

  /**
   * Admin: Get usage audit history for a coupon
   */
  async getCouponUsages(
    id: string,
    limit: number = 50,
    token?: string
  ): Promise<{ success: boolean; data: CouponUsageItem[]; error?: string }> {
    if (API_CONFIGURED) {
      try {
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/coupons/${id}/usages?limit=${limit}`, { headers });
        const data = await res.json();
        if (data.success && data.data) {
          return { success: true, data: data.data };
        }
      } catch {}
    }

    try {
      if (db) {
        const usages = await this.runWithAdminAuth('getCouponUsages', async () => {
          const cSnap = await getDoc(doc(db!, 'coupons', id));
          const couponCode = cSnap.exists() ? (cSnap.data() as any)?.code : undefined;
          if (!couponCode) return [] as CouponUsageItem[];
          const pSnap = await getDocs(
            query(
              collection(db!, 'payments'),
              where('coupon_code', '==', couponCode),
              orderBy('created_at', 'desc'),
              fsLimit(limit)
            )
          );
          return pSnap.docs.map((d) => {
            const r = d.data() as any;
            return {
              id: d.id,
              couponId: id,
              couponCode,
              courseId: r.course_id || '',
              userId: r.user_id || '',
              orderId: d.id,
              paymentId: d.id,
              originalPrice: Number(r.amount || 0),
              discountAmount: 0,
              finalPrice: Number(r.amount || 0),
              usedAt: r.created_at || new Date().toISOString(),
            };
          });
        });
        return { success: true, data: usages };
      }
    } catch (err: any) {
      return { success: false, data: [], error: this.formatCouponError(err, 'load coupon usages') };
    }
    return { success: true, data: [] };
  }
}

export const couponService = new CouponService();
