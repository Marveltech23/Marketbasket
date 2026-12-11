import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { categorizeErrorContext, inferErrorSeverity } from '../lib/errorHandler';
import { sanitizeCsvCell } from '../lib/securityUtils';
import { ErrorLogSeverity, SystemErrorLog } from '../types';
import {
  BadgeAlert,
  Search,
  RotateCcw,
  Download,
  Trash2,
  CheckCircle2,
  Copy,
  Check,
  ChevronDown,
  FlaskConical,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Filter,
} from 'lucide-react';

export const AdminErrorLogPanel: React.FC = () => {
  const {
    errorLogs,
    refreshErrorLogs,
    resolveErrorLog,
    deleteErrorLog,
    clearErrorLogs,
    logDiagnosticTestError,
    isLiveDatabase,
    showToast,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | ErrorLogSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | 'checkout' | 'auth' | 'database' | 'upload' | 'runtime' | 'other'
  >('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoggingTest, setIsLoggingTest] = useState(false);

  const normalizedLogs = useMemo(
    () =>
      errorLogs.map((log) => ({
        ...log,
        severity: log.severity || inferErrorSeverity(log.context, log.rawMessage),
        status: log.status || 'open',
        category: categorizeErrorContext(log.context),
      })),
    [errorLogs]
  );

  const stats = useMemo(() => {
    const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
    let open = 0;
    let critical = 0;
    let last24h = 0;
    let resolved = 0;

    for (const l of normalizedLogs) {
      if (l.status === 'resolved') {
        resolved += 1;
      } else {
        open += 1;
        if (l.severity === 'critical') critical += 1;
      }
      if (new Date(l.createdAt).getTime() >= cutoff24h) last24h += 1;
    }

    return { total: normalizedLogs.length, open, critical, last24h, resolved };
  }, [normalizedLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return normalizedLogs.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (severityFilter !== 'all' && l.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && l.category !== categoryFilter) return false;
      if (!q) return true;
      const route = typeof l.details?.route === 'string' ? l.details.route : '';
      return (
        l.errorId.toLowerCase().includes(q) ||
        l.context.toLowerCase().includes(q) ||
        l.rawMessage.toLowerCase().includes(q) ||
        route.toLowerCase().includes(q) ||
        (l.resolutionNote || '').toLowerCase().includes(q)
      );
    });
  }, [normalizedLogs, searchQuery, statusFilter, severityFilter, categoryFilter]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshErrorLogs();
    setIsRefreshing(false);
    showToast('Error logs synced', 'info');
  };

  const handleTestError = async () => {
    setIsLoggingTest(true);
    const id = await logDiagnosticTestError();
    setExpandedId(id);
    setIsLoggingTest(false);
  };

  const handleCopyDebugReport = async (log: SystemErrorLog) => {
    const report = [
      `=== MarketBasket Abuja Error Report ===`,
      `Error ID: ${log.errorId}`,
      `Severity: ${(log.severity || 'error').toUpperCase()}`,
      `Status: ${(log.status || 'open').toUpperCase()}`,
      `Context: ${log.context}`,
      `Time: ${new Date(log.createdAt).toISOString()}`,
      `Route: ${String(log.details?.route || 'unknown')}`,
      `Message:\n${log.rawMessage}`,
      log.details && Object.keys(log.details).length > 0
        ? `Details:\n${JSON.stringify(log.details, null, 2)}`
        : '',
      log.resolutionNote ? `Resolution Note: ${log.resolutionNote}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(report);
      setCopiedId(log.errorId);
      showToast(`Copied debug report for ${log.errorId}`, 'success');
      setTimeout(() => setCopiedId((prev) => (prev === log.errorId ? null : prev)), 2000);
    } catch {
      showToast('Clipboard blocked by browser — expand details to copy manually', 'warning');
    }
  };

  const handleExportCsv = () => {
    if (filteredLogs.length === 0) {
      showToast('No error logs to export', 'info');
      return;
    }
    const headers = [
      'Error ID',
      'Status',
      'Severity',
      'Category',
      'Context',
      'Route',
      'Raw Message',
      'Resolution Note',
      'Source',
      'Timestamp (ISO)',
    ];
    const esc = (v: unknown) => sanitizeCsvCell(v as string | number | boolean | null | undefined);
    const rows = filteredLogs.map((l) => [
      l.errorId,
      l.status,
      l.severity,
      l.category,
      l.context,
      l.details?.route || '',
      l.rawMessage,
      l.resolutionNote || '',
      l.source || 'supabase',
      new Date(l.createdAt).toISOString(),
    ]);

    const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `marketbasket-error-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredLogs.length} error log(s) to CSV`, 'success');
  };

  const handleClear = async (mode: 'resolved' | 'all') => {
    const label =
      mode === 'all'
        ? `Delete ALL ${stats.total} error log entries permanently?`
        : `Clear ${stats.resolved} resolved error log entries?`;
    if (!window.confirm(label)) return;
    await clearErrorLogs(mode);
  };

  const severityBadgeClass = (sev: ErrorLogSeverity) => {
    if (sev === 'critical') return 'bg-rose-100 text-rose-900 border-rose-300';
    if (sev === 'warning') return 'bg-amber-100 text-amber-900 border-amber-300';
    return 'bg-orange-100 text-orange-900 border-orange-300';
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="bg-white rounded-xl border border-stone-200 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-stone-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setStatusFilter('open')}
          className="p-4 text-left hover:bg-[#FAF8F4] transition-colors"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
            <BadgeAlert className="w-3.5 h-3.5 text-rose-600" />
            <span>Open Errors</span>
          </span>
          <span className={`text-2xl font-extrabold mt-1 block num ${stats.open > 0 ? 'text-rose-700' : 'text-[#0f3e2e]'}`}>
            {stats.open}
          </span>
          <span className="text-[11px] text-stone-500 mt-0.5 block">Needs investigation</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('open');
            setSeverityFilter('critical');
          }}
          className="p-4 text-left hover:bg-[#FAF8F4] transition-colors"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
            <span>Critical</span>
          </span>
          <span className={`text-2xl font-extrabold mt-1 block num ${stats.critical > 0 ? 'text-red-700' : 'text-stone-900'}`}>
            {stats.critical}
          </span>
          <span className="text-[11px] text-stone-500 mt-0.5 block">Checkout / crash / auth</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('all');
            setSeverityFilter('all');
          }}
          className="p-4 text-left hover:bg-[#FAF8F4] transition-colors"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#E67E22]" />
            <span>Last 24 Hours</span>
          </span>
          <span className="text-2xl font-extrabold text-stone-900 mt-1 block num">{stats.last24h}</span>
          <span className="text-[11px] text-stone-500 mt-0.5 block">{stats.total} total recorded</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('resolved')}
          className="p-4 text-left hover:bg-[#FAF8F4] transition-colors"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Resolved</span>
          </span>
          <span className="text-2xl font-extrabold text-emerald-700 mt-1 block num">{stats.resolved}</span>
          <span className="text-[11px] text-stone-500 mt-0.5 block">Fixed &amp; verified</span>
        </button>
      </div>

      {/* Main Diagnostics Card */}
      <div className="bg-white rounded-xl border border-stone-200 p-4 sm:p-6 space-y-4">
        {/* Header & Primary Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-stone-200">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold text-[#0f3e2e]">Error Logs &amp; Diagnostics</h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#EBF4EE] text-[#0f3e2e] border border-emerald-200">
                {isLiveDatabase ? 'Live DB + Local Buffer' : 'Local Buffer'}
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Automatically captures checkout failures, database/RLS errors, React crashes, and uncaught runtime errors. Paste any customer{' '}
              <span className="font-mono font-bold text-stone-700">ERR-XXXXXXXX</span> code to inspect exact details.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              disabled={isRefreshing}
              onClick={handleRefresh}
              className="bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              disabled={isLoggingTest}
              onClick={handleTestError}
              className="bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
              title="Record a harmless test error to verify the live logging pipeline"
            >
              <FlaskConical className="w-3.5 h-3.5 text-[#C85A17]" />
              <span>Log Test Error</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>

            {stats.resolved > 0 && (
              <button
                type="button"
                onClick={() => handleClear('resolved')}
                className="bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 font-semibold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Resolved</span>
              </button>
            )}

            {stats.total > 0 && (
              <button
                type="button"
                onClick={() => handleClear('all')}
                className="bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-col md:flex-row gap-2.5 text-xs">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ERR-XXXXXXXX, route (/shop), context, or message..."
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-stone-300 text-xs focus:outline-none focus:border-[#0f3e2e]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 font-bold">
              {(['all', 'open', 'resolved'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1.5 rounded-md capitalize transition-colors ${
                    statusFilter === st
                      ? 'bg-[#0f3e2e] text-white'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-stone-400 hidden sm:inline" />
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as 'all' | ErrorLogSeverity)}
                aria-label="Filter by severity"
                className="px-2.5 py-2 rounded-lg border border-stone-300 bg-white font-semibold text-stone-700 focus:outline-none focus:border-[#0f3e2e]"
              >
                <option value="all">All Severities</option>
                <option value="critical">Critical Only</option>
                <option value="error">Errors</option>
                <option value="warning">Warnings</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(
                    e.target.value as 'all' | 'checkout' | 'auth' | 'database' | 'upload' | 'runtime' | 'other'
                  )
                }
                aria-label="Filter by area"
                className="px-2.5 py-2 rounded-lg border border-stone-300 bg-white font-semibold text-stone-700 focus:outline-none focus:border-[#0f3e2e]"
              >
                <option value="all">All Areas</option>
                <option value="checkout">Checkout &amp; Orders</option>
                <option value="auth">Auth &amp; Staff</option>
                <option value="database">Database &amp; Sync</option>
                <option value="upload">Uploads &amp; Photos</option>
                <option value="runtime">Runtime &amp; UI Crashes</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
        </div>

        {/* Log Entries */}
        {filteredLogs.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#FAF8F4] border border-stone-200 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-[#0f3e2e] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-stone-800">
              {stats.total === 0 ? 'All Systems Healthy — Zero Errors Logged' : 'No Matching Error Logs'}
            </p>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              {stats.total === 0
                ? 'Whenever a customer or staff member hits an error, its exact stack trace, route, and Reference ID appear here automatically. Use "Log Test Error" above to test the pipeline anytime.'
                : 'Try clearing your search query or switching the status/severity filter.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredLogs.map((log) => {
              const isExpanded = expandedId === log.errorId;
              const isResolved = log.status === 'resolved';
              const route = typeof log.details?.route === 'string' ? log.details.route : null;
              const draftNote =
                noteDrafts[log.errorId] !== undefined
                  ? noteDrafts[log.errorId]
                  : log.resolutionNote || '';

              return (
                <div
                  key={log.errorId}
                  className={`rounded-xl border transition-colors text-xs overflow-hidden ${
                    isResolved
                      ? 'border-stone-200 bg-stone-50/70'
                      : log.severity === 'critical'
                      ? 'border-rose-200 bg-rose-50/30'
                      : 'border-stone-200 bg-[#FAF8F4]'
                  }`}
                >
                  {/* Summary Row */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedId(isExpanded ? null : log.errorId)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setExpandedId(isExpanded ? null : log.errorId);
                      }
                    }}
                    className="p-3.5 sm:p-4 cursor-pointer space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-extrabold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                          {log.errorId}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded border ${severityBadgeClass(
                            log.severity
                          )}`}
                        >
                          {log.severity}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            isResolved
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-stone-900 text-white'
                          }`}
                        >
                          {isResolved ? 'Resolved' : 'Open'}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[#0f3e2e] bg-[#EBF4EE] px-2 py-0.5 rounded">
                          {log.context}
                        </span>
                        {route && (
                          <span className="font-mono text-[10px] text-stone-600 bg-white border border-stone-200 px-2 py-0.5 rounded">
                            {route}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-stone-500 shrink-0">
                        <span className="num">{new Date(log.createdAt).toLocaleString()}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-400 transition-transform ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </div>
                    </div>

                    <p
                      className={`font-semibold break-words ${
                        isResolved ? 'text-stone-500 line-through' : 'text-stone-900'
                      } ${isExpanded ? '' : 'line-clamp-2'}`}
                    >
                      {log.rawMessage}
                    </p>

                    {log.resolutionNote && !isExpanded && (
                      <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                        <strong>Note:</strong> {log.resolutionNote}
                      </p>
                    )}
                  </div>

                  {/* Expanded Technical Details & Triage Controls */}
                  {isExpanded && (
                    <div className="border-t border-stone-200 bg-white p-3.5 sm:p-4 space-y-3">
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                          Full Technical Message / Stack Trace
                        </p>
                        <pre className="p-3 rounded-lg bg-stone-950 text-emerald-100 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-words max-h-60">
                          {log.rawMessage}
                        </pre>
                      </div>

                      {log.details && Object.keys(log.details).length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Captured Request &amp; Device Metadata ({log.source === 'local' ? 'Local Buffer' : 'Supabase DB'})
                          </p>
                          <pre className="p-2.5 rounded-lg bg-[#FAF8F4] border border-stone-200 text-[10px] text-stone-700 overflow-x-auto font-mono">
                            {JSON.stringify(log.details, null, 2)}
                          </pre>
                        </div>
                      )}

                      {/* Resolution Note & Action Buttons */}
                      <div className="pt-2 border-t border-stone-100 space-y-2.5">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={draftNote}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [log.errorId]: e.target.value }))
                            }
                            placeholder="Optional resolution note (e.g. Fixed SQL grant / Retried order)..."
                            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-stone-300 text-xs focus:outline-none focus:border-[#0f3e2e]"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                resolveErrorLog(
                                  log.errorId,
                                  isResolved ? 'open' : 'resolved',
                                  draftNote
                                )
                              }
                              className={`font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors ${
                                isResolved
                                  ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                                  : 'bg-[#0f3e2e] hover:bg-[#16533f] text-white'
                              }`}
                            >
                              {isResolved ? (
                                <>
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  <span>Reopen Error</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                                  <span>Mark Resolved</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopyDebugReport(log)}
                              className="bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors"
                            >
                              {copiedId === log.errorId ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy Debug Report</span>
                                </>
                              )}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => deleteErrorLog(log.errorId)}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
