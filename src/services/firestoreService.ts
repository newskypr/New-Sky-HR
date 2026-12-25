import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  writeBatch,
  serverTimestamp,
  query,
  where,
  limit,
  onSnapshot,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db as firestoreDb,
  handleFirestoreError,
  OperationType,
  requireCurrentAuthUser,
} from '../firebase';

function requireDb(): Firestore {
  if (!firestoreDb) {
    throw new Error('Firestore is not initialized. Check Firebase configuration.');
  }
  return firestoreDb;
}
import type {
  AttendanceConfirmation,
  AttendanceRecord,
  CheckInOutEntry,
  ComputedPayrollRow,
  Employee,
  EmployeeOfTheMonthRecord,
  HolidayRecord,
  LeaveRequest,
  MonthlySummarySnapshot,
  OTClaim,
  PayrollRun,
  PayrollStatus,
  UserProfile,
  UserRole,
  UserStatus,
} from '../types';
import { getMonthKeyForDate, sanitizeDocId } from '../utils/payroll';
import { SAMPLE_HOLIDAYS, SAMPLE_MYANMAR_EMPLOYEES } from '../utils/sampleData';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function normalizeUserRole(raw: unknown): UserRole {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val === 'director' || val === 'admin' || val === 'hr' || val === 'staff') {
    return val;
  }
  return 'staff';
}

export function normalizeUserStatus(raw: unknown): UserStatus {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val === 'approved' || val === 'pending' || val === 'rejected') {
    return val;
  }
  return 'pending';
}

function hydrateUserProfile(raw: Partial<UserProfile>, fallbackUid: string, fallbackEmail: string, fallbackName: string): UserProfile {
  return {
    ...raw,
    uid: typeof raw.uid === 'string' && raw.uid.trim() ? raw.uid : fallbackUid,
    email: typeof raw.email === 'string' && raw.email.trim() ? raw.email.trim().toLowerCase() : fallbackEmail,
    displayName: typeof raw.displayName === 'string' && raw.displayName.trim() ? raw.displayName : fallbackName,
    role: normalizeUserRole(raw.role),
    status: normalizeUserStatus(raw.status),
  };
}

