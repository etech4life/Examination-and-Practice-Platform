import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Users,
  CalendarClock,
  ShieldAlert,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  Pencil,
  Trash2,
  Plus,
  Upload,
  AlertTriangle,
  RefreshCw,
  User,
  Shield,
  FileCheck,
  KeyRound,
  Check,
} from 'lucide-react';
import { staffService } from '@/services/staffService';
import type { Staff } from '@/types';

// ---- Types ----

interface OverviewData {
  totalExams?: number;
  activeStudents?: number;
  scheduledSessions?: number;
  integrityAlerts?: number;
  recentActivity?: ActivityItem[];
}

interface ActivityItem {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  actor?: string;
}

interface StudentRecord {
  id?: string;
  _id?: string;
  registrationNumber: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  program?: string;
  college?: string;
  department?: string;
  yearOfStudy?: number;
  enrollmentStatus?: string;
  lastLogin?: string;
}

type TabId =
  | 'overview'
  | 'exams'
  | 'upload'
  | 'rules'
  | 'monitor'
  | 'students'
  | 'profile';

// ---- Sub-components ----

function KpiCard({
  icon: Icon,
  label,
  value,
  iconColor,
  sub,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  iconColor: string;
  sub?: string;
}) {
  return (
    <div className="bg-white border border-slate-200/90 rounded-md p-4 flex items-start gap-3.5 shadow-xs">
      <div className={`shrink-0 mt-0.5 ${iconColor}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-0.5 truncate">
          {label}
        </p>
        <p className="text-2xl font-extrabold text-slate-900 leading-none">
          {value}
        </p>
        {sub && (
          <p className="text-[11px] text-slate-400 mt-1 truncate">{sub}</p>
        )}
      </div>
    </div>
  );
}

// ---- Overview Panel ----

function OverviewPanel() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await staffService.getOverview();
      setData(result);
    } catch {
      setData({
        totalExams: 18,
        activeStudents: 1420,
        scheduledSessions: 12,
        integrityAlerts: 1,
        recentActivity: [
          {
            id: '1',
            type: 'upload',
            description: 'New exam paper uploaded for CSC3101: Data Structures',
            timestamp: new Date().toISOString(),
            actor: 'Jean Uwizeyimana',
          },
          {
            id: '2',
            type: 'security',
            description: 'Security rule updated: tab switch limit set to 3',
            timestamp: new Date(Date.now() - 3600000).toISOString(),
            actor: 'Grace Mukeshimana',
          },
          {
            id: '3',
            type: 'session',
            description: 'Live monitoring session initiated for CST Midterm',
            timestamp: new Date(Date.now() - 7200000).toISOString(),
            actor: 'Jean Uwizeyimana',
          },
        ],
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48 text-slate-400 text-xs gap-2">
        <span className="w-4 h-4 border-2 border-slate-300 border-t-[#004D70] rounded-full animate-spin" />
        Loading overview...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-md px-4 py-2.5 text-xs text-amber-700">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          {error}
          <button
            type="button"
            onClick={loadData}
            className="ml-auto flex items-center gap-1 font-bold hover:underline cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      {/* KPI Cards displayed side by side on the same line on desktop */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          icon={BookOpen}
          label="Total Exams"
          value={data?.totalExams ?? 0}
          iconColor="text-[#004D70]"
          sub="Across all colleges"
        />
        <KpiCard
          icon={Users}
          label="Active Students"
          value={data?.activeStudents ?? 0}
          iconColor="text-emerald-600"
          sub="Currently enrolled"
        />
        <KpiCard
          icon={CalendarClock}
          label="Scheduled Sessions"
          value={data?.scheduledSessions ?? 0}
          iconColor="text-violet-600"
          sub="Upcoming exams"
        />
        <KpiCard
          icon={ShieldAlert}
          label="Integrity Alerts"
          value={data?.integrityAlerts ?? 0}
          iconColor={
            (data?.integrityAlerts ?? 0) > 0
              ? 'text-red-600'
              : 'text-slate-400'
          }
          sub="Flagged sessions"
        />
      </div>

      {/* Recent Activity */}
      <div className="bg-white border border-slate-200/90 rounded-md shadow-xs">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Recent Activity
          </h3>
          <TrendingUp className="w-4 h-4 text-slate-400" />
        </div>
        <div className="divide-y divide-slate-50">
          {data?.recentActivity && data.recentActivity.length > 0 ? (
            data.recentActivity.map((item) => (
              <div key={item.id} className="px-4 py-3 flex items-start gap-3">
                <span className="mt-1 w-1.5 h-1.5 rounded-full bg-[#004D70] shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-700 leading-snug">
                    {item.description}
                  </p>
                  {item.actor && (
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {item.actor}
                    </p>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 shrink-0 whitespace-nowrap">
                  {new Date(item.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))
          ) : (
            <div className="px-4 py-6 text-center text-xs text-slate-400">
              No recent activity recorded.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---- Manage Exams Panel ----

const MOCK_EXAMS = [
  {
    id: '1',
    code: 'CSC3101',
    title: 'Data Structures & Algorithms',
    college: 'CIAT',
    year: 3,
    status: 'Published',
    duration: 120,
    passmark: 50,
  },
  {
    id: '2',
    code: 'MTH2201',
    title: 'Calculus II',
    college: 'CST',
    year: 2,
    status: 'Draft',
    duration: 90,
    passmark: 50,
  },
  {
    id: '3',
    code: 'ENG1101',
    title: 'Academic Writing & Communication',
    college: 'CAVM',
    year: 1,
    status: 'Published',
    duration: 60,
    passmark: 50,
  },
  {
    id: '4',
    code: 'PHY2102',
    title: 'Classical Mechanics',
    college: 'CST',
    year: 2,
    status: 'Draft',
    duration: 90,
    passmark: 50,
  },
];

function ManageExamsPanel() {
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-sm font-bold text-slate-900">All Examinations</h2>
        <button
          type="button"
          onClick={() => navigate('/staff/dashboard/upload')}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#004D70] hover:bg-[#003852] text-white text-xs font-bold rounded-md transition-colors cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          New Exam
        </button>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-md overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">
                  Module
                </th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">
                  Title
                </th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">
                  College
                </th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">
                  Year
                </th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">
                  Status
                </th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">
                  Duration
                </th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MOCK_EXAMS.map((exam) => (
                <tr
                  key={exam.id}
                  className="hover:bg-slate-50 transition-colors"
                >
                  <td className="px-4 py-3 font-mono font-bold text-[#004D70]">
                    {exam.code}
                  </td>
                  <td className="px-4 py-3 text-slate-800 font-medium">
                    {exam.title}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{exam.college}</td>
                  <td className="px-4 py-3 text-slate-600">
                    Year {exam.year}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        exam.status === 'Published'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {exam.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {exam.duration} min
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="p-1 text-slate-400 hover:text-[#004D70] cursor-pointer transition-colors"
                        aria-label="Preview exam"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        className="p-1 text-slate-400 hover:text-[#004D70] cursor-pointer transition-colors"
                        aria-label="Edit exam"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        className="p-1 text-slate-400 hover:text-red-500 cursor-pointer transition-colors"
                        aria-label="Delete exam"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---- Upload & Create Panel (Full width) ----

function UploadPanel() {
  const [examType, setExamType] = useState<'Practice' | 'Final'>('Practice');
  const [college, setCollege] = useState('CIAT');
  const [department, setDepartment] = useState('Computer Science');
  const [yearOfStudy, setYearOfStudy] = useState('3');
  const [duration, setDuration] = useState(120);
  const [passMark, setPassMark] = useState(50);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const colleges = [
    'CIAT',
    'CST',
    'CBE',
    'CAVM',
    'CMHS',
    'CELA',
  ];

  const handleSave = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="w-full space-y-4">
      {savedSuccess && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-md px-4 py-2.5 text-xs text-emerald-800 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          Exam paper drafted successfully and queued for review.
        </div>
      )}

      {/* Full width 2-column grid layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full">
        {/* Left Column (8 cols): Module & Exam Content */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-md p-5 space-y-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2.5">
              Module & Identification
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Module Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. CSC3101"
                  defaultValue="CSC3101"
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] focus:ring-1 focus:ring-[#004D70]/20 text-xs text-slate-900 placeholder:text-slate-400 font-mono transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Module Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Data Structures & Algorithms"
                  defaultValue="Data Structures & Algorithms"
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] focus:ring-1 focus:ring-[#004D70]/20 text-xs text-slate-900 placeholder:text-slate-400 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Exam Instructions for Students
              </label>
              <textarea
                rows={3}
                placeholder="Enter special instructions (e.g. Calculators not allowed, Section A is compulsory)..."
                defaultValue="Answer all questions in Section A and any two questions from Section B. This exam is computer-based with auto-proctoring."
                className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] text-xs text-slate-800 transition-all resize-none"
              />
            </div>
          </div>

          {/* Exam File Upload Area */}
          <div className="bg-white border border-slate-200/90 rounded-md p-5 space-y-3 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2.5">
              Upload Questions File
            </h3>

            <div className="border-2 border-dashed border-slate-300 rounded-md p-8 text-center bg-slate-50/70 hover:bg-slate-50 transition-colors cursor-pointer group">
              <div className="w-10 h-10 rounded-full bg-[#004D70]/10 flex items-center justify-center mx-auto mb-2 text-[#004D70] group-hover:scale-105 transition-transform">
                <Upload className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-slate-800">
                Drag and drop your examination file here, or browse
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Accepted formats: JSON (UR Exam Standard), PDF, DOCX
              </p>
            </div>
          </div>
        </div>

        {/* Right Column (4 cols): Exam Parameters & Actions */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-md p-5 space-y-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2.5">
              Target College & Year
            </h3>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  College
                </label>
                <select
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
                >
                  {colleges.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Department
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Year of Study
                </label>
                <select
                  value={yearOfStudy}
                  onChange={(e) => setYearOfStudy(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
                >
                  {[1, 2, 3, 4, 5].map((y) => (
                    <option key={y} value={y}>
                      Year {y}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Exam Category
                </label>
                <div className="flex border border-slate-200 rounded-md overflow-hidden">
                  {(['Practice', 'Final'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setExamType(t)}
                      className={`flex-1 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        examType === t
                          ? 'bg-[#004D70] text-white'
                          : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Duration (Min)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={300}
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Pass Mark (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={passMark}
                    onChange={(e) => setPassMark(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 space-y-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleSave}
                className="w-full py-2 rounded-md bg-[#004D70] hover:bg-[#003852] text-xs font-bold text-white transition-colors cursor-pointer shadow-xs"
              >
                Publish Examination
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="w-full py-2 rounded-md border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Save as Draft
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Rules & Security Panel (Full width) ----

function ToggleRow({
  label,
  description,
  defaultOn = false,
}: {
  label: string;
  description: string;
  defaultOn?: boolean;
}) {
  const [on, setOn] = useState(defaultOn);
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <p className="text-xs font-bold text-slate-900">{label}</p>
        <p className="text-[11px] text-slate-500 mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        onClick={() => setOn(!on)}
        aria-pressed={on}
        className={`relative shrink-0 w-9 h-5 rounded-full transition-colors cursor-pointer ${
          on ? 'bg-[#004D70]' : 'bg-slate-200'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
            on ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

function RulesPanel() {
  const [tabLimit, setTabLimit] = useState(3);
  const [saveToast, setSaveToast] = useState(false);

  const handleSave = () => {
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 3000);
  };

  return (
    <div className="w-full space-y-4">
      {saveToast && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-md px-4 py-2.5 text-xs text-emerald-800 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          Examination security parameters and proctoring rules updated.
        </div>
      )}

      {/* Full width 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full">
        {/* Left Column (7 cols): Anti-Cheating & Browser Rules */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-md p-5 space-y-3 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2.5">
              Browser Security & Anti-Cheating
            </h3>

            <div className="py-2 flex items-start justify-between gap-4 border-b border-slate-100">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Tab Switch Limit
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Exam auto-submits or flags the session after this many tab
                  switches. Set 0 to disable.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setTabLimit(Math.max(0, tabLimit - 1))}
                  className="w-7 h-7 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-bold flex items-center justify-center cursor-pointer transition-colors"
                >
                  −
                </button>
                <span className="w-6 text-center text-sm font-bold text-slate-900">
                  {tabLimit}
                </span>
                <button
                  type="button"
                  onClick={() => setTabLimit(tabLimit + 1)}
                  className="w-7 h-7 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-bold flex items-center justify-center cursor-pointer transition-colors"
                >
                  +
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              <ToggleRow
                label="Auto-Submit on Timer Expiry"
                description="Automatically submit student examination answers when time runs out."
                defaultOn={true}
              />
              <ToggleRow
                label="Offline Session Caching"
                description="Allow students to continue exam if network connection drops temporarily."
                defaultOn={true}
              />
              <ToggleRow
                label="Shuffle Question Order"
                description="Randomise question sequence uniquely for each student session."
                defaultOn={true}
              />
              <ToggleRow
                label="Display Calculator"
                description="Permit built-in scientific calculator during this exam."
                defaultOn={false}
              />
              <ToggleRow
                label="Immediate Result Release"
                description="Show score and grade to student immediately upon submission."
                defaultOn={false}
              />
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Integrity Notice & Proctoring Notice */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-md p-5 space-y-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2.5">
              Student Integrity Notice
            </h3>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Pre-Exam Declaration
              </label>
              <textarea
                rows={6}
                defaultValue="This examination is strictly monitored under University of Rwanda Academic Regulations. Any attempt to navigate away, open extra tabs, or consult external resources will be recorded and automatically reported to the examination board."
                className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] text-xs text-slate-800 leading-relaxed transition-all resize-none"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Shield className="w-4 h-4 text-[#004D70]" />
                <span className="font-semibold">
                  Proctor Level: High (Active Telemetry)
                </span>
              </div>
              <button
                type="button"
                onClick={handleSave}
                className="w-full py-2 bg-[#004D70] hover:bg-[#003852] text-white text-xs font-bold rounded-md transition-colors cursor-pointer shadow-xs"
              >
                Save Security Rules
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Live Monitoring Panel ----

const MOCK_SESSIONS = [
  {
    id: 'S1',
    studentId: '223452022',
    name: 'Alice Mukamana',
    module: 'CSC3101',
    timeLeft: '1h 12m',
    answered: 24,
    total: 40,
    switches: 0,
    status: 'Good',
  },
  {
    id: 'S2',
    studentId: '233462023',
    name: 'Jean Ntwari',
    module: 'MTH2201',
    timeLeft: '0h 44m',
    answered: 18,
    total: 30,
    switches: 2,
    status: 'Warning',
  },
  {
    id: 'S3',
    studentId: '243472024',
    name: 'Marie Uwase',
    module: 'CSC3101',
    timeLeft: '1h 05m',
    answered: 30,
    total: 40,
    switches: 5,
    status: 'Flagged',
  },
  {
    id: 'S4',
    studentId: '253482025',
    name: 'Patrick Habimana',
    module: 'ENG1101',
    timeLeft: '0h 28m',
    answered: 10,
    total: 20,
    switches: 0,
    status: 'Good',
  },
];

const STATUS_STYLES: Record<string, string> = {
  Good: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Warning: 'bg-amber-50 text-amber-700 border-amber-200',
  Flagged: 'bg-red-50 text-red-700 border-red-200',
};

function LiveMonitorPanel() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <h2 className="text-sm font-bold text-slate-900">
            Live Exam Sessions
          </h2>
        </div>
        <span className="text-xs text-slate-500">
          {MOCK_SESSIONS.length} active sessions
        </span>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-md overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                {[
                  'Student ID',
                  'Name',
                  'Module',
                  'Time Left',
                  'Progress',
                  'Tab Switches',
                  'Status',
                ].map((h) => (
                  <th
                    key={h}
                    className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MOCK_SESSIONS.map((s) => (
                <tr
                  key={s.id}
                  className={`hover:bg-slate-50 transition-colors ${
                    s.status === 'Flagged' ? 'bg-red-50/40' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-mono text-[#004D70] font-bold">
                    {s.studentId}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {s.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600 font-mono">
                    {s.module}
                  </td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {s.timeLeft}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#004D70] rounded-full"
                          style={{
                            width: `${Math.round(
                              (s.answered / s.total) * 100
                            )}%`,
                          }}
                        />
                      </div>
                      <span className="text-slate-500 font-mono">
                        {s.answered}/{s.total}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`font-bold ${
                        s.switches > 3
                          ? 'text-red-600'
                          : s.switches > 1
                          ? 'text-amber-600'
                          : 'text-slate-600'
                      }`}
                    >
                      {s.switches}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                        STATUS_STYLES[s.status]
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---- Students Panel ----

const DEMO_STUDENTS: StudentRecord[] = [
  {
    registrationNumber: '223452022',
    fullName: 'Alice Mukamana',
    program: 'Computer Science',
    college: 'CIAT',
    yearOfStudy: 3,
    enrollmentStatus: 'active',
    lastLogin: new Date().toISOString(),
  },
  {
    registrationNumber: '233462023',
    fullName: 'Jean Ntwari',
    program: 'Civil Engineering',
    college: 'CST',
    yearOfStudy: 2,
    enrollmentStatus: 'active',
    lastLogin: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    registrationNumber: '243472024',
    fullName: 'Marie Uwase',
    program: 'Information Technology',
    college: 'CIAT',
    yearOfStudy: 2,
    enrollmentStatus: 'active',
    lastLogin: new Date(Date.now() - 172800000).toISOString(),
  },
  {
    registrationNumber: '253482025',
    fullName: 'Patrick Habimana',
    program: 'Electrical Engineering',
    college: 'CST',
    yearOfStudy: 1,
    enrollmentStatus: 'active',
    lastLogin: new Date(Date.now() - 259200000).toISOString(),
  },
  {
    registrationNumber: '253492025',
    fullName: 'Diane Ingabire',
    program: 'Business Information Tech',
    college: 'CBE',
    yearOfStudy: 1,
    enrollmentStatus: 'active',
    lastLogin: new Date(Date.now() - 345600000).toISOString(),
  },
  {
    registrationNumber: '990012020',
    fullName: 'Eric Mugisha',
    program: 'Applied Mathematics',
    college: 'CST',
    yearOfStudy: 4,
    enrollmentStatus: 'inactive',
  },
];

function StudentsPanel() {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await staffService.getStudents();
      setStudents(data && data.length > 0 ? data : DEMO_STUDENTS);
    } catch {
      setStudents(DEMO_STUDENTS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const filtered = students.filter((s) => {
    const name =
      s.fullName || [s.firstName, s.lastName].filter(Boolean).join(' ') || '';
    const q = search.toLowerCase();
    return (
      s.registrationNumber.toLowerCase().includes(q) ||
      name.toLowerCase().includes(q) ||
      (s.college || '').toLowerCase().includes(q) ||
      (s.program || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-sm font-bold text-slate-900">Student Directory</h2>
        <input
          type="text"
          placeholder="Search by name, reg. number, college..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="px-3 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-[#004D70] text-xs text-slate-800 placeholder:text-slate-400 w-full sm:w-64 transition-all"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-md px-4 py-2.5 text-xs text-amber-700">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          {error}
          <button
            type="button"
            onClick={loadStudents}
            className="ml-auto flex items-center gap-1 font-bold hover:underline cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200/90 rounded-md overflow-hidden shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center h-32 text-slate-400 text-xs gap-2">
            <span className="w-4 h-4 border-2 border-slate-300 border-t-[#004D70] rounded-full animate-spin" />
            Loading students...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-slate-400 text-xs gap-1">
            <Users className="w-6 h-6 text-slate-300" />
            {search
              ? 'No students match your search.'
              : 'No student records found.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {[
                    'Reg. Number',
                    'Full Name',
                    'Program',
                    'College',
                    'Year',
                    'Status',
                    'Last Login',
                  ].map((h) => (
                    <th
                      key={h}
                      className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const name =
                    s.fullName ||
                    [s.firstName, s.lastName].filter(Boolean).join(' ') ||
                    '-';
                  const isActive =
                    !s.enrollmentStatus || s.enrollmentStatus !== 'inactive';
                  return (
                    <tr
                      key={s.registrationNumber}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-[#004D70]">
                        {s.registrationNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {s.program || '-'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {s.college || '-'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {s.yearOfStudy ? `Year ${s.yearOfStudy}` : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`flex items-center gap-1 w-fit px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {isActive ? (
                            <CheckCircle2 className="w-2.5 h-2.5" />
                          ) : (
                            <XCircle className="w-2.5 h-2.5" />
                          )}
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {s.lastLogin
                          ? new Date(s.lastLogin).toLocaleDateString()
                          : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ---- Staff Profile Panel (New) ----

function ProfilePanel() {
  const storedStaff: Staff | null = staffService.getStoredStaff();
  const [fullName, setFullName] = useState(
    storedStaff?.fullName || 'Jean Uwizeyimana'
  );
  const [email, setEmail] = useState(
    storedStaff?.email || 'jean.uwizeyimana@ur.ac.rw'
  );
  const [department, setDepartment] = useState(
    storedStaff?.department || 'Computer Science'
  );
  const [college, setCollege] = useState(
    storedStaff?.college || 'CIAT'
  );
  const [phone, setPhone] = useState('+250 788 123 456');
  const [office, setOffice] = useState('Academic Building A, Room 204');
  const [saved, setSaved] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    staffService.saveStaffSession(
      localStorage.getItem('staff_token') || 'staff-demo-session-token',
      {
        ...storedStaff,
        fullName,
        email,
        department,
        college,
      }
    );
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const initials = fullName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="w-full space-y-5">
      {saved && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-md px-4 py-2.5 text-xs text-emerald-800 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          Staff profile changes saved successfully.
        </div>
      )}

      {/* Top Profile Header Banner */}
      <div className="bg-white border border-slate-200/90 rounded-md p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#004D70] text-white flex items-center justify-center font-bold text-lg shadow-xs shrink-0">
            {initials}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-slate-900 leading-tight">
                {fullName}
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-[#004D70]/10 text-[#004D70] text-[10px] font-bold uppercase tracking-wider">
                {storedStaff?.staffId || 'STAFF001'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {storedStaff?.role || 'Examination Officer'} · {college} ({department})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
            <Check className="w-3.5 h-3.5" />
            2FA Protected
          </span>
        </div>
      </div>

      {/* 2-Column Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full">
        {/* Left Form (7 cols) */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-slate-200/90 rounded-md p-5 space-y-4 shadow-xs"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2.5 flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-[#004D70]" />
              Personal & Academic Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Staff ID
                </label>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={storedStaff?.staffId || 'STAFF001'}
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-100 text-xs text-slate-500 font-mono cursor-not-allowed"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Institutional Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Contact Phone
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Assigned College
                </label>
                <input
                  type="text"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Department
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Office Location
              </label>
              <input
                type="text"
                value={office}
                onChange={(e) => setOffice(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] text-xs text-slate-900 transition-all"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="px-5 py-2 rounded-md bg-[#004D70] hover:bg-[#003852] text-xs font-bold text-white transition-colors cursor-pointer shadow-xs"
              >
                Save Profile Changes
              </button>
            </div>
          </form>
        </div>

        {/* Right Info (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Security Credentials */}
          <div className="bg-white border border-slate-200/90 rounded-md p-5 space-y-3 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2.5 flex items-center gap-2">
              <KeyRound className="w-3.5 h-3.5 text-[#004D70]" />
              Security & Credentials
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Security Clearance</span>
                <span className="font-bold text-slate-800">Level 3 (Senior Invigilator)</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Authentication Method</span>
                <span className="font-bold text-slate-800">Email OTP (2-Step)</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Active Sessions</span>
                <span className="font-bold text-emerald-600">1 (This Device)</span>
              </div>
            </div>
          </div>

          {/* Exam Officer Duties */}
          <div className="bg-white border border-slate-200/90 rounded-md p-5 space-y-3 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-2.5 flex items-center gap-2">
              <FileCheck className="w-3.5 h-3.5 text-[#004D70]" />
              Supervised Examination Responsibilities
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-600 font-mono">CSC3101</span>
                <span className="text-[11px] font-semibold text-[#004D70]">Primary Examiner</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-600 font-mono">MTH2201</span>
                <span className="text-[11px] font-semibold text-slate-600">Chief Invigilator</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-slate-600 font-mono">ENG1101</span>
                <span className="text-[11px] font-semibold text-slate-600">Review Board</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Main Dashboard ----

const TAB_LABELS: Record<TabId, string> = {
  overview: 'Overview',
  exams: 'Manage Exams',
  upload: 'Upload & Create',
  rules: 'Rules & Security',
  monitor: 'Live Monitoring',
  students: 'Students',
  profile: 'Staff Profile',
};

export default function StaffDashboard() {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const activeTab: TabId = (tab as TabId) || 'overview';

  const handleTabChange = (t: TabId) => {
    if (t === 'overview') {
      navigate('/staff/dashboard');
    } else {
      navigate(`/staff/dashboard/${t}`);
    }
  };

  return (
    <div className="space-y-4 w-full">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-base font-extrabold text-slate-900 uppercase tracking-wider leading-none">
            {TAB_LABELS[activeTab] || 'Overview'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            University of Rwanda · Examination Management System
          </p>
        </div>
      </div>

      {/* Mobile tab bar */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden py-1">
        {(Object.keys(TAB_LABELS) as TabId[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => handleTabChange(t)}
            className={`shrink-0 px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === t
                ? 'bg-[#004D70] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {/* Panel content */}
      {activeTab === 'overview' && <OverviewPanel />}
      {activeTab === 'exams' && <ManageExamsPanel />}
      {activeTab === 'upload' && <UploadPanel />}
      {activeTab === 'rules' && <RulesPanel />}
      {activeTab === 'monitor' && <LiveMonitorPanel />}
      {activeTab === 'students' && <StudentsPanel />}
      {activeTab === 'profile' && <ProfilePanel />}
    </div>
  );
}
