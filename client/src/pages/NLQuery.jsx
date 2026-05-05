import { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import {
  Search, SendHorizontal, Trash2, Sparkles, Zap, SearchX, AlertTriangle, Lightbulb,
  Users, UserCog, CalendarDays, CreditCard, ArrowRight, Download, FileSpreadsheet
} from 'lucide-react';

const TABLE_ICONS = {
  patients: <Users size={18} />,
  doctors: <UserCog size={18} />,
  appointments: <CalendarDays size={18} />,
  billing: <CreditCard size={18} />
};

// ═══════════════ EXPORT UTILITIES ═══════════════

function exportResultPDF(data, columns, queryText, tableName) {
  const headers = columns.map(c => formatColName(c));
  const rows = data.map(row =>
    columns.map(col => {
      const val = row[col];
      if (val === null || val === undefined) return '—';
      if (col === 'amount') return `₹${Number(val).toLocaleString('en-IN')}`;
      return String(val);
    })
  );

  const headerRow = headers.map(h => `<th>${h}</th>`).join('');
  const bodyRows = rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');

  const html = `<!DOCTYPE html>
<html><head><title>Smart Query Results</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1a1a2e; }
  h1 { color: #6366f1; font-size: 20px; margin-bottom: 4px; }
  .query { color: #666; font-size: 13px; margin-bottom: 4px; font-style: italic; }
  .subtitle { color: #888; font-size: 11px; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th { background: #6366f1; color: white; padding: 10px 8px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
  td { padding: 8px; border-bottom: 1px solid #e5e7eb; }
  tr:nth-child(even) { background: #f8f9ff; }
  .footer { margin-top: 24px; font-size: 10px; color: #999; text-align: center; border-top: 1px solid #e5e7eb; padding-top: 12px; }
  @media print { body { padding: 0; } }
</style></head><body>
  <h1>🔍 Smart Query Results${tableName ? ' — ' + tableName : ''}</h1>
  <p class="query">"${queryText}"</p>
  <p class="subtitle">Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'full' })} • ${data.length} record${data.length !== 1 ? 's' : ''}</p>
  <table><thead><tr>${headerRow}</tr></thead><tbody>${bodyRows}</tbody></table>
  <div class="footer">Hospital Management System — Smart Query Export</div>
</body></html>`;

  const printWindow = window.open('', '_blank');
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => printWindow.print(), 400);
}