// ---------- User Profile (Strict Default: staff / pending) ----------
export async function ensureUserProfile(authUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}): Promise<UserProfile> {
  const uid = authUser.uid;
  const email = (authUser.email || '').trim().toLowerCase();
  const displayName = (authUser.displayName || email.split('@')[0] || 'New Sky Staff').slice(0, 120);
  const database = requireDb();
  const userRef = doc(database, 'users', uid);

  try {
    // 1. Primary lookup: users/{uid}
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return hydrateUserProfile(snap.data() as Partial<UserProfile>, uid, email, displayName);
    }

    // 2. Fallback lookup: existing user record matching verified email (read-only, never escalates)
    if (authUser.emailVerified && email) {
      try {
        const emailQuery = query(
          collection(database, 'users'),
          where('email', '==', email),
          limit(1),
        );
        const qs = await getDocs(emailQuery);
        if (!qs.empty) {
          const matched = qs.docs[0];
          return hydrateUserProfile(matched.data() as Partial<UserProfile>, matched.id, email, displayName);
        }
      } catch {
        // Proceed to create strict pending staff profile if email lookup is unavailable
      }
    }

    // 3. New / unrecognized accounts ALWAYS default to role='staff' and status='pending'
    const profileData = stripUndefined({
      uid,
      email,
      displayName,
      photoURL: authUser.photoURL || undefined,
      role: 'staff' as UserRole,
      status: 'pending' as UserStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(userRef, profileData);
    const createdSnap = await getDoc(userRef);
    if (createdSnap.exists()) {
      return hydrateUserProfile(createdSnap.data() as Partial<UserProfile>, uid, email, displayName);
    }
    return {
      uid,
      email,
      displayName,
      photoURL: authUser.photoURL || undefined,
      role: 'staff',
      status: 'pending',
    };
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(requireDb(), 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const raw = snap.data() as Partial<UserProfile>;
      onData(hydrateUserProfile(raw, uid, raw.email || '', raw.displayName || 'New Sky Staff'));
    },
    (err) => {
      const wrapped = handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      onError?.(wrapped);
    },
  );
}

export function subscribeAllUsers(onData: (users: UserProfile[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(requireDb(), 'users'), limit(200)),
    (snap) =>
      onData(
        snap.docs.map((d) => {
          const raw = d.data() as Partial<UserProfile>;
          return hydrateUserProfile(raw, d.id, raw.email || '', raw.displayName || 'New Sky Staff');
        }),
      ),
    (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
  );
}

export async function updateUserByDirector(
  targetUid: string,
  patch: Partial<Pick<UserProfile, 'role' | 'status' | 'employeeId' | 'displayName'>>,
): Promise<void> {
  try {
    await updateDoc(
      doc(requireDb(), 'users', targetUid),
      stripUndefined({
        ...patch,
        ...(patch.role !== undefined ? { role: normalizeUserRole(patch.role) } : {}),
        ...(patch.status !== undefined ? { status: normalizeUserStatus(patch.status) } : {}),
        updatedAt: serverTimestamp(),
      }),
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

// ---------- Subscriptions (Single Source of Truth) ----------
export function subscribeEmployees(
  isAdmin: boolean,
  userEmail: string,
  onData: (rows: Employee[]) => void,
): Unsubscribe {
  const email = userEmail.trim().toLowerCase();
  const q = isAdmin
    ? query(collection(requireDb(), 'employees'), limit(300))
    : query(collection(requireDb(), 'employees'), where('email', '==', email), limit(10));
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Employee, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      ),
    (err) => handleFirestoreError(err, OperationType.LIST, 'employees'),
  );
}

export function subscribeCheckInOut(
  isAdmin: boolean,
  userEmail: string,
  onData: (rows: CheckInOutEntry[]) => void,
): Unsubscribe {
  const email = userEmail.trim().toLowerCase();
  const q = isAdmin
    ? query(collection(requireDb(), 'checkInOut'), limit(1000))
    : query(collection(requireDb(), 'checkInOut'), where('employeeEmail', '==', email), limit(500));
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CheckInOutEntry, 'id'>) }))
          .sort((a, b) => b.date.localeCompare(a.date)),
      ),
    (err) => handleFirestoreError(err, OperationType.LIST, 'checkInOut'),
  );
}

export function subscribeAttendance(
  isAdmin: boolean,
  userEmail: string,
  onData: (rows: AttendanceRecord[]) => void,
): Unsubscribe {
  const email = userEmail.trim().toLowerCase();
  const q = isAdmin
    ? query(collection(requireDb(), 'attendance'), limit(1500))
    : query(collection(requireDb(), 'attendance'), where('employeeEmail', '==', email), limit(500));
  return onSnapshot(
    q,
    (snap) =>
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'attendance'),
  );
}

export function subscribeLeaveRequests(
  isAdmin: boolean,
  userEmail: string,
  onData: (rows: LeaveRequest[]) => void,
): Unsubscribe {
  const email = userEmail.trim().toLowerCase();
  const q = isAdmin
    ? query(collection(requireDb(), 'leaveRequests'), limit(500))
    : query(collection(requireDb(), 'leaveRequests'), where('employeeEmail', '==', email), limit(200));
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LeaveRequest, 'id'>) }))
          .sort((a, b) => b.date.localeCompare(a.date)),
      ),
    (err) => handleFirestoreError(err, OperationType.LIST, 'leaveRequests'),
  );
}

