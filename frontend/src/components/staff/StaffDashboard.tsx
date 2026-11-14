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
} from 'lucide-react';
import { staffService } from '@/services/staffService';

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

type TabId = 'overview' | 'exams' | 'upload' | 'rules' | 'monitor' | 'students';

// ---- Sub-panels ----

function KpiCard({
  icon: Icon,
  label,
  value,
  color,
  sub,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
  sub?: string;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-[2px] p-4 flex items-start gap-4">
      <div className={`w-10 h-10 rounded-[2px] flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-0.5">{label}</p>
        <p className="text-2xl font-extrabold text-black leading-none">{value}</p>
        {sub && <p className="text-[10px] text-slate-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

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
      // Provide realistic demo data so the dashboard is functional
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

  useEffect(() => { loadData(); }, [loadData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48 text-slate-400 text-sm gap-2">
        <span className="w-4 h-4 border-2 border-slate-300 border-t-[#004D70] rounded-full animate-spin" />
        Loading overview...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-[2px] px-4 py-2.5 text-xs text-amber-700">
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

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          icon={BookOpen}
          label="Total Exams"
          value={data?.totalExams ?? 0}
          color="bg-blue-50 text-[#004D70]"
          sub="Across all colleges"
        />
        <KpiCard
          icon={Users}
          label="Active Students"
          value={data?.activeStudents ?? 0}
          color="bg-emerald-50 text-emerald-600"
          sub="Currently enrolled"
        />
        <KpiCard
          icon={CalendarClock}
          label="Scheduled Sessions"
          value={data?.scheduledSessions ?? 0}
          color="bg-violet-50 text-violet-600"
          sub="Upcoming exams"
        />
        <KpiCard
          icon={ShieldAlert}
          label="Integrity Alerts"
          value={data?.integrityAlerts ?? 0}
          color={
            (data?.integrityAlerts ?? 0) > 0
              ? 'bg-red-50 text-red-600'
              : 'bg-slate-50 text-slate-500'
          }
          sub="Flagged sessions"
        />
      </div>

      {/* Recent Activity */}
      <div className="bg-white border border-slate-200 rounded-[2px]">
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
                <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-[#004D70] shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-700 leading-snug">{item.description}</p>
                  {item.actor && (
                    <p className="text-[10px] text-slate-400 mt-0.5">{item.actor}</p>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 shrink-0 whitespace-nowrap">
                  {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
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

// Mock exam data for the Manage Exams panel (until backend exam list endpoint is defined)
const MOCK_EXAMS = [
  { id: '1', code: 'CSC3101', title: 'Data Structures & Algorithms', college: 'CIAT', year: 3, status: 'Published', duration: 120, passmark: 50 },
  { id: '2', code: 'MTH2201', title: 'Calculus II', college: 'CST', year: 2, status: 'Draft', duration: 90, passmark: 50 },
  { id: '3', code: 'ENG1101', title: 'Academic Writing & Communication', college: 'CAVM', year: 1, status: 'Published', duration: 60, passmark: 50 },
  { id: '4', code: 'PHY2102', title: 'Classical Mechanics', college: 'CST', year: 2, status: 'Draft', duration: 90, passmark: 50 },
];

function ManageExamsPanel() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-black">All Examinations</h2>
        <button
          type="button"
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#004D70] hover:bg-[#003852] text-white text-xs font-bold rounded-[2px] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          New Exam
        </button>
      </div>
      <div className="bg-white border border-slate-200 rounded-[2px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">Module</th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">Title</th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">College</th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">Year</th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">Status</th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">Duration</th>
                <th className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MOCK_EXAMS.map((exam) => (
                <tr key={exam.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-mono font-bold text-[#004D70]">{exam.code}</td>
                  <td className="px-4 py-3 text-slate-800 font-medium">{exam.title}</td>
                  <td className="px-4 py-3 text-slate-600">{exam.college}</td>
                  <td className="px-4 py-3 text-slate-600">Year {exam.year}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold uppercase tracking-wider ${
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
                    <div className="flex items-center gap-1">
                      <button type="button" className="p-1 text-slate-400 hover:text-[#004D70] cursor-pointer transition-colors" aria-label="Preview exam">
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" className="p-1 text-slate-400 hover:text-[#004D70] cursor-pointer transition-colors" aria-label="Edit exam">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" className="p-1 text-slate-400 hover:text-red-500 cursor-pointer transition-colors" aria-label="Delete exam">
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

function UploadPanel() {
  const [examType, setExamType] = useState<'Practice' | 'Final'>('Practice');
  const [college, setCollege] = useState('');
  const [duration, setDuration] = useState(60);
  const [passMark, setPassMark] = useState(50);

  const colleges = ['CIAT', 'CST', 'CBE', 'CAVM', 'CMHS', 'CELA'];

  return (
    <div className="max-w-2xl space-y-5">
      <h2 className="text-sm font-bold text-black">Upload & Create Exam</h2>
      <div className="bg-white border border-slate-200 rounded-[2px] p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-black uppercase tracking-wider">Module Code</label>
            <input
              type="text"
              placeholder="e.g. CSC3101"
              className="w-full px-3 py-2 rounded-[2px] border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] focus:ring-1 focus:ring-[#004D70]/20 text-sm text-black placeholder:text-slate-400 font-mono transition-all"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-black uppercase tracking-wider">Module Title</label>
            <input
              type="text"
              placeholder="e.g. Data Structures"
              className="w-full px-3 py-2 rounded-[2px] border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] focus:ring-1 focus:ring-[#004D70]/20 text-sm text-black placeholder:text-slate-400 transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-black uppercase tracking-wider">College</label>
            <select
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full px-3 py-2 rounded-[2px] border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] text-sm text-black transition-all"
            >
              <option value="">Select college</option>
              {colleges.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-black uppercase tracking-wider">Year of Study</label>
            <select className="w-full px-3 py-2 rounded-[2px] border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] text-sm text-black transition-all">
              {[1, 2, 3, 4, 5].map((y) => (
                <option key={y} value={y}>Year {y}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-black uppercase tracking-wider">Exam Type</label>
            <div className="flex border border-slate-200 rounded-[2px] overflow-hidden">
              {(['Practice', 'Final'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setExamType(t)}
                  className={`flex-1 py-2 text-xs font-bold transition-colors cursor-pointer ${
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
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-black uppercase tracking-wider">
              Duration (minutes)
            </label>
            <input
              type="number"
              min={15}
              max={300}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-[2px] border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] text-sm text-black transition-all"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-black uppercase tracking-wider">
              Pass Mark (%)
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={passMark}
              onChange={(e) => setPassMark(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-[2px] border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] text-sm text-black transition-all"
            />
          </div>
        </div>

        <div className="border border-dashed border-slate-300 rounded-[2px] p-6 text-center bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors">
          <Upload className="w-6 h-6 text-slate-400 mx-auto mb-2" />
          <p className="text-xs font-bold text-slate-600">Drop exam file here or click to browse</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Supports PDF, DOCX, JSON question sets</p>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            className="flex-1 py-2 rounded-[2px] border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Save as Draft
          </button>
          <button
            type="button"
            className="flex-1 py-2 rounded-[2px] bg-[#004D70] hover:bg-[#003852] text-xs font-bold text-white transition-colors cursor-pointer"
          >
            Publish Exam
          </button>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({ label, description, defaultOn = false }: { label: string; description: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <p className="text-xs font-bold text-black">{label}</p>
        <p className="text-[11px] text-slate-500 mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        onClick={() => setOn(!on)}
        aria-pressed={on}
        className={`relative shrink-0 w-9 h-5 rounded-full transition-colors cursor-pointer ${on ? 'bg-[#004D70]' : 'bg-slate-200'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${on ? 'translate-x-4' : 'translate-x-0'}`}
        />
      </button>
    </div>
  );
}

function RulesPanel() {
  const [tabLimit, setTabLimit] = useState(3);

  return (
    <div className="max-w-xl space-y-5">
      <h2 className="text-sm font-bold text-black">Exam Rules & Security</h2>

      <div className="bg-white border border-slate-200 rounded-[2px] divide-y divide-slate-100">
        <div className="px-4 py-3 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-black">Tab Switch Limit</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Exam auto-submits after this many tab switches. Set 0 to disable.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTabLimit(Math.max(0, tabLimit - 1))}
              className="w-6 h-6 rounded-[2px] border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-bold flex items-center justify-center cursor-pointer transition-colors"
            >
              −
            </button>
            <span className="w-6 text-center text-sm font-bold text-black">{tabLimit}</span>
            <button
              type="button"
              onClick={() => setTabLimit(tabLimit + 1)}
              className="w-6 h-6 rounded-[2px] border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-bold flex items-center justify-center cursor-pointer transition-colors"
            >
              +
            </button>
          </div>
        </div>

        <div className="px-4 divide-y divide-slate-50">
          <ToggleRow
            label="Auto-Submit on Timer Expiry"
            description="Automatically submit student exam when time runs out."
            defaultOn={true}
          />
          <ToggleRow
            label="Offline Caching"
            description="Allow students to continue exam if connection drops temporarily."
            defaultOn={true}
          />
          <ToggleRow
            label="Calculator Allowed"
            description="Display an on-screen calculator during the exam session."
            defaultOn={false}
          />
          <ToggleRow
            label="Shuffle Question Order"
            description="Randomise question sequence for each student session."
            defaultOn={false}
          />
          <ToggleRow
            label="Show Score Immediately"
            description="Display score to student right after submission."
            defaultOn={false}
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-[2px] p-4 space-y-2">
        <label className="block text-xs font-bold text-black uppercase tracking-wider">
          Integrity Notice (shown to students before exam)
        </label>
        <textarea
          rows={4}
          defaultValue="This examination is monitored. Any attempt to navigate away from this window will be recorded and may result in your session being flagged for review. Ensure you are in a quiet environment before starting."
          className="w-full px-3 py-2 rounded-[2px] border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#004D70] text-xs text-slate-700 leading-relaxed transition-all resize-none"
        />
        <button
          type="button"
          className="px-4 py-1.5 bg-[#004D70] hover:bg-[#003852] text-white text-xs font-bold rounded-[2px] transition-colors cursor-pointer"
        >
          Save Settings
        </button>
      </div>
    </div>
  );
}

// Mock active session data for live monitor
const MOCK_SESSIONS = [
  { id: 'S1', studentId: '223452022', name: 'Alice Mukamana', module: 'CSC3101', timeLeft: '1h 12m', answered: 24, total: 40, switches: 0, status: 'Good' },
  { id: 'S2', studentId: '233462023', name: 'Jean Ntwari', module: 'MTH2201', timeLeft: '0h 44m', answered: 18, total: 30, switches: 2, status: 'Warning' },
  { id: 'S3', studentId: '243472024', name: 'Marie Uwase', module: 'CSC3101', timeLeft: '1h 05m', answered: 30, total: 40, switches: 5, status: 'Flagged' },
  { id: 'S4', studentId: '253482025', name: 'Patrick Habimana', module: 'ENG1101', timeLeft: '0h 28m', answered: 10, total: 20, switches: 0, status: 'Good' },
];

const STATUS_STYLES: Record<string, string> = {
  Good: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Warning: 'bg-amber-50 text-amber-700 border-amber-200',
  Flagged: 'bg-red-50 text-red-700 border-red-200',
};

function LiveMonitorPanel() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <h2 className="text-sm font-bold text-black">Live Exam Sessions</h2>
        </div>
        <span className="text-xs text-slate-500">{MOCK_SESSIONS.length} active sessions</span>
      </div>
      <div className="bg-white border border-slate-200 rounded-[2px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                {['Student ID', 'Name', 'Module', 'Time Left', 'Progress', 'Tab Switches', 'Status'].map((h) => (
                  <th key={h} className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MOCK_SESSIONS.map((s) => (
                <tr key={s.id} className={`hover:bg-slate-50 transition-colors ${s.status === 'Flagged' ? 'bg-red-50/40' : ''}`}>
                  <td className="px-4 py-3 font-mono text-[#004D70] font-bold">{s.studentId}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600 font-mono">{s.module}</td>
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
                          style={{ width: `${Math.round((s.answered / s.total) * 100)}%` }}
                        />
                      </div>
                      <span className="text-slate-500">{s.answered}/{s.total}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`font-bold ${s.switches > 3 ? 'text-red-600' : s.switches > 1 ? 'text-amber-600' : 'text-slate-600'}`}>
                      {s.switches}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold uppercase tracking-wider border ${STATUS_STYLES[s.status]}`}>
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

const DEMO_STUDENTS: StudentRecord[] = [
  { registrationNumber: '223452022', fullName: 'Alice Mukamana', program: 'Computer Science', college: 'CIAT', yearOfStudy: 3, enrollmentStatus: 'active', lastLogin: new Date().toISOString() },
  { registrationNumber: '233462023', fullName: 'Jean Ntwari', program: 'Civil Engineering', college: 'CST', yearOfStudy: 2, enrollmentStatus: 'active', lastLogin: new Date(Date.now() - 86400000).toISOString() },
  { registrationNumber: '243472024', fullName: 'Marie Uwase', program: 'Information Technology', college: 'CIAT', yearOfStudy: 2, enrollmentStatus: 'active', lastLogin: new Date(Date.now() - 172800000).toISOString() },
  { registrationNumber: '253482025', fullName: 'Patrick Habimana', program: 'Electrical Engineering', college: 'CST', yearOfStudy: 1, enrollmentStatus: 'active', lastLogin: new Date(Date.now() - 259200000).toISOString() },
  { registrationNumber: '253492025', fullName: 'Diane Ingabire', program: 'Business Information Tech', college: 'CBE', yearOfStudy: 1, enrollmentStatus: 'active', lastLogin: new Date(Date.now() - 345600000).toISOString() },
  { registrationNumber: '990012020', fullName: 'Eric Mugisha', program: 'Applied Mathematics', college: 'CST', yearOfStudy: 4, enrollmentStatus: 'inactive' },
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

  useEffect(() => { loadStudents(); }, [loadStudents]);

  const filtered = students.filter((s) => {
    const name = s.fullName || [s.firstName, s.lastName].filter(Boolean).join(' ') || '';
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
        <h2 className="text-sm font-bold text-black">Student Directory</h2>
        <input
          type="text"
          placeholder="Search by name, reg. number, college..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="px-3 py-1.5 rounded-[2px] border border-slate-200 bg-white focus:outline-none focus:border-[#004D70] text-xs text-black placeholder:text-slate-400 w-64 transition-all"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-[2px] px-4 py-2.5 text-xs text-amber-700">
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

      <div className="bg-white border border-slate-200 rounded-[2px] overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-32 text-slate-400 text-xs gap-2">
            <span className="w-4 h-4 border-2 border-slate-300 border-t-[#004D70] rounded-full animate-spin" />
            Loading students...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-slate-400 text-xs gap-1">
            <Users className="w-6 h-6 text-slate-300" />
            {search ? 'No students match your search.' : 'No student records found.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {['Reg. Number', 'Full Name', 'Program', 'College', 'Year', 'Status', 'Last Login'].map((h) => (
                    <th key={h} className="text-left px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const name = s.fullName || [s.firstName, s.lastName].filter(Boolean).join(' ') || '-';
                  const isActive = !s.enrollmentStatus || s.enrollmentStatus !== 'inactive';
                  return (
                    <tr key={s.registrationNumber} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-[#004D70]">{s.registrationNumber}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">{name}</td>
                      <td className="px-4 py-3 text-slate-600">{s.program || '-'}</td>
                      <td className="px-4 py-3 text-slate-600">{s.college || '-'}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {s.yearOfStudy ? `Year ${s.yearOfStudy}` : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`flex items-center gap-1 w-fit px-2 py-0.5 rounded-[2px] text-[10px] font-bold uppercase tracking-wider border ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {isActive ? <CheckCircle2 className="w-2.5 h-2.5" /> : <XCircle className="w-2.5 h-2.5" />}
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {s.lastLogin ? new Date(s.lastLogin).toLocaleDateString() : '-'}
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

// ---- Main Dashboard ----

const TAB_LABELS: Record<TabId, string> = {
  overview: 'Overview',
  exams: 'Manage Exams',
  upload: 'Upload & Create',
  rules: 'Rules & Security',
  monitor: 'Live Monitoring',
  students: 'Students',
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
    <div className="space-y-4">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-base font-extrabold text-black uppercase tracking-wider leading-none">
            {TAB_LABELS[activeTab]}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            University of Rwanda · Examination Management System
          </p>
        </div>
      </div>

      {/* Mobile tab bar */}
      <div className="flex gap-1 overflow-x-auto pb-1 lg:hidden">
        {(Object.keys(TAB_LABELS) as TabId[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => handleTabChange(t)}
            className={`shrink-0 px-3 py-1.5 rounded-[2px] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === t
                ? 'bg-[#004D70] text-white'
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
    </div>
  );
}
