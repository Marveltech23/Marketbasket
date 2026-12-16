import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { categorizeErrorContext, inferErrorSeverity } from '../lib/errorHandler';
import { sanitizeCsvCell } from '../lib/securityUtils';
import { ErrorLogSeverity, SystemErrorLog } from '../types';
import { Badge, Button, Card, Input, Select, StatePanel } from './ui';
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
      `=== Food Basket Error Report ===`,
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
    a.download = `foodbasket-error-logs-${new Date().toISOString().slice(0, 10)}.csv`;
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

  const severityTone = (sev: ErrorLogSeverity) => {
    if (sev === 'critical') return 'danger' as const;
    if (sev === 'warning') return 'warning' as const;
    return 'danger' as const;
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <Card className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-line overflow-hidden">
        <button
          type="button"
          onClick={() => setStatusFilter('open')}
          className="p-5 text-left hover:bg-subtle/60 transition-colors"
        >
          <span className="text-[13px] font-medium text-ink-muted flex items-center gap-1.5">
            <BadgeAlert className="w-4 h-4 text-status-danger" strokeWidth={1.75} />
            <span>Open Errors</span>
          </span>
          <span
            className={`text-[26px] font-semibold mt-1.5 block num tracking-[-0.02em] ${
              stats.open > 0 ? 'text-status-danger' : 'text-ink'
            }`}
          >
            {stats.open}
          </span>
          <span className="text-[13px] text-ink-muted mt-0.5 block">Needs investigation</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('open');
            setSeverityFilter('critical');
          }}
          className="p-5 text-left hover:bg-subtle/60 transition-colors"
        >
          <span className="text-[13px] font-medium text-ink-muted flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-status-danger" strokeWidth={1.75} />
            <span>Critical</span>
          </span>
          <span
            className={`text-[26px] font-semibold mt-1.5 block num tracking-[-0.02em] ${
              stats.critical > 0 ? 'text-status-danger' : 'text-ink'
            }`}
          >
            {stats.critical}
          </span>
          <span className="text-[13px] text-ink-muted mt-0.5 block">Checkout / crash / auth</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('all');
            setSeverityFilter('all');
          }}
          className="p-5 text-left hover:bg-subtle/60 transition-colors"
        >
          <span className="text-[13px] font-medium text-ink-muted flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
            <span>Last 24 Hours</span>
          </span>
          <span className="text-[26px] font-semibold text-ink mt-1.5 block num tracking-[-0.02em]">
            {stats.last24h}
          </span>
          <span className="text-[13px] text-ink-muted mt-0.5 block">
            {stats.total} total recorded
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('resolved')}
          className="p-5 text-left hover:bg-subtle/60 transition-colors"
        >
          <span className="text-[13px] font-medium text-ink-muted flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-status-success" strokeWidth={1.75} />
            <span>Resolved</span>
          </span>
          <span className="text-[26px] font-semibold text-ink mt-1.5 block num tracking-[-0.02em]">
            {stats.resolved}
          </span>
          <span className="text-[13px] text-ink-muted mt-0.5 block">Fixed &amp; verified</span>
        </button>
      </Card>

      {/* Main Diagnostics Card */}
      <Card className="p-5 sm:p-6 space-y-5">
        {/* Header & Primary Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-line">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[20px] font-semibold text-ink tracking-[-0.02em]">
                Error Logs &amp; Diagnostics
              </h2>
              <Badge tone="brand">
                {isLiveDatabase ? 'Live DB + Local Buffer' : 'Local Buffer'}
              </Badge>
            </div>
            <p className="text-[14px] text-ink-muted mt-1.5 leading-[1.5]">
              Automatically captures checkout failures, database/RLS errors, React crashes, and uncaught runtime errors. Paste any customer{' '}
              <span className="font-mono font-medium text-ink">ERR-XXXXXXXX</span> code to inspect exact details.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={isRefreshing} onClick={handleRefresh}>
              <RotateCcw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                strokeWidth={1.75}
              />
              <span>Refresh</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={isLoggingTest}
              onClick={handleTestError}
              title="Record a harmless test error to verify the live logging pipeline"
            >
              <FlaskConical className="w-3.5 h-3.5 text-ink-secondary" strokeWidth={1.75} />
              <span>Log Test Error</span>
            </Button>

            <Button variant="secondary" size="sm" onClick={handleExportCsv}>
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Export CSV</span>
            </Button>

            {stats.resolved > 0 && (
              <Button variant="secondary" size="sm" onClick={() => handleClear('resolved')}>
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Clear Resolved</span>
              </Button>
            )}

            {stats.total > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleClear('all')}
                className="text-status-danger border-status-danger-border bg-status-danger-bg hover:bg-status-danger-bg"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Clear All</span>
              </Button>
            )}
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ERR-XXXXXXXX, route (/shop), context, or message..."
              aria-label="Search error logs"
              className="pl-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-control border border-line bg-subtle p-1 text-[13px] font-medium">
              {(['all', 'open', 'resolved'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[34px] px-3 rounded-control capitalize transition-colors ${
                    statusFilter === st
                      ? 'bg-brand text-ink-inverse'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Filter className="w-4 h-4 text-ink-muted hidden sm:inline" strokeWidth={1.75} />
              <Select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as 'all' | ErrorLogSeverity)}
                aria-label="Filter by severity"
                className="w-auto min-w-[140px]"
              >
                <option value="all">All Severities</option>
                <option value="critical">Critical Only</option>
                <option value="error">Errors</option>
                <option value="warning">Warnings</option>
              </Select>

              <Select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(
                    e.target.value as
                      | 'all'
                      | 'checkout'
                      | 'auth'
                      | 'database'
                      | 'upload'
                      | 'runtime'
                      | 'other'
                  )
                }
                aria-label="Filter by area"
                className="w-auto min-w-[160px]"
              >
                <option value="all">All Areas</option>
                <option value="checkout">Checkout &amp; Orders</option>
                <option value="auth">Auth &amp; Staff</option>
                <option value="database">Database &amp; Sync</option>
                <option value="upload">Uploads &amp; Photos</option>
                <option value="runtime">Runtime &amp; UI Crashes</option>
                <option value="other">Other</option>
              </Select>
            </div>
          </div>
        </div>

        {/* Log Entries */}
        {filteredLogs.length === 0 ? (
          <StatePanel
            icon={<CheckCircle2 className="w-5 h-5 text-status-success" strokeWidth={1.75} />}
            title={
              stats.total === 0
                ? 'All Systems Healthy — Zero Errors Logged'
                : 'No Matching Error Logs'
            }
            description={
              stats.total === 0
                ? 'Whenever a customer or staff member hits an error, its exact stack trace, route, and Reference ID appear here automatically. Use "Log Test Error" above to test the pipeline anytime.'
                : 'Try clearing your search query or switching the status/severity filter.'
            }
          />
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
                  className={`rounded-card border transition-colors text-[14px] overflow-hidden ${
                    isResolved
                      ? 'border-line bg-subtle/40'
                      : log.severity === 'critical'
                      ? 'border-status-danger-border bg-status-danger-bg/40'
                      : 'border-line bg-surface'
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
                    className="p-4 cursor-pointer space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[13px] font-semibold text-status-danger bg-status-danger-bg border border-status-danger-border px-2 py-0.5 rounded-control">
                          {log.errorId}
                        </span>
                        <Badge tone={severityTone(log.severity)} className="uppercase">
                          {log.severity}
                        </Badge>
                        <Badge tone={isResolved ? 'success' : 'neutral'}>
                          {isResolved ? 'Resolved' : 'Open'}
                        </Badge>
                        <span className="font-mono text-[12px] font-medium text-brand bg-brand-soft px-2 py-0.5 rounded-control">
                          {log.context}
                        </span>
                        {route && (
                          <span className="font-mono text-[12px] text-ink-secondary bg-subtle border border-line px-2 py-0.5 rounded-control">
                            {route}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[12px] text-ink-muted shrink-0">
                        <span className="num">{new Date(log.createdAt).toLocaleString()}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-ink-muted transition-transform ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                          strokeWidth={1.75}
                        />
                      </div>
                    </div>

                    <p
                      className={`font-medium break-words ${
                        isResolved ? 'text-ink-muted line-through' : 'text-ink'
                      } ${isExpanded ? '' : 'line-clamp-2'}`}
                    >
                      {log.rawMessage}
                    </p>

                    {log.resolutionNote && !isExpanded && (
                      <p className="text-[13px] text-status-success bg-status-success-bg border border-status-success-border px-3 py-1.5 rounded-control">
                        <strong className="font-semibold">Note:</strong> {log.resolutionNote}
                      </p>
                    )}
                  </div>

                  {/* Expanded Technical Details & Triage Controls */}
                  {isExpanded && (
                    <div className="border-t border-line bg-surface p-4 space-y-4">
                      <div className="space-y-1.5">
                        <p className="text-[12px] font-medium text-ink-muted">
                          Full Technical Message / Stack Trace
                        </p>
                        <pre className="p-3.5 rounded-control bg-ink text-white text-[12px] font-mono overflow-x-auto whitespace-pre-wrap break-words max-h-60">
                          {log.rawMessage}
                        </pre>
                      </div>

                      {log.details && Object.keys(log.details).length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[12px] font-medium text-ink-muted">
                            Captured Request &amp; Device Metadata (
                            {log.source === 'local' ? 'Local Buffer' : 'Supabase DB'})
                          </p>
                          <pre className="p-3 rounded-control bg-subtle border border-line text-[12px] text-ink-secondary overflow-x-auto font-mono">
                            {JSON.stringify(log.details, null, 2)}
                          </pre>
                        </div>
                      )}

                      {/* Resolution Note & Action Buttons */}
                      <div className="pt-3 border-t border-line space-y-3">
                        <Input
                          type="text"
                          value={draftNote}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [log.errorId]: e.target.value,
                            }))
                          }
                          placeholder="Optional resolution note (e.g. Fixed SQL grant / Retried order)..."
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              variant={isResolved ? 'secondary' : 'primary'}
                              size="sm"
                              onClick={() =>
                                resolveErrorLog(
                                  log.errorId,
                                  isResolved ? 'open' : 'resolved',
                                  draftNote
                                )
                              }
                            >
                              {isResolved ? (
                                <>
                                  <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                                  <span>Reopen Error</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                                  <span>Mark Resolved</span>
                                </>
                              )}
                            </Button>

                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleCopyDebugReport(log)}
                            >
                              {copiedId === log.errorId ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-status-success" strokeWidth={1.75} />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                                  <span>Copy Debug Report</span>
                                </>
                              )}
                            </Button>
                          </div>

                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => deleteErrorLog(log.errorId)}
                            className="text-status-danger border-status-danger-border bg-status-danger-bg hover:bg-status-danger-bg"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Delete</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