export function subscribeOTClaims(
  isAdmin: boolean,
  userEmail: string,
  onData: (rows: OTClaim[]) => void,
): Unsubscribe {
  const email = userEmail.trim().toLowerCase();
  const q = isAdmin
    ? query(collection(requireDb(), 'otClaims'), limit(500))
    : query(collection(requireDb(), 'otClaims'), where('employeeEmail', '==', email), limit(200));
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OTClaim, 'id'>) }))
          .sort((a, b) => b.date.localeCompare(a.date)),
      ),
    (err) => handleFirestoreError(err, OperationType.LIST, 'otClaims'),
  );
}

export function subscribeHolidays(onData: (rows: HolidayRecord[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(requireDb(), 'holidays'), limit(200)),
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HolidayRecord, 'id'>) }))
          .sort((a, b) => a.date.localeCompare(b.date)),
      ),
    (err) => handleFirestoreError(err, OperationType.LIST, 'holidays'),
  );
}

export function subscribeConfirmations(
  isAdmin: boolean,
  userEmail: string,
  onData: (rows: AttendanceConfirmation[]) => void,
): Unsubscribe {
  const email = userEmail.trim().toLowerCase();
  const q = isAdmin
    ? query(collection(requireDb(), 'attendanceConfirmations'), limit(500))
    : query(
        collection(requireDb(), 'attendanceConfirmations'),
        where('employeeEmail', '==', email),
        limit(100),
      );
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AttendanceConfirmation, 'id'>),
        })),
      ),
    (err) => handleFirestoreError(err, OperationType.LIST, 'attendanceConfirmations'),
  );
}

export function subscribePayrollRuns(onData: (rows: PayrollRun[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(requireDb(), 'payrollRuns'), limit(60)),
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PayrollRun, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'payrollRuns'),
  );
}

export function subscribePayslips(
  isAdmin: boolean,
  userEmail: string,
  onData: (rows: Record<string, unknown>[]) => void,
): Unsubscribe {
  const email = userEmail.trim().toLowerCase();
  const q = isAdmin
    ? query(collection(requireDb(), 'payslips'), limit(1000))
    : query(
        collection(requireDb(), 'payslips'),
        where('employeeEmail', '==', email),
        where('status', '==', 'approved'),
        limit(60),
      );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'payslips'),
  );
}

export function subscribeEomRecords(onData: (rows: EmployeeOfTheMonthRecord[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(requireDb(), 'employeeOfTheMonth'), limit(300)),
    (snap) =>
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<EmployeeOfTheMonthRecord, 'id'>),
        })),
      ),
    (err) => handleFirestoreError(err, OperationType.LIST, 'employeeOfTheMonth'),
  );
}

export function subscribeSettings(onData: (settings: { calendarId?: string; seededEmployees?: boolean }) => void): Unsubscribe {
  return onSnapshot(
    doc(requireDb(), 'settings', 'app'),
    (snap) => onData(snap.exists() ? (snap.data() as { calendarId?: string; seededEmployees?: boolean }) : {}),
    () => onData({}),
  );
}

export async function saveAppCalendarId(calendarId: string, uid: string): Promise<void> {
  try {
    await setDoc(
      doc(requireDb(), 'settings', 'app'),
      {
        calendarId: calendarId.trim().slice(0, 240),
        updatedAt: serverTimestamp(),
        updatedByUid: uid,
      },
      { merge: true },
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, 'settings/app');
  }
}

