import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  Link2,
  RefreshCw,
} from 'lucide-react';
import { api } from '../lib/api';
import type { DocumentSource, RagResponse } from '../types';
import { ErrorBanner, LoadingSkeleton } from '../components/Feedback';
import { StatusBadge } from '../components/StatusBadge';

export const RagView: React.FC = () => {
  const [data, setData] = useState<RagResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [reindexing, setReindexing] = useState(false);
  const [reconnectingId, setReconnectingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.getRag());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load RAG pipeline data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleReindex = async () => {
    setReindexing(true);
    setError(null);
    try {
      const updated = await api.reindexRag();
      setData(updated);
      showToast('Re-index completed across all active document sources.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-index failed.');
    } finally {
      setReindexing(false);
    }
  };

  const handleReconnect = async (source: DocumentSource) => {
    setReconnectingId(source.id);
    try {
      const updated = await api.reconnectRagSource(source.id);
      setData(updated);
      showToast(`Reconnected "${source.name}" successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reconnect failed.');
    } finally {
      setReconnectingId(null);
    }
  };

  if (loading) return <LoadingSkeleton label="Loading RAG ingestion pipeline…" />;
  if (error && !data) {
    return <ErrorBanner message={error} onRetry={() => void load()} />;
  }
  if (!data) return null;

  const { vectorStore } = data;
  const memPct = Math.round((vectorStore.memoryUsedGb / vectorStore.memoryTotalGb) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            RAG & vector docs
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Embedding pipeline, document source health, and pgvector index telemetry
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleReindex()}
          disabled={reindexing}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#818CF8] disabled:opacity-60 sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${reindexing ? 'animate-spin' : ''}`} />
          {reindexing ? 'Re-indexing…' : 'Re-index all'}
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3.5 py-2.5 text-xs text-[#6EE7B7]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {/* 5-step Horizontal Ingestion Pipeline Funnel */}
      <section className="rounded-xl border border-[#232A3D] bg-[#131826] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Ingestion pipeline</h2>
          <span className="font-mono text-xs text-slate-400">
            SOURCES → PARSED → CHUNKED → EMBEDDED → INDEXED
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          {data.pipeline.map((stage, index) => (
            <div key={stage.key} className="relative flex items-center gap-2">
              <div className="w-full rounded-xl border border-[#232A3D] bg-[#0B0E17] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold tracking-wider text-[#818CF8]">
                    {stage.key}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {stage.conversionPct}%
                  </span>
                </div>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-white">
                  {stage.count.toLocaleString()}
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#131826]">
                  <div
                    className="h-full rounded-full bg-[#6366F1]"
                    style={{ width: `${Math.max(25, 100 - index * 8)}%` }}
                  />
                </div>
                <p className="mt-2 font-mono text-[11px] text-slate-400">
                  avg {stage.avgLatency}
                </p>
              </div>
              {index < data.pipeline.length - 1 && (
                <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-600 md:block" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Main Content: Document Sources Table + Vector Store Health Card */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-xl border border-[#232A3D] bg-[#131826] xl:col-span-2">
          <div className="flex items-center justify-between border-b border-[#232A3D] px-5 py-4">
            <h2 className="text-base font-semibold text-white">Document sources</h2>
            <span className="text-xs text-slate-400">
              {data.indexedSourcesCount} of {data.sources.length} active
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#232A3D] text-xs font-medium text-slate-400">
                  <th className="px-5 py-3">Source</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3 text-right">Chunks</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Last indexed</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232A3D]">
                {data.sources.map((src) => {
                  const isMissingDocs = src.status === 'needs_docs';
                  const isDisconnected = src.status === 'disconnected';
                  return (
                    <tr key={src.id} className="hover:bg-[#0F131F]/60">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-white">{src.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {src.location}
                        </div>
                        {src.warning && (
                          <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2 py-0.5 text-[11px] text-[#FCD34D]">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span>{src.warning}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-300 whitespace-nowrap">
                        {src.type}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-300">
                        {src.chunks.toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5">
                        {isMissingDocs ? (
                          <StatusBadge tone="degraded" label="Missing docs" />
                        ) : isDisconnected ? (
                          <StatusBadge tone="failed" label="Disconnected" />
                        ) : (
                          <StatusBadge tone="healthy" label="Indexed" />
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs text-slate-400 whitespace-nowrap">
                        {src.lastIndexed}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {src.type === 'Google Drive' && isDisconnected ? (
                          <button
                            type="button"
                            onClick={() => void handleReconnect(src)}
                            disabled={reconnectingId === src.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1 text-xs font-medium text-[#FCD34D] transition-colors hover:bg-[#F59E0B]/20 cursor-pointer"
                          >
                            <Link2 className="h-3 w-3" />
                            {reconnectingId === src.id ? 'Connecting…' : 'Reconnect'}
                          </button>
                        ) : isMissingDocs ? (
                          <span className="text-xs text-[#FBBF24]">Add /docs</span>
                        ) : (
                          <span className="text-xs text-slate-500">Synced</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Vector Store Health Card */}
        <div className="rounded-xl border border-[#232A3D] bg-[#131826] p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg bg-[#6366F1]/15 p-2 text-[#818CF8]">
                <Database className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-white">Vector store health</h2>
                <p className="font-mono text-xs text-slate-400">
                  {vectorStore.indexName} · {vectorStore.dimensions.toLocaleString()} dimensions
                </p>
              </div>
            </div>
            <StatusBadge tone="healthy" label="Healthy" />
          </div>

          <div className="mt-5 divide-y divide-[#232A3D]">
            <div className="flex items-center justify-between py-3">
              <span className="text-xs text-slate-400">Query latency p95</span>
              <span className="font-mono text-sm font-medium text-white">
                {vectorStore.queryLatencyP95Ms} ms
              </span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-xs text-slate-400">Recall@10</span>
              <span className="font-mono text-sm font-medium text-[#34D399]">
                {vectorStore.recallAt10Pct}%
              </span>
            </div>
            <div className="py-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Memory in use</span>
                <span className="font-mono text-sm font-medium text-white">
                  {vectorStore.memoryUsedGb} / {vectorStore.memoryTotalGb} GB
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0E17]">
                <div
                  className="h-full rounded-full bg-[#6366F1]"
                  style={{ width: `${memPct}%` }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-xs text-slate-400">Shards</span>
              <span className="font-mono text-sm font-medium text-white">
                {vectorStore.shardsHealthy} / {vectorStore.shardsTotal} online
              </span>
            </div>
            <div className="flex items-center justify-between pt-3">
              <span className="text-xs text-slate-400">Freshness</span>
              <span className="font-mono text-sm font-medium text-slate-200">
                {vectorStore.freshness}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