function exportResultExcel(data, columns, queryText) {
  const headers = columns.map(c => formatColName(c));
  const rows = data.map(row =>
    columns.map(col => {
      const val = row[col];
      if (val === null || val === undefined) return '';
      if (typeof val === 'string' && (val.includes(',') || val.includes('"'))) return `"${val.replace(/"/g, '""')}"`;
      return String(val);
    })
  );

  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Smart_Query_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function formatColName(col) {
  return col.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export default function NLQuery() {
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const resultsEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    api.nlqSuggestions().then(setSuggestions).catch(() => {});
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    resultsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  const handleSubmit = async (q = query) => {
    const trimmed = (q || '').trim();
    if (!trimmed || loading) return;

    setShowSuggestions(false);
    setLoading(true);
    const newEntry = { query: trimmed, loading: true, result: null, timestamp: new Date() };
    setHistory(prev => [...prev, newEntry]);
    setQuery('');

    try {
      const result = await api.nlqQuery(trimmed);
      setHistory(prev => prev.map((h, i) =>
        i === prev.length - 1 ? { ...h, loading: false, result } : h
      ));
    } catch (err) {
      setHistory(prev => prev.map((h, i) =>
        i === prev.length - 1
          ? { ...h, loading: false, result: { success: false, message: err.message } }
          : h
      ));
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSuggestionClick = (q) => {
    setQuery(q);
    handleSubmit(q);
  };

  const clearHistory = () => {
    setHistory([]);
    setShowSuggestions(true);
  };

  const getColumnHeaders = (data) => {
    if (!data || data.length === 0) return [];
    return Object.keys(data[0]);
  };

  const formatColumnName = (col) => {
    return col.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  };

  const formatCellValue = (val, col) => {
    if (val === null || val === undefined) return '—';
    if (col === 'amount') return `₹${Number(val).toLocaleString('en-IN')}`;
    if (typeof val === 'string' && val.length > 80) return val.substring(0, 80) + '…';
    return String(val);
  };

  const getCategoryIcon = (category) => {
    const icons = { Patients: <Users size={14} />, Doctors: <UserCog size={14} />, Appointments: <CalendarDays size={14} />, Billing: <CreditCard size={14} /> };
    return icons[category] || <Search size={14} />;
  };

  return (
    <div className="page nlq-page" id="nlq-page">
      <div className="page-header">
        <div>
          <h1><Search size={28} style={{marginRight: 8, verticalAlign: 'middle'}} /> Smart Query</h1>
          <p className="page-subtitle">Ask questions in plain English — I'll find the data for you</p>
        </div>
        {history.length > 0 && (
          <button className="btn btn-secondary" onClick={clearHistory} id="nlq-clear-btn">
            <Trash2 size={14} /> Clear History
          </button>
        )}
      </div>

      {/* Suggestions Panel */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="nlq-suggestions" id="nlq-suggestions">
          <div className="nlq-suggestions-header">
            <span className="nlq-sparkle"><Sparkles size={22} /></span>
            <h3>Try asking something like...</h3>
          </div>
          <div className="nlq-suggestion-grid">
            {suggestions.map((cat) => (
              <div key={cat.category} className="nlq-suggestion-category">
                <div className="nlq-category-title">
                  <span>{getCategoryIcon(cat.category)}</span>
                  <span>{cat.category}</span>
                </div>
                <div className="nlq-category-queries">
                  {cat.queries.map((q) => (
                    <button
                      key={q}
                      className="nlq-suggestion-chip"
                      onClick={() => handleSuggestionClick(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Conversation History */}
      <div className="nlq-conversation" id="nlq-conversation">
        {history.map((entry, idx) => (
          <div key={idx} className="nlq-exchange">
            {/* User Query */}
            <div className="nlq-user-msg">
              <div className="nlq-msg-avatar nlq-user-avatar-bubble">You</div>
              <div className="nlq-msg-content nlq-user-bubble">
                <p>{entry.query}</p>
                <span className="nlq-timestamp">
                  {entry.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>

            {/* AI Response */}
            <div className="nlq-ai-msg">
              <div className="nlq-msg-avatar nlq-ai-avatar-bubble">AI</div>
              <div className="nlq-msg-content nlq-ai-bubble">
                {entry.loading ? (
                  <div className="nlq-typing">
                    <div className="nlq-typing-dot"></div>
                    <div className="nlq-typing-dot"></div>
                    <div className="nlq-typing-dot"></div>
                  </div>
                ) : entry.result?.success ? (
                  <div className="nlq-result">
                    {/* Filters Applied */}
                    <div className="nlq-filters-applied">
                      <span className="nlq-result-icon">{TABLE_ICONS[entry.result.tableName] || <Search size={18} />}</span>
                      <span className="nlq-result-table">{entry.result.table}</span>
                      <span className="nlq-result-badge">{entry.result.total} result{entry.result.total !== 1 ? 's' : ''}</span>
                    </div>
                    {entry.result.filters && entry.result.filters.length > 0 && (
                      <div className="nlq-filter-tags">
                        {entry.result.filters.map((f, fi) => (
                          <span key={fi} className="nlq-filter-tag"><Zap size={10} /> {f}</span>
                        ))}
                      </div>
                    )}

                    {/* Data Table */}
                    {entry.result.isCount ? (
                      <div className="nlq-count-result">
                        <span className="nlq-count-number">{entry.result.total}</span>
                        <span className="nlq-count-label">Total Records</span>
                      </div>
                    ) : entry.result.data && entry.result.data.length > 0 ? (
                      <>
                      <div className="nlq-table-wrapper">
                        <table className="nlq-data-table">
                          <thead>
                            <tr>
                              {getColumnHeaders(entry.result.data).map(col => (
                                <th key={col}>{formatColumnName(col)}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {entry.result.data.map((row, ri) => (
                              <tr key={ri}>
                                {getColumnHeaders(entry.result.data).map(col => (
                                  <td key={col} className={
                                    col === 'name' || col === 'patient_name' || col === 'doctor_name' ? 'name-cell' :
                                    col === 'amount' ? 'amount-cell' : ''
                                  }>
                                    {col === 'status' || col === 'payment_status' || col === 'gender' || col === 'availability' ? (
                                      <span className={`badge badge-${String(row[col]).toLowerCase()}`}>{row[col]}</span>
                                    ) : (
                                      formatCellValue(row[col], col)
                                    )}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="nlq-export-bar">
                        <button className="btn btn-export btn-pdf btn-sm" onClick={() => exportResultPDF(entry.result.data, getColumnHeaders(entry.result.data), entry.query, entry.result.table)} title="Download as PDF">
                          <Download size={13} /> PDF
                        </button>
                        <button className="btn btn-export btn-excel btn-sm" onClick={() => exportResultExcel(entry.result.data, getColumnHeaders(entry.result.data), entry.query)} title="Export to Excel">
                          <FileSpreadsheet size={13} /> Excel
                        </button>
                      </div>
                      </>
                    ) : (
                      <div className="nlq-no-results">
                        <SearchX size={32} />
                        <p>No records found matching your query.</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="nlq-error-result">
                    <p className="nlq-error-text"><AlertTriangle size={14} style={{verticalAlign:'middle', marginRight:4}} /> {entry.result?.message || 'Something went wrong.'}</p>
                    {entry.result?.suggestions && (
                      <div className="nlq-error-suggestions">
                        <p>Try one of these:</p>
                        {entry.result.suggestions.map((s, si) => (
                          <button key={si} className="nlq-suggestion-chip" onClick={() => handleSuggestionClick(s)}>
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        <div ref={resultsEndRef} />
      </div>

      {/* Input Area */}
      <div className="nlq-input-area" id="nlq-input-area">
        <div className="nlq-input-glow"></div>
        <div className="nlq-input-container">
          <input
            ref={inputRef}
            type="text"
            className="nlq-input"
            placeholder="Ask anything about patients, doctors, appointments, or billing..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
            id="nlq-search-input"
          />
          <button
            className="nlq-send-btn"
            onClick={() => handleSubmit()}
            disabled={!query.trim() || loading}
            id="nlq-send-btn"
          >
            {loading ? (
              <span className="nlq-send-spinner"></span>
            ) : (
              <SendHorizontal size={20} />
            )}
          </button>
        </div>
        <p className="nlq-hint">
          <Lightbulb size={11} style={{verticalAlign:'middle', marginRight:3}} /> Tip: Try "Show all patients above age 50" or "List appointments for Dr. Mehta today"
        </p>
      </div>
    </div>
  );
}