// ---------- Auto-Reset Confirmation Helper ----------
export async function resetConfirmationIfAdminEdits(
  monthKey: string,
  employeeId: string,
  employeeEmail: string,
  employeeName: string,
  adminUid: string,
): Promise<void> {
  const confId = sanitizeDocId(`${monthKey}_${employeeId}`);
  const ref = doc(requireDb(), 'attendanceConfirmations', confId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as AttendanceConfirmation;
    if (data.status === 'pending_reconfirmation') return;
    await updateDoc(ref, {
      status: 'pending_reconfirmation',
      comment: 'Updated by HR/Director — please review and reconfirm.',
      updatedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking reset helper
    console.warn(`Confirmation reset skipped for ${confId}`);
  }
}

// ---------- Seed 8 Myanmar Staff & Holidays (Idempotent, explicit user action) ----------
export async function seedSampleCompanyData(uid: string): Promise<void> {
  try {
    const batch = writeBatch(requireDb());
    for (const emp of SAMPLE_MYANMAR_EMPLOYEES) {
      const ref = doc(requireDb(), 'employees', emp.id);
      batch.set(
        ref,
        stripUndefined({
          name: emp.name,
          email: emp.email.toLowerCase(),
          position: emp.position,
          department: emp.department,
          joinDate: emp.joinDate,
          status: emp.status,
          basicSalary: emp.basicSalary,
          travelAllowanceEligible: emp.travelAllowanceEligible,
          attendanceAllowanceEnabled: emp.attendanceAllowanceEnabled,
          attendanceAllowanceAmount: emp.attendanceAllowanceAmount,
          otherAllowance: emp.otherAllowance || 0,
          adjustPlus: emp.adjustPlus || 0,
          paymentMethod: emp.paymentMethod,
          phone: emp.phone,
          nrcIdNumber: emp.nrcIdNumber,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    }
    for (const h of SAMPLE_HOLIDAYS) {
      const ref = doc(requireDb(), 'holidays', h.date);
      batch.set(ref, {
        date: h.date,
        monthKey: getMonthKeyForDate(h.date),
        title: h.title,
        isGazetted: h.isGazetted,
        multiplier: h.multiplier,
        source: 'manual',
        updatedByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(
      doc(requireDb(), 'settings', 'app'),
      {
        seededEmployees: true,
        updatedAt: serverTimestamp(),
        updatedByUid: uid,
      },
      { merge: true },
    );
    await batch.commit();
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, 'employees');
  }
}

// ---------- Employees CRUD ----------
export async function saveEmployee(
  data: Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const payload = stripUndefined({
    name: data.name.trim().slice(0, 120),
    email: data.email.trim().toLowerCase().slice(0, 180),
    position: data.position.trim().slice(0, 100),
    department: data.department.trim().slice(0, 100),
    joinDate: data.joinDate,
    resignDate: data.resignDate || undefined,
    status: data.status,
    basicSalary: Math.max(0, Number(data.basicSalary || 0)),
    travelAllowanceEligible: Boolean(data.travelAllowanceEligible),
    attendanceAllowanceEnabled: Boolean(data.attendanceAllowanceEnabled),
    attendanceAllowanceAmount: Math.max(0, Number(data.attendanceAllowanceAmount ?? 35000)),
    otherAllowance: Math.max(0, Number(data.otherAllowance || 0)),
    adjustPlus: Number(data.adjustPlus || 0),
    paymentMethod: data.paymentMethod,
    phone: (data.phone || '').trim().slice(0, 40),
    nrcIdNumber: (data.nrcIdNumber || '').trim().slice(0, 80),
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(doc(requireDb(), 'employees', existingId), payload);
      return existingId;
    }
    const id = sanitizeDocId(`emp_${data.name.toLowerCase().replace(/\s+/g, '_')}_${Date.now().toString(36)}`);
    await setDoc(doc(requireDb(), 'employees', id), { ...payload, createdAt: serverTimestamp() });
    return id;
  } catch (err) {
    throw handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, 'employees');
  }
}

export async function deleteEmployee(id: string): Promise<void> {
  try {
    await deleteDoc(doc(requireDb(), 'employees', id));
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, `employees/${id}`);
  }
}

// ---------- Check-In / Out CRUD ----------
export async function saveCheckInOut(
  data: Omit<CheckInOutEntry, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  triggerAdminReset = false,
): Promise<{ alreadyCheckedIn?: boolean; existingTime?: string }> {
  const currentUser = requireCurrentAuthUser();
  // Ensure the real Firebase Auth instance has a valid ID token loaded before writing
  await currentUser.getIdToken();

  const docId = existingId || sanitizeDocId(`${data.date}_${data.employeeId}`);
  const ref = doc(requireDb(), 'checkInOut', docId);
  const effectiveUid = data.source === 'staff' ? currentUser.uid : data.createdByUid || currentUser.uid;
  const effectiveEmail =
    data.source === 'staff'
      ? (data.employeeEmail || currentUser.email || '').trim().toLowerCase()
      : data.employeeEmail.trim().toLowerCase();

  const payload = stripUndefined({
    employeeId: data.employeeId,
    employeeEmail: effectiveEmail,
    employeeName: data.employeeName.slice(0, 120),
    date: data.date,
    monthKey: data.monthKey,
    checkInTime: data.checkInTime || undefined,
    checkOutTime: data.checkOutTime || undefined,
    lateMinutes: Math.max(0, Number(data.lateMinutes || 0)),
    lateTier: data.lateTier,
    source: data.source,
    note: data.note ? data.note.slice(0, 300) : undefined,
    createdByUid: effectiveUid,
    updatedAt: serverTimestamp(),
  });

  let activePath = `checkInOut/${docId}`;
  try {
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const existingData = snap.data() as Partial<CheckInOutEntry>;
        if (data.source === 'staff' && !triggerAdminReset) {
          if (data.checkOutTime && data.checkOutTime !== existingData.checkOutTime) {
            await updateDoc(
              ref,
              stripUndefined({
                checkOutTime: data.checkOutTime,
                note: data.note || undefined,
                updatedAt: serverTimestamp(),
              }),
            );
          } else if (existingData.checkInTime) {
            return { alreadyCheckedIn: true, existingTime: existingData.checkInTime };
          }
        } else {
          await updateDoc(ref, payload);
        }
      } else {
        await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
      }
    }

    // Keep attendance record synced on staff Check-In if none exists yet
    if (data.source === 'staff' && data.checkInTime) {
      const attId = sanitizeDocId(`${data.date}_${data.employeeId}`);
      activePath = `attendance/${attId}`;
      const attRef = doc(requireDb(), 'attendance', attId);
      const attSnap = await getDoc(attRef);
      if (!attSnap.exists()) {
        await setDoc(attRef, {
          employeeId: data.employeeId,
          employeeEmail: effectiveEmail,
          employeeName: data.employeeName.slice(0, 120),
          date: data.date,
          monthKey: data.monthKey,
          status: 'P',
          updatedByUid: effectiveUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (triggerAdminReset) {
      activePath = `attendanceConfirmations/${sanitizeDocId(`${data.monthKey}_${data.employeeId}`)}`;
      await resetConfirmationIfAdminEdits(
        data.monthKey,
        data.employeeId,
        effectiveEmail,
        data.employeeName,
        effectiveUid,
      );
    }
    return {};
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, activePath);
  }
}

export async function deleteCheckInOut(entry: CheckInOutEntry, adminUid: string): Promise<void> {
  try {
    await deleteDoc(doc(requireDb(), 'checkInOut', entry.id));
    await resetConfirmationIfAdminEdits(
      entry.monthKey,
      entry.employeeId,
      entry.employeeEmail,
      entry.employeeName,
      adminUid,
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, `checkInOut/${entry.id}`);
  }
}

// ---------- Attendance Matrix CRUD ----------
export async function saveAttendanceRecord(
  data: Omit<AttendanceRecord, 'id' | 'createdAt' | 'updatedAt'>,
  triggerAdminReset = true,
): Promise<void> {
  const docId = sanitizeDocId(`${data.date}_${data.employeeId}`);
  const ref = doc(requireDb(), 'attendance', docId);
  const payload = stripUndefined({
    employeeId: data.employeeId,
    employeeEmail: data.employeeEmail.trim().toLowerCase(),
    employeeName: data.employeeName.slice(0, 120),
    date: data.date,
    monthKey: data.monthKey,
    status: data.status,
    note: data.note ? data.note.slice(0, 300) : undefined,
    gazetteOverride: data.gazetteOverride,
    updatedByUid: data.updatedByUid,
    updatedAt: serverTimestamp(),
  });
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    if (triggerAdminReset) {
      await resetConfirmationIfAdminEdits(
        data.monthKey,
        data.employeeId,
        data.employeeEmail,
        data.employeeName,
        data.updatedByUid,
      );
    }
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, `attendance/${docId}`);
  }
}

// ---------- Leave Requests CRUD ----------
export async function saveLeaveRequest(
  data: Omit<LeaveRequest, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  triggerAdminReset = false,
): Promise<void> {
  const payload = stripUndefined({
    employeeId: data.employeeId,
    employeeEmail: data.employeeEmail.trim().toLowerCase(),
    employeeName: data.employeeName.slice(0, 120),
    date: data.date,
    monthKey: data.monthKey,
    duration: data.duration,
    durationValue: data.durationValue,
    leaveType: data.leaveType,
    reason: data.reason.slice(0, 400),
    status: data.status,
    adminNote: data.adminNote ? data.adminNote.slice(0, 300) : undefined,
    createdByUid: data.createdByUid,
    reviewedByUid: data.reviewedByUid || undefined,
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(doc(requireDb(), 'leaveRequests', existingId), payload);
    } else {
      await addDoc(collection(requireDb(), 'leaveRequests'), { ...payload, createdAt: serverTimestamp() });
    }
    if (triggerAdminReset) {
      await resetConfirmationIfAdminEdits(
        data.monthKey,
        data.employeeId,
        data.employeeEmail,
        data.employeeName,
        data.reviewedByUid || data.createdByUid,
      );
    }
  } catch (err) {
    throw handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, 'leaveRequests');
  }
}

export async function deleteLeaveRequest(entry: LeaveRequest, adminUid: string): Promise<void> {
  try {
    await deleteDoc(doc(requireDb(), 'leaveRequests', entry.id));
    await resetConfirmationIfAdminEdits(
      entry.monthKey,
      entry.employeeId,
      entry.employeeEmail,
      entry.employeeName,
      adminUid,
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, `leaveRequests/${entry.id}`);
  }
}

// ---------- OT Claims CRUD ----------
export async function saveOTClaim(
  data: Omit<OTClaim, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  triggerAdminReset = false,
): Promise<void> {
  const payload = stripUndefined({
    employeeId: data.employeeId,
    employeeEmail: data.employeeEmail.trim().toLowerCase(),
    employeeName: data.employeeName.slice(0, 120),
    date: data.date,
    monthKey: data.monthKey,
    startTime: data.startTime,
    endTime: data.endTime,
    hours: Math.max(0.25, Math.min(24, Number(data.hours || 1))),
    reason: data.reason.slice(0, 400),
    status: data.status,
    adminNote: data.adminNote ? data.adminNote.slice(0, 300) : undefined,
    createdByUid: data.createdByUid,
    reviewedByUid: data.reviewedByUid || undefined,
    updatedAt: serverTimestamp(),
  });
  try {
    if (existingId) {
      await updateDoc(doc(requireDb(), 'otClaims', existingId), payload);
    } else {
      await addDoc(collection(requireDb(), 'otClaims'), { ...payload, createdAt: serverTimestamp() });
    }
    if (triggerAdminReset) {
      await resetConfirmationIfAdminEdits(
        data.monthKey,
        data.employeeId,
        data.employeeEmail,
        data.employeeName,
        data.reviewedByUid || data.createdByUid,
      );
    }
  } catch (err) {
    throw handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, 'otClaims');
  }
}

export async function deleteOTClaim(entry: OTClaim, adminUid: string): Promise<void> {
  try {
    await deleteDoc(doc(requireDb(), 'otClaims', entry.id));
    await resetConfirmationIfAdminEdits(
      entry.monthKey,
      entry.employeeId,
      entry.employeeEmail,
      entry.employeeName,
      adminUid,
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, `otClaims/${entry.id}`);
  }
}

// ---------- Holidays CRUD ----------
export async function saveHoliday(
  data: Omit<HolidayRecord, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const ref = doc(requireDb(), 'holidays', data.date);
  const payload = stripUndefined({
    date: data.date,
    monthKey: data.monthKey,
    title: data.title.trim().slice(0, 160),
    isGazetted: Boolean(data.isGazetted),
    multiplier: Number(data.multiplier || 2),
    source: data.source,
    calendarEventId: data.calendarEventId ? data.calendarEventId.slice(0, 200) : undefined,
    note: data.note ? data.note.slice(0, 300) : undefined,
    updatedByUid: data.updatedByUid,
    updatedAt: serverTimestamp(),
  });
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, `holidays/${data.date}`);
  }
}

