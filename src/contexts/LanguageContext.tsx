import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type Language = 'en' | 'my';

const STORAGE_KEY = 'newsky_hr_lang';

const TRANSLATIONS = {
  // Brand & common
  brandName: { en: 'New Sky HR', my: 'New Sky HR' },
  brandSub: { en: 'Travel & Tours', my: 'Travel & Tours' },
  companyFull: { en: 'New Sky Travel & Tours', my: 'New Sky Travel & Tours' },
  loadingApp: { en: 'Loading New Sky HR & Payroll...', my: 'New Sky HR & Payroll ဖွင့်နေပါသည်...' },
  loadingSlow: {
    en: 'Taking longer than usual. Please check your mobile data or open this link in Chrome / Safari.',
    my: 'ဖွင့်ရန် ကြာနေပါသည်။ အင်တာနက်လိုင်းကို စစ်ဆေးပါ သို့မဟုတ် Chrome / Safari ဖြင့် ဖွင့်ကြည့်ပါ။',
  },
  reload: { en: 'Reload', my: 'ပြန်ဖွင့်မည်' },
  retry: { en: 'Retry', my: 'ပြန်ကြိုးစားမည်' },
  signOut: { en: 'Sign Out', my: 'အကောင့်ထွက်မည်' },
  cancel: { en: 'Cancel', my: 'ပယ်ဖျက်မည်' },
  confirm: { en: 'Confirm', my: 'အတည်ပြုမည်' },
  close: { en: 'Close', my: 'ပိတ်မည်' },
  back: { en: 'Back', my: 'နောက်သို့' },
  backToPortal: { en: 'Back to My Portal', my: 'ပင်မစာမျက်နှာသို့' },
  save: { en: 'Save', my: 'သိမ်းမည်' },
  print: { en: 'Print', my: 'ပရင့်ထုတ်မည်' },
  exportExcel: { en: 'Export Excel', my: 'Excel ထုတ်မည်' },
  exportCsv: { en: 'Export CSV', my: 'CSV ထုတ်မည်' },
  submit: { en: 'Submit', my: 'တင်သွင်းမည်' },
  submitting: { en: 'Submitting...', my: 'တင်သွင်းနေပါသည်...' },
  sending: { en: 'Sending...', my: 'ပေးပို့နေပါသည်...' },
  pleaseWait: { en: 'Please wait...', my: 'ခဏစောင့်ပါ...' },
  installApp: { en: 'Install App / ဖုန်းပေါ်တင်ရန်', my: 'ဖုန်းပေါ်တင်ရန် (Install)' },
  gotIt: { en: 'Got it', my: 'နားလည်ပါပြီ' },
  unableLoadProfile: { en: 'Unable to load user profile', my: 'အကောင့်အချက်အလက် ဖွင့်၍မရပါ' },
  profileFallbackMsg: {
    en: 'Please check your internet connection or try signing in again.',
    my: 'အင်တာနက်လိုင်းကို စစ်ဆေးပြီး ပြန်လည်ဝင်ရောက်ကြည့်ပါ။',
  },

  // Navigation items
  nav_dashboard: { en: 'Dashboard', my: 'ပင်မဒက်ရှ်ဘုတ်' },
  nav_staff_portal: { en: 'My Portal', my: 'ကျွန်ုပ်၏ ပေါ်တယ်' },
  nav_employees: { en: 'Employees', my: 'ဝန်ထမ်းများ' },
  nav_checkinout: { en: 'Check-In/Out', my: 'အလုပ်ဝင်/ထွက်' },
  nav_attendance: { en: 'Attendance Matrix', my: 'တက်ရောက်မှု ဇယား' },
  nav_leave: { en: 'Leave Requests', my: 'ခွင့်တိုင်စာများ' },
  nav_ot: { en: 'OT Claims', my: 'အချိန်ပို (OT) များ' },
  nav_holidays: { en: 'Holidays / 2x PH', my: 'ရုံးပိတ်ရက် / 2x PH' },
  nav_payroll: { en: 'Monthly Payroll', my: 'လစဉ် လစာစာရင်း' },
  nav_payslips: { en: 'Payslips (A4)', my: 'လစာဖြတ်ပိုင်း (A4)' },
  nav_bank_cash: { en: 'Bank & Cash', my: 'ဘဏ်နှင့် ငွေသား' },
  nav_eom: { en: 'Employee of Month', my: 'တစ်လတာ ထူးချွန်ဝန်ထမ်း' },
  nav_qr_code: { en: 'Staff QR Code', my: 'ဝန်ထမ်း QR ကုဒ်' },
  nav_users: { en: 'User Management', my: 'အသုံးပြုသူ စီမံခန့်ခွဲမှု' },

  // Status badges
  status_approved: { en: 'Approved', my: 'အတည်ပြုပြီး' },
  status_agreed: { en: 'Agreed', my: 'သဘောတူပြီး' },
  status_pending: { en: 'Pending', my: 'စောင့်ဆိုင်းဆဲ' },
  status_pending_approval: { en: 'Pending Approval', my: 'အတည်ပြုချက် စောင့်ဆိုင်းဆဲ' },
  status_pending_reconfirmation: { en: 'Reconfirm', my: 'ပြန်အတည်ပြုရန်' },
  status_rejected: { en: 'Rejected', my: 'ပယ်ချပြီး' },
  status_issue_reported: { en: 'Issue Reported', my: 'ပြင်ဆင်ရန် တင်ပြထား' },
  status_draft: { en: 'Draft', my: 'မူကြမ်း' },
  status_Active: { en: 'Active', my: 'လုပ်ငန်းခွင်ရှိ' },
  status_New_Staff: { en: 'New Staff', my: 'ဝန်ထမ်းအသစ်' },
  status_Resigned: { en: 'Resigned', my: 'နုတ်ထွက်ပြီး' },
  status_Blacklisted: { en: 'Blacklisted', my: 'အမည်ပျက်စာရင်း' },
  status_present: { en: 'Present', my: 'ရှိ' },
  status_checkedIn: { en: 'Checked In', my: 'အလုပ်ဝင်ပြီး' },
  status_checkedOut: { en: 'Checked Out', my: 'အလုပ်ဆင်းပြီး' },
  status_notCheckedIn: { en: 'Not Checked In', my: 'မဝင်ရသေးပါ' },
  status_late: { en: 'Late', my: 'နောက်ကျ' },
  status_absent: { en: 'Absent', my: 'ပျက်ကွက်' },

  // Auth Gate
  authHeadline: {
    en: 'Attendance, leave, holidays, and MMK payroll in one place.',
    my: 'တက်ရောက်မှု၊ ခွင့်၊ ရုံးပိတ်ရက်နှင့် လစာစာရင်းအားလုံး တစ်နေရာတည်းမှာ။',
  },
  authBody: {
    en: 'Built for the 26th-to-25th New Sky payroll cycle. Staff check in, request leave or OT, verify monthly hours, and download A4 payslips directly from their phones.',
    my: 'New Sky ၏ ၂၆ ရက်မှ ၂၅ ရက် လစာစက်ဝိုင်းအတွက် စီမံထားပါသည်။ ဝန်ထမ်းများ ဖုန်းမှတစ်ဆင့် အလုပ်ဝင်/ထွက်၊ ခွင့်၊ OT တင်ခြင်းနှင့် လစာဖြတ်ပိုင်း ကြည့်ရှုနိုင်ပါသည်။',
  },
  authLoginTitle: { en: 'Sign in to your account', my: 'အကောင့်ဖြင့် ဝင်ရောက်ပါ' },
  authRegisterTitle: { en: 'Create staff account', my: 'ဝန်ထမ်းအကောင့် အသစ်ဖွင့်ရန်' },
  authLoginSub: {
    en: 'Use your company Gmail or registered email to access your portal.',
    my: 'ကုမ္ပဏီ Gmail သို့မဟုတ် မှတ်ပုံတင်ထားသော အီးမေးလ်ဖြင့် ဝင်ရောက်ပါ။',
  },
  authRegisterSub: {
    en: 'New accounts start as Staff and require Director or Admin approval.',
    my: 'အကောင့်အသစ်များသည် Staff အဖြစ် စတင်ပြီး Director / Admin ၏ အတည်ပြုချက် လိုအပ်ပါသည်။',
  },
  authGoogleBtn: { en: 'Sign in with Google', my: 'Google ဖြင့် ဝင်ရောက်ရန်' },
  authOrEmail: { en: 'or with email', my: 'သို့မဟုတ် အီးမေးလ်ဖြင့်' },
  authFullName: { en: 'Full Name', my: 'အမည်အပြည့်အစုံ' },
  authEmail: { en: 'Email / Gmail', my: 'အီးမေးလ် / Gmail' },
  authPassword: { en: 'Password', my: 'စကားဝှက်' },
  authSignInBtn: { en: 'Sign In', my: 'ဝင်ရောက်မည်' },
  authRegisterBtn: { en: 'Register Account', my: 'အကောင့်ဖွင့်မည်' },
  authNewStaff: { en: 'New staff member?', my: 'ဝန်ထမ်းအသစ်လား?' },
  authRegisterLink: { en: 'Register here', my: 'ဤနေရာတွင် စာရင်းသွင်းပါ' },
  authHaveAccount: { en: 'Already have an account?', my: 'အကောင့်ရှိပြီးသားလား?' },
  authSignInLink: { en: 'Sign in', my: 'ဝင်ရောက်ရန်' },
  approvalWaitingTitle: {
    en: 'Waiting for Director Approval',
    my: 'Director ၏ အတည်ပြုချက် စောင့်ဆိုင်းနေပါသည်',
  },
  approvalDeclinedTitle: { en: 'Account Access Declined', my: 'ဝင်ရောက်ခွင့် ငြင်းပယ်ခံရပါသည်' },
  approvalWaitingDesc: {
    en: 'Your account has been created and is waiting for the Managing Director to approve your access and assign your role.',
    my: 'သင့်အကောင့်ကို ဖွင့်ပြီးပါပြီ။ Managing Director မှ အတည်ပြုပြီး တာဝန်သတ်မှတ်ပေးသည်အထိ ခဏစောင့်ပေးပါ။',
  },
  approvalDeclinedDesc: {
    en: 'Your access request was declined by the Director. Please contact New Sky HR for assistance.',
    my: 'သင့်အကောင့်ကို Director မှ ပယ်ချထားပါသည်။ New Sky HR သို့ ဆက်သွယ်ပေးပါ။',
  },
  accountLabel: { en: 'Account', my: 'အကောင့်' },
  emailLabel: { en: 'Email', my: 'အီးမေးလ်' },
  statusLabel: { en: 'Status', my: 'အခြေအနေ' },
  requestedRoleLabel: { en: 'Requested Role', my: 'တောင်းဆိုထားသော ရာထူး' },
  inAppTip: {
    en: 'Opened inside a messaging app browser. For reliable Google Sign-In and home screen install, tap the menu (⋯) and choose Open in Chrome / Safari.',
    my: 'Viber / Messenger / Telegram ထဲမှ ဖွင့်ထားပါသည်။ Google ဖြင့် ဝင်ရောက်ရန်နှင့် ဖုန်းပေါ်တင်ရန် မီနူး (⋯) မှတစ်ဆင့် Chrome / Safari ဖြင့် ဖွင့်ပေးပါ။',
  },

  // Staff Portal
  greetingMorning: { en: 'Good morning', my: 'မင်္ဂလာနံနက်ခင်းပါ' },
  greetingAfternoon: { en: 'Good afternoon', my: 'မင်္ဂလာနေ့လယ်ခင်းပါ' },
  greetingEvening: { en: 'Good evening', my: 'မင်္ဂလာညနေခင်းပါ' },
  quickActions: { en: 'Quick Actions', my: 'အမြန်လုပ်ဆောင်ရန်' },
  myRecords: { en: 'My Records', my: 'ကျွန်ုပ်၏ မှတ်တမ်းများ' },
  checkIn: { en: 'Check In', my: 'အလုပ်ဝင်မည်' },
  checkOut: { en: 'Check Out', my: 'အလုပ်ဆင်းမည်' },
  shiftStart: { en: 'Shift starts 09:00 AM', my: 'အလုပ်ချိန် ၀၉:၀၀ နံနက်' },
  loggedAt: { en: 'Logged at', my: 'မှတ်တမ်းဝင်ချိန်' },
  logEndShift: { en: 'Log end of shift', my: 'အလုပ်ဆင်းချိန် မှတ်ရန်' },
  leaveRequest: { en: 'Leave Request', my: 'ခွင့်တိုင်ရန်' },
  leaveRequestSub: { en: 'Full / Half Day', my: 'တစ်ရက် / နေ့ဝက်' },
  otClaim: { en: 'OT Claim', my: 'အချိန်ပို (OT) တင်ရန်' },
  otClaimSub: { en: 'Overtime hours', my: 'OT နာရီတင်ရန်' },
  checkAttendanceTitle: { en: 'Check Attendance', my: 'Attendance စစ်ရန်' },
  checkAttendanceSub: {
    en: 'Monthly review, daily log & confirm',
    my: 'လစဉ်တက်ရောက်မှု စစ်ဆေးပြီး အတည်ပြုရန်',
  },
  checkPayslipTitle: { en: 'Check Payslip', my: 'Payslip စစ်ရန်' },
  checkPayslipSub: {
    en: 'View & print approved A4 payslips',
    my: 'အတည်ပြုပြီး လစာဖြတ်ပိုင်း ကြည့်ရှု/ပရင့်ထုတ်ရန်',
  },
  approvedCountLabel: { en: 'approved', my: 'စောင် အတည်ပြုပြီး' },
  noLinkedTitle: {
    en: 'No Employee Profile Linked to Your Gmail',
    my: 'သင့် Gmail နှင့် ချိတ်ဆက်ထားသော ဝန်ထမ်းစာရင်း မရှိသေးပါ',
  },
  noLinkedDesc: {
    en: 'Your signed-in email is not linked to an employee record yet. Please ask HR or the Director to link your profile under Employees.',
    my: 'HR သို့မဟုတ် Director ထံတွင် Employees စာရင်းထဲ၌ သင့် Gmail ကို ချိတ်ဆက်ပေးရန် အကြောင်းကြားပါ။',
  },
  monthlyReviewTitle: {
    en: 'Monthly Payroll Review',
    my: 'တစ်လစာ အလုပ်ချိန် စစ်ဆေးရန်',
  },
  monthlyReviewDesc: {
    en: 'Please verify your daily Check-In/Out, Leave, OT, and Gazette days for',
    my: 'အောက်ပါကာလအတွက် အလုပ်ဝင်/ထွက်၊ ခွင့်၊ OT နှင့် Gazette ရက်များကို စစ်ဆေးပေးပါ —',
  },
  iAgreeBtn: {
    en: 'I Agree — Correct',
    my: 'မှန်ကန်ကြောင်း အတည်ပြုပါသည်',
  },
  reportIssueBtn: { en: 'Report Issue', my: 'ပြင်ဆင်ရန် တင်ပြမည်' },
  reconfirmBannerTitle: {
    en: 'Records updated by HR — Please reconfirm this month',
    my: 'HR မှ ပြင်ဆင်ထားပါသည် — ကျေးဇူးပြု၍ ပြန်လည်အတည်ပြုပေးပါ',
  },
  agreedBannerTitle: { en: 'Confirmed & Agreed', my: 'မှန်ကန်ကြောင်း အတည်ပြုပြီးပါပြီ' },
  agreedBannerDesc: {
    en: 'synced directly to HR Monthly Payroll.',
    my: 'HR လစဉ်လစာစာရင်းနှင့် တိုက်ရိုက်ချိတ်ဆက်ပြီးပါပြီ။',
  },
  issueBannerTitle: { en: 'Issue Reported to HR', my: 'HR ထံ ပြင်ဆင်ရန် တင်ပြထားပါသည်' },
  workingDays: { en: 'Working Days', my: 'အလုပ်ရက်' },
  actualWorked: { en: 'Actual Worked', my: 'တကယ်ဆင်းရက်' },
  late123: { en: 'Late 1 / 2 / 3', my: 'နောက်ကျ ၁/၂/၃' },
  leaveWpl: { en: 'Leave / WPL', my: 'ခွင့် / လစာမဲ့' },
  approvedOt: { en: 'Approved OT', my: 'အတည်ပြု OT' },
  gazette2x: { en: 'Gazette (2x)', my: 'Gazette (၂ဆ)' },
  dailyLogTitle: { en: 'Daily Attendance Log', my: 'နေ့စဉ် တက်ရောက်မှု မှတ်တမ်း' },
  liveSynced: { en: 'Live synced with Admin', my: 'Admin နှင့် တိုက်ရိုက်ချိတ်ဆက်ထား' },
  colDate: { en: 'Date', my: 'ရက်စွဲ' },
  colCheckIn: { en: 'Check-In', my: 'ဝင်ချိန်' },
  colCheckOut: { en: 'Check-Out', my: 'ထွက်ချိန်' },
  colLateMin: { en: 'Late Min', my: 'နောက်ကျမိနစ်' },
  colStatus: { en: 'Status', my: 'အခြေအနေ' },
  colLeave: { en: 'Leave', my: 'ခွင့်' },
  colOt: { en: 'OT (hrs)', my: 'OT (နာရီ)' },
  colHoliday: { en: 'Holiday / Gazette', my: 'ရုံးပိတ်ရက် / Gazette' },
  myLeaveRequests: { en: 'My Leave Requests', my: 'ကျွန်ုပ်၏ ခွင့်တိုင်စာများ' },
  myOtClaims: { en: 'My OT Claims', my: 'ကျွန်ုပ်၏ OT တင်ပြချက်များ' },
  noLeavesYet: { en: 'No leave requests in', my: 'ခွင့်တိုင်စာ မရှိပါ —' },
  noOtYet: { en: 'No OT claims in', my: 'OT တင်ပြချက် မရှိပါ —' },
  noPayslipsTitle: { en: 'No Approved Payslips Yet', my: 'အတည်ပြုပြီး လစာဖြတ်ပိုင်း မရှိသေးပါ' },
  noPayslipsDesc: {
    en: 'Once the Director approves and locks a monthly payroll run, your A4 payslip will appear here ready to view and print.',
    my: 'Director မှ လစဉ်လစာစာရင်းကို အတည်ပြုပြီးပါက သင့် A4 လစာဖြတ်ပိုင်းကို ဤနေရာတွင် ကြည့်ရှုပရင့်ထုတ်နိုင်ပါမည်။',
  },
  viewPrintPayslip: { en: 'View & Print Payslip', my: 'လစာဖြတ်ပိုင်း ကြည့်/ပရင့်ထုတ်ရန်' },
  backToPayslipList: { en: '← Back to Payslip List', my: '← စာရင်းသို့ ပြန်သွားရန်' },
  printA4Pdf: { en: 'Print A4 / Save PDF', my: 'A4 ပရင့်ထုတ်မည် / PDF သိမ်းမည်' },

  // Forms
  leaveModalTitle: { en: 'Request Leave', my: 'ခွင့်တိုင်ရန်' },
  leaveModalSub: {
    en: 'Submit a Full Day or Half Day leave request to HR',
    my: 'တစ်ရက် သို့မဟုတ် နေ့ဝက် ခွင့်တိုင်စာ HR ထံ တင်သွင်းပါ',
  },
  durationLabel: { en: 'Duration', my: 'ကြာချိန်' },
  fullDay: { en: 'Full Day (1.0)', my: 'တစ်ရက်ပြည့် (1.0)' },
  halfAM: { en: '0.5 AM (Half Day)', my: 'နေ့ဝက် မနက်ပိုင်း (0.5 AM)' },
  halfPM: { en: '0.5 PM (Half Day)', my: 'နေ့ဝက် ညနေပိုင်း (0.5 PM)' },
  leaveTypeLabel: { en: 'Leave Type', my: 'ခွင့်အမျိုးအစား' },
  leaveCasual: { en: 'Casual Leave', my: 'ရှောင်တခင်ခွင့် (Casual)' },
  leaveMedical: { en: 'Medical Leave', my: 'ဆေးခွင့် (Medical)' },
  leaveWplOption: { en: 'WPL (Without Pay Leave)', my: 'လစာမဲ့ခွင့် (WPL)' },
  reasonLabel: { en: 'Reason', my: 'အကြောင်းအရင်း' },
  reasonPlaceholder: { en: 'Brief reason for leave', my: 'ခွင့်ယူရသည့် အကြောင်းအရင်း အကျဉ်း' },
  submitLeaveBtn: { en: 'Submit Leave', my: 'ခွင့်တင်မည်' },
  otModalTitle: { en: 'Submit OT Claim', my: 'အချိန်ပို (OT) တင်ရန်' },
  otModalSub: { en: 'Log overtime hours for HR approval', my: 'အချိန်ပိုနာရီများကို HR အတည်ပြုရန် တင်သွင်းပါ' },
  totalHoursLabel: { en: 'Total Hours', my: 'စုစုပေါင်း နာရီ' },
  startTimeLabel: { en: 'Start Time', my: 'စချိန်' },
  endTimeLabel: { en: 'End Time', my: 'ပြီးချိန်' },
  otReasonLabel: { en: 'Project / Reason', my: 'လုပ်ငန်း / အကြောင်းအရင်း' },
  otReasonPlaceholder: { en: 'e.g. Airport group arrival support', my: 'ဥပမာ - လေဆိပ်ဧည့်ကြို အချိန်ပို' },
  submitOtBtn: { en: 'Submit OT Claim', my: 'OT တင်သွင်းမည်' },
  issueModalTitle: {
    en: 'Report Issue / Request Correction',
    my: 'အမှားပြင်ဆင်ရန် တင်ပြမည်',
  },
  issueModalSub: {
    en: 'Describe any attendance, leave, OT, or holiday discrepancy',
    my: 'တက်ရောက်မှု၊ ခွင့်၊ OT သို့မဟုတ် ရုံးပိတ်ရက် ကွဲလွဲချက်ကို ရေးသားပါ',
  },
  detailsLabel: { en: 'Details', my: 'အသေးစိတ်' },
  issuePlaceholder: {
    en: 'Example: Dec 12 OT should be 3 hours, or Dec 18 Check-In was 08:55 AM.',
    my: 'ဥပမာ - ဒီဇင်ဘာ ၁၂ ရက် OT ၃ နာရီ ဖြစ်သင့်ပါသည်။',
  },
  sendCorrectionBtn: { en: 'Send Correction Request', my: 'ပြင်ဆင်ချက် ပေးပို့မည်' },

  // Admin Quick Action Toolbar & Dashboard
  addEmployeeImport: { en: '+ Add Employee / Import', my: '+ ဝန်ထမ်းထည့်ရန် / Import' },
  addCheckInOut: { en: '+ Add Check-In/Out Entry', my: '+ အလုပ်ဝင်/ထွက် ထည့်ရန်' },
  logLeave: { en: '+ Log Leave', my: '+ ခွင့်မှတ်တမ်းထည့်ရန်' },
  addOtEntry: { en: '+ Add OT Entry', my: '+ OT မှတ်တမ်းထည့်ရန်' },
  initRosterTitle: {
    en: 'Initialize New Sky Company Roster',
    my: 'New Sky ဝန်ထမ်းစာရင်း စတင်ထည့်သွင်းရန်',
  },
  initRosterDesc: {
    en: 'Your Firestore database is ready. Load 8 realistic Myanmar staff profiles and gazetted holidays in one click, or add employees manually.',
    my: 'Firestore အဆင်သင့်ဖြစ်ပါပြီ။ မြန်မာဝန်ထမ်း နမူနာ ၈ ဦးနှင့် ရုံးပိတ်ရက်များကို ခလုတ်တစ်ချက်နှိပ်၍ ထည့်သွင်းနိုင်ပါသည်။',
  },
  loadSampleStaff: { en: 'Load 8 Sample Myanmar Staff', my: 'နမူနာ ဝန်ထမ်း ၈ ဦး ထည့်မည်' },
  loadingBtn: { en: 'Loading...', my: 'ထည့်သွင်းနေပါသည်...' },
  totalPayroll: { en: 'Total Payroll', my: 'စုစုပေါင်း လစာ' },
  mmkNetPayout: { en: 'MMK net payout', my: 'MMK အသားတင် ပေးချေငွေ' },
  bankTotal: { en: 'Bank / MSISDN Total', my: 'ဘဏ် / MSISDN စုစုပေါင်း' },
  roundedNearest100: { en: 'Rounded to nearest 100 MMK', my: '၁၀၀ ကျပ် အနီးစပ်ဆုံး ဖြတ်တောက်ပြီး' },
  cashTotal: { en: 'Cash Total', my: 'ငွေသား စုစုပေါင်း' },
  mmkHandPayout: { en: 'MMK hand payout', my: 'လက်ငင်း ငွေသားပေးချေငွေ' },
  activeStaff: { en: 'Active Staff', my: 'လုပ်ငန်းခွင်ရှိ ဝန်ထမ်း' },
  otCost: { en: 'OT Cost', my: 'OT စရိတ်' },
  gazetteCost: { en: 'Gazette / PH Cost (2x)', my: 'Gazette / PH စရိတ် (၂ဆ)' },
  totalDeductions: { en: 'Total Deductions (Late + WPL)', my: 'စုစုပေါင်း နုတ်ငွေ (နောက်ကျ + WPL)' },
  deptBreakdownTitle: {
    en: 'Department Payroll Breakdown',
    my: 'ဌာနအလိုက် လစာခွဲဝေမှု',
  },
  deptBreakdownSub: {
    en: 'Net MMK salary allocation by department for',
    my: 'ဌာနအလိုက် အသားတင် လစာ (MMK) —',
  },
  openFullPayroll: { en: 'Open Full Payroll →', my: 'လစာစာရင်း အပြည့်အစုံ →' },
  emptyChartMsg: {
    en: 'Add employees to view the department payroll chart.',
    my: 'ဌာနအလိုက် ဂရပ်ကို ကြည့်ရန် ဝန်ထမ်းများ ထည့်သွင်းပါ။',
  },

  // Payroll View
  workflowLabel: { en: 'Workflow:', my: 'လုပ်ငန်းအဆင့်:' },
  totalNetLabel: { en: 'Total Net:', my: 'စုစုပေါင်း အသားတင်:' },
  saveDraft: { en: 'Save Draft', my: 'မူကြမ်းသိမ်းမည်' },
  submitForApproval: { en: 'Submit for Approval', my: 'အတည်ပြုရန် တင်မည်' },
  approveLockPayroll: { en: 'Approve & Lock Payroll', my: 'အတည်ပြုပြီး ပိတ်မည်' },
  noEmployeesPayroll: {
    en: 'Add employees to generate monthly payroll.',
    my: 'လစဉ်လစာစာရင်း တွက်ချက်ရန် ဝန်ထမ်းများ ထည့်သွင်းပါ။',
  },
  totalsLabel: { en: 'Totals', my: 'စုစုပေါင်း' },
  staffUnit: { en: 'staff', my: 'ဦး' },
  preparedBy: { en: 'Prepared By', my: 'ပြင်ဆင်သူ' },
  checkedBy: { en: 'Checked By', my: 'စစ်ဆေးသူ' },
  approvedBy: { en: 'Approved By', my: 'အတည်ပြုသူ' },
  asstHrMgr: { en: 'Assistant HR Manager', my: 'Assistant HR Manager' },
  directorRole: { en: 'Director', my: 'Director' },
  managingDirectorRole: { en: 'Managing Director', my: 'Managing Director' },

  // Payroll table headers
  thEmployee: { en: 'Employee', my: 'ဝန်ထမ်း' },
  thBasic: { en: 'Basic', my: 'အခြေခံ' },
  thDaily: { en: 'Daily', my: 'နေ့စားနှုန်း' },
  thWorked: { en: 'Worked', my: 'ဆင်းရက်' },
  thOtPay: { en: 'OT (h / Pay)', my: 'OT (နာရီ/ငွေ)' },
  thGazettePay: { en: 'Gazette (d / Pay)', my: 'Gazette (ရက်/ငွေ)' },
  thTravel: { en: 'Travel', my: 'ခရီးစရိတ်' },
  thAttAllow: { en: 'Att Allow.', my: 'တက်ရောက်ဆုကြေး' },
  thLate: { en: 'Late (1/2/3)', my: 'နောက်ကျ (၁/၂/၃)' },
  thWpl: { en: 'WPL', my: 'လစာမဲ့' },
  thDeduct: { en: 'Deduct', my: 'နုတ်ငွေ' },
  thNet: { en: 'Net (MMK)', my: 'အသားတင် (MMK)' },
  thStaffConfirm: { en: 'Staff Confirm', my: 'ဝန်ထမ်းအတည်ပြု' },

  // PWA Install Modal
  pwaTitle: { en: 'Install New Sky HR', my: 'New Sky HR ကို ဖုန်းပေါ်တင်ရန်' },
  pwaSubIOS: { en: 'iPhone / iPad (Safari) — 3 Easy Steps', my: 'iPhone / iPad (Safari) — အဆင့် ၃ ဆင့်' },
  pwaSubAndroid: { en: 'Android (Chrome) — 3 Easy Steps', my: 'Android (Chrome) — အဆင့် ၃ ဆင့်' },
  pwaInAppWarn: {
    en: 'Opened inside Viber / Messenger / Telegram. Please open in',
    my: 'Viber / Messenger / Telegram ထဲကနေ ဖွင့်ထားပါတယ်။ အောက်ပါအဆင့်တွေလုပ်ဖို့',
  },
  pwaInAppWarnEnd: {
    en: 'first to install the app shortcut.',
    my: 'browser ဖြင့် အရင်ဖွင့်ပေးပါ။',
  },
  pwaIos1: {
    en: '1. Tap the Share (↑) button at the bottom center',
    my: '၁။ အောက်ခြေအလယ်က Share (↑) ခလုပ်ကိုနှိပ်ပါ',
  },
  pwaIos2: {
    en: "2. Scroll down and tap 'Add to Home Screen'",
    my: "၂။ အောက်ကိုဆွဲချပြီး 'Add to Home Screen' ကိုနှိပ်ပါ",
  },
  pwaIos3: {
    en: "3. Tap 'Add' at the top right corner",
    my: "၃။ ညာဘက်အပေါ်က 'Add' ကိုနှိပ်ပါ",
  },
  pwaAnd1: {
    en: '1. Tap the three dots (⋮) menu at the top right',
    my: '၁။ ညာဘက်အပေါ်ထောင့်က အစက် ၃ စက် (⋮) ကိုနှိပ်ပါ',
  },
  pwaAnd2: {
    en: "2. Tap 'Add to Home screen' (or 'Install app')",
    my: "၂။ 'Add to Home screen' (သို့မဟုတ် 'Install app') ကိုနှိပ်ပါ",
  },
  pwaAnd3: {
    en: "3. Tap 'Add / Install' to add the shortcut icon",
    my: "၃။ 'Add / Install' ကိုနှိပ်ပါ",
  },

  // Employees & Admin Views
  empSearchPlaceholder: {
    en: 'Search name, email, department...',
    my: 'အမည်၊ အီးမေးလ်၊ ဌာန ရှာဖွေရန်...',
  },
  allStatuses: { en: 'All Statuses', my: 'အခြေအနေအားလုံး' },
  importCsvExcel: { en: 'Import CSV/Excel', my: 'CSV/Excel သွင်းမည်' },
  addEmployeeBtn: { en: 'Add Employee', my: 'ဝန်ထမ်းအသစ်ထည့်မည်' },
  editEmployeeTitle: { en: 'Edit Employee', my: 'ဝန်ထမ်းအချက်အလက် ပြင်ရန်' },
  roleDeptCol: { en: 'Role / Dept', my: 'ရာထူး / ဌာန' },
  basicSalaryCol: { en: 'Basic Salary', my: 'အခြေခံလစာ' },
  allowancesCol: { en: 'Allowances', my: 'ထောက်ပံ့ကြေးများ' },
  payoutKycCol: { en: 'Payout / KYC', my: 'ပေးချေမှု / မှတ်ပုံတင်' },
  actionsCol: { en: 'Actions', my: 'လုပ်ဆောင်ချက်' },
  noEmpMatch: { en: 'No employees match your filter.', my: 'ကိုက်ညီသော ဝန်ထမ်း မရှိပါ။' },
  deleteBtn: { en: 'Delete', my: 'ဖျက်မည်' },
  saveChangesBtn: { en: 'Save Changes', my: 'ပြင်ဆင်ချက် သိမ်းမည်' },
  createEmployeeBtn: { en: 'Create Employee', my: 'ဝန်ထမ်းအသစ် ဖန်တီးမည်' },

  // Check-In/Out, Matrix, Leave & OT Admin
  clockEntriesNote: {
    en: 'clock-in/out entries in this cycle. Late tiers calculate after 09:00 AM.',
    my: 'ခု ဤလစာစက်ဝိုင်းတွင် ရှိပါသည်။ ၀၉:၀၀ နံနက်နောက်ပိုင်း နောက်ကျကြေး တွက်ပါသည်။',
  },
  addCheckInOutBtn: { en: 'Add Check-In/Out', my: 'အလုပ်ဝင်/ထွက် ထည့်မည်' },
  sourceCol: { en: 'Source', my: 'မှတ်တမ်းအရင်းအမြစ်' },
  onTime: { en: 'On time', my: 'အချိန်မှန်' },
  matrixHint: {
    en: 'Click any cell to edit status (P, H, WPL, Casual, Medical, Absent, Off) or Gazette override.',
    my: 'အခြေအနေ (P, H, WPL, Casual, Medical, Absent, Off) ပြင်ရန် အကွက်ကို နှိပ်ပါ။',
  },
  leaveCountNote: { en: 'leave record(s) in this cycle.', my: 'ခု ခွင့်မှတ်တမ်းရှိပါသည်။' },
  otCountNote: { en: 'OT claim(s) in this cycle.', my: 'ခု OT တင်ပြချက်ရှိပါသည်။' },
  typeDurationCol: { en: 'Type / Duration', my: 'အမျိုးအစား / ကြာချိန်' },
  timeCol: { en: 'Time', my: 'အချိန်' },
  hoursCol: { en: 'Hours', my: 'နာရီ' },
  approveBtn: { en: 'Approve', my: 'အတည်ပြုမည်' },
  rejectBtn: { en: 'Reject', my: 'ပယ်ချမည်' },
  editBtn: { en: 'Edit', my: 'ပြင်ရန်' },

  // Holidays View
  gazetteTitle: {
    en: 'Gazetted Days & Google Calendar Auto-Sync',
    my: 'Gazette ရုံးပိတ်ရက်နှင့် Google Calendar ချိတ်ဆက်မှု',
  },
  calendarIdBtn: { en: 'Calendar ID', my: 'Calendar ID' },
  syncCalendarBtn: {
    en: 'Connect & Sync Google Calendar',
    my: 'Google Calendar ချိတ်ဆက်ပြီး Sync လုပ်မည်',
  },
  syncingBtn: { en: 'Syncing...', my: 'ချိတ်ဆက်နေပါသည်...' },
  addHolidayManualBtn: { en: 'Add Holiday Manually', my: 'ရုံးပိတ်ရက် ကိုယ်တိုင်ထည့်မည်' },
  holidayTitleCol: { en: 'Holiday Title', my: 'ရုံးပိတ်ရက် အမည်' },
  typeCol: { en: 'Type', my: 'အမျိုးအစား' },
  payRateCol: { en: 'Pay Rate', my: 'လစာနှုန်း' },
  gazettedPh: { en: 'Gazetted (PH)', my: 'Gazette (PH)' },
  companyHoliday: { en: 'Company Holiday', my: 'ရုံးပိတ်ရက်' },

  // Payslips & Bank/Cash
  selectEmployeeLabel: { en: 'Select Employee:', my: 'ဝန်ထမ်း ရွေးချယ်ရန်:' },
  allEmployeesBulk: { en: 'All Employees — Bulk Print', my: 'ဝန်ထမ်းအားလုံး — အားလုံးပရင့်ထုတ်ရန်' },
  bulkPrintBtn: { en: 'Bulk Print A4 Payslips', my: 'A4 လစာဖြတ်ပိုင်းအားလုံး ပရင့်ထုတ်မည်' },
  printSinglePayslip: { en: 'Print A4 Payslip / PDF', my: 'A4 လစာဖြတ်ပိုင်း ပရင့်ထုတ်မည်' },
  earningsTitle: { en: 'Earnings & Allowances (MMK)', my: 'ဝင်ငွေနှင့် ထောက်ပံ့ကြေးများ (MMK)' },
  deductionsTitle: { en: 'Deductions (MMK)', my: 'နုတ်ငွေများ (MMK)' },
  netPayTitle: { en: 'Net Pay (MMK)', my: 'အသားတင် လစာ (MMK)' },
  bankTab: { en: 'Bank / MSISDN', my: 'ဘဏ် / MSISDN' },
  cashTab: { en: 'Cash Payout', my: 'ငွေသားပေးချေမှု' },
  downloadBankCsv: { en: 'Download Bank CSV', my: 'ဘဏ် CSV ဒေါင်းလုပ်' },
  printSheet: { en: 'Print Sheet', my: 'စာရင်း ပရင့်ထုတ်မည်' },

  // EOM & Users & QR
  eomTitle: {
    en: 'Employee of the Month Evaluation',
    my: 'တစ်လတာ ထူးချွန်ဝန်ထမ်း အကဲဖြတ်ချက်',
  },
  eomSub: {
    en: 'Scored out of 100 (25 points each across four criteria)',
    my: 'အမှတ် ၁၀၀ ဖြင့် အကဲဖြတ်သည် (အချက် ၄ ချက် × ၂၅ မှတ်)',
  },
  printReport: { en: 'Print Report', my: 'အစီရင်ခံစာ ပရင့်' },
  evaluateEmployee: { en: 'Evaluate Employee', my: 'ဝန်ထမ်း အကဲဖြတ်မည်' },
  userMgmtTitle: {
    en: 'User Management (Director Approval Gate)',
    my: 'အသုံးပြုသူ စီမံခန့်ခွဲမှု (Director အတည်ပြုရန်)',
  },
  userMgmtSub: {
    en: 'Approve or reject newly registered accounts, assign roles, and link Gmail profiles to employee records.',
    my: 'အကောင့်အသစ်များကို အတည်ပြု/ပယ်ချရန်၊ ရာထူးသတ်မှတ်ရန်နှင့် ဝန်ထမ်းစာရင်းနှင့် ချိတ်ဆက်ရန်။',
  },
  userCol: { en: 'User', my: 'အသုံးပြုသူ' },
  roleCol: { en: 'Role', my: 'ရာထူး' },
  linkedEmployeeCol: { en: 'Linked Employee', my: 'ချိတ်ဆက်ထားသော ဝန်ထမ်း' },
  qrUrlLabel: { en: 'Web App URL for Staff QR Code', my: 'ဝန်ထမ်း QR ကုဒ်အတွက် Web App လင့်ခ်' },
  copyLink: { en: 'Copy Link', my: 'လင့်ခ် ကူးမည်' },
  copiedLabel: { en: 'Copied!', my: 'ကူးပြီးပါပြီ!' },
  shareLink: { en: 'Share Link', my: 'မျှဝေမည်' },
  openLink: { en: 'Open Link', my: 'လင့်ခ် ဖွင့်မည်' },
  downloadPng: { en: 'Download QR PNG', my: 'QR ပုံ ဒေါင်းလုပ်' },
  downloadPoster: { en: 'Save Poster Image', my: 'ပိုစတာပုံ သိမ်းမည်' },
  printQrPoster: { en: 'Print A4 Poster', my: 'A4 ပိုစတာ ပရင့်' },
  useLiveVercelLink: { en: 'Use Live Vercel Link', my: 'Vercel လင့်ခ် ပြန်သုံးမည်' },
  qrReadyBadge: { en: 'Ready to share & scan', my: 'စကန်ဖတ်/မျှဝေရန် အဆင်သင့်' },
  qrInvalidWarn: {
    en: 'Please enter a valid web address (e.g. https://new-sky-hr-payroll.vercel.app).',
    my: 'မှန်ကန်သော Web လင့်ခ် ထည့်ပါ (ဥပမာ - https://new-sky-hr-payroll.vercel.app)။',
  },
  qrPreviewWarn: {
    en: 'This looks like a local or preview link and may not open on staff phones. Tap "Use Live Vercel Link" below before sharing or printing.',
    my: 'ဤလင့်ခ်သည် preview / local လင့်ခ်ဖြစ်သောကြောင့် ဝန်ထမ်းဖုန်းများတွင် ဖွင့်မရနိုင်ပါ။ အောက်က "Vercel လင့်ခ် ပြန်သုံးမည်" ကို နှိပ်ပါ။',
  },
  qrPosterTitle: { en: 'New Sky HR & Payroll App', my: 'New Sky HR & Payroll အက်ပ်' },
  qrPosterSub: {
    en: 'Scan with your phone camera to check in, request leave or OT, confirm monthly hours, and view payslips.',
    my: 'အလုပ်ဝင်/ထွက်၊ ခွင့်/OT တင်ရန်၊ လစဉ်အလုပ်ချိန်စစ်ရန်နှင့် လစာဖြတ်ပိုင်းကြည့်ရန် ဖုန်းကင်မရာဖြင့် စကန်ဖတ်ပါ။',
  },
  qrStep1Title: { en: '1. Scan QR', my: '၁။ QR စကန်ဖတ်ပါ' },
  qrStep1Desc: {
    en: 'Open with iPhone or Android camera',
    my: 'iPhone သို့မဟုတ် Android ကင်မရာဖြင့် ဖွင့်ပါ',
  },
  qrStep2Title: { en: '2. Sign In', my: '၂။ အကောင့်ဝင်ပါ' },
  qrStep2Desc: { en: 'Use your company Gmail account', my: 'Gmail အကောင့်ဖြင့် ဝင်ရောက်ပါ' },
  qrStep3Title: { en: '3. Install App', my: '၃။ ဖုန်းပေါ်တင်ပါ' },
  qrStep3Desc: {
    en: 'Tap "Install App" to add Home Screen icon',
    my: '"ဖုန်းပေါ်တင်ရန်" ကိုနှိပ်ပြီး Home Screen ထည့်ပါ',
  },
  qrMessageTitle: {
    en: 'Ready-to-Send Staff Message (Viber / Telegram / Messenger)',
    my: 'ဝန်ထမ်း Group သို့ ပို့ရန် အသင့်စာသား (Viber / Telegram / Messenger)',
  },
  copyMessage: { en: 'Copy Message', my: 'စာသား ကူးမည်' },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS;

interface LanguageContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  t: (key: TranslationKey) => string;
  tStatus: (status: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLang(): Language {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'my') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'en';
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(readInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage access issues
    }
  }, [lang]);

  const value = useMemo<LanguageContextValue>(() => {
    const t = (key: TranslationKey): string => TRANSLATIONS[key][lang];
    const tStatus = (status: string): string => {
      const normalized = status.replace(/\s+/g, '_');
      const mapKey = `status_${normalized}` as TranslationKey;
      if (mapKey in TRANSLATIONS) {
        return TRANSLATIONS[mapKey][lang];
      }
      return status.replace(/_/g, ' ');
    };
    return {
      lang,
      setLang: setLangState,
      t,
      tStatus,
    };
  }, [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