export async function deleteHoliday(date: string): Promise<void> {
  try {
    await deleteDoc(doc(requireDb(), 'holidays', date));
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, `holidays/${date}`);
  }
}

// ---------- Attendance Confirmation ----------
export async function saveAttendanceConfirmation(params: {
  monthKey: string;
  employeeId: string;
  employeeEmail: string;
  employeeName: string;
  status: 'agreed' | 'issue_reported';
  comment?: string;
  summarySnapshot: MonthlySummarySnapshot;
  uid: string;
}): Promise<void> {
  const confId = sanitizeDocId(`${params.monthKey}_${params.employeeId}`);
  const ref = doc(requireDb(), 'attendanceConfirmations', confId);
  try {
    await setDoc(
      ref,
      stripUndefined({
        monthKey: params.monthKey,
        employeeId: params.employeeId,
        employeeEmail: params.employeeEmail.trim().toLowerCase(),
        employeeName: params.employeeName.slice(0, 120),
        status: params.status,
        comment: params.comment ? params.comment.slice(0, 500) : undefined,
        summarySnapshot: params.summarySnapshot,
        updatedByUid: params.uid,
        confirmedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, `attendanceConfirmations/${confId}`);
  }
}

// ---------- Payroll Run & Payslips Save / Workflow ----------
export async function savePayrollRunAndPayslips(params: {
  monthKey: string;
  cycleStart: string;
  cycleEnd: string;
  cycleDays: number;
  status: PayrollStatus;
  rows: ComputedPayrollRow[];
  uid: string;
  gazetteOverrides?: Record<string, number>;
  preparedBy?: string;
  checkedBy?: string;
  approvedBy?: string;
}): Promise<void> {
  const runRef = doc(requireDb(), 'payrollRuns', params.monthKey);
  try {
    const existing = await getDoc(runRef);
    const totalBasic = params.rows.reduce((s, r) => s + r.basicSalary, 0);
    const totalAllowances = params.rows.reduce((s, r) => s + r.totalAllowances, 0);
    const totalDeductions = params.rows.reduce((s, r) => s + r.totalDeductions, 0);
    const totalNet = params.rows.reduce((s, r) => s + r.netSalary, 0);
    const bankTotal = params.rows
      .filter((r) => r.paymentMethod === 'Bank')
      .reduce((s, r) => s + r.roundedBankAmount, 0);
    const cashTotal = params.rows
      .filter((r) => r.paymentMethod === 'Cash')
      .reduce((s, r) => s + r.netSalary, 0);
    const otTotal = params.rows.reduce((s, r) => s + r.otPay, 0);
    const gazetteTotal = params.rows.reduce((s, r) => s + r.gazettePay, 0);

    const runPayload = stripUndefined({
      monthKey: params.monthKey,
      cycleStart: params.cycleStart,
      cycleEnd: params.cycleEnd,
      cycleDays: params.cycleDays,
      status: params.status,
      totalBasic,
      totalAllowances,
      totalDeductions,
      totalNet,
      bankTotal,
      cashTotal,
      otTotal,
      gazetteTotal,
      activeCount: params.rows.length,
      preparedBy: params.preparedBy || 'Assistant HR Manager',
      checkedBy: params.checkedBy || 'Director',
      approvedBy: params.approvedBy || 'Managing Director',
      gazetteOverrides: params.gazetteOverrides || {},
      updatedByUid: params.uid,
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    });

    const batch = writeBatch(requireDb());
    if (existing.exists()) {
      batch.update(runRef, runPayload);
    } else {
      batch.set(runRef, runPayload);
    }

    for (const row of params.rows) {
      const slipId = sanitizeDocId(`${params.monthKey}_${row.employeeId}`);
      batch.set(
        doc(requireDb(), 'payslips', slipId),
        stripUndefined({
          monthKey: row.monthKey,
          employeeId: row.employeeId,
          employeeEmail: row.employeeEmail.toLowerCase(),
          employeeName: row.employeeName,
          position: row.position,
          department: row.department,
          status: params.status,
          cycleStart: row.cycleStart,
          cycleEnd: row.cycleEnd,
          cycleDays: row.cycleDays,
          workingDays: row.workingDays,
          actualWorkingDays: row.actualWorkingDays,
          proratedWorkingDays: row.proratedWorkingDays,
          isProrated: row.isProrated,
          basicSalary: row.basicSalary,
          dailyRate: row.dailyRate,
          otHours: row.otHours,
          otPay: row.otPay,
          gazetteDays: row.gazetteDays,
          gazettePay: row.gazettePay,
          travelAllowance: row.travelAllowance,
          attendanceAllowance: row.attendanceAllowance,
          otherAllowance: row.otherAllowance,
          adjustPlus: row.adjustPlus,
          totalAllowances: row.totalAllowances,
          late1: row.late1,
          late2: row.late2,
          late3: row.late3,
          lateDeduction: row.lateDeduction,
          wplDays: row.wplDays,
          wplDeduction: row.wplDeduction,
          totalDeductions: row.totalDeductions,
          netSalary: row.netSalary,
          roundedBankAmount: row.roundedBankAmount,
          paymentMethod: row.paymentMethod,
          phone: row.phone,
          nrcIdNumber: row.nrcIdNumber,
          confirmationStatus: row.confirmationStatus,
          updatedAt: serverTimestamp(),
        }),
      );
    }
    await batch.commit();
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, `payrollRuns/${params.monthKey}`);
  }
}

// ---------- Employee of the Month CRUD ----------
export async function saveEomRecord(
  data: Omit<EmployeeOfTheMonthRecord, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const docId = sanitizeDocId(`${data.monthKey}_${data.employeeId}`);
  const ref = doc(requireDb(), 'employeeOfTheMonth', docId);
  try {
    const snap = await getDoc(ref);
    const totalScore = Math.min(
      100,
      Math.max(0, Number(data.performance) + Number(data.conduct) + Number(data.teamwork) + Number(data.innovation)),
    );
    const payload = stripUndefined({
      monthKey: data.monthKey,
      employeeId: data.employeeId,
      employeeName: data.employeeName.slice(0, 120),
      department: data.department,
      position: data.position,
      performance: Number(data.performance),
      conduct: Number(data.conduct),
      teamwork: Number(data.teamwork),
      innovation: Number(data.innovation),
      totalScore,
      remark: data.remark ? data.remark.slice(0, 400) : undefined,
      isWinner: Boolean(data.isWinner),
      updatedByUid: data.updatedByUid,
      updatedAt: serverTimestamp(),
    });
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, `employeeOfTheMonth/${docId}`);
  }
}

export async function deleteEomRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(requireDb(), 'employeeOfTheMonth', id));
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, `employeeOfTheMonth/${id}`);
  }
}
