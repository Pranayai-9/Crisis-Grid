import React, { useState } from 'react';
import {
  Inbox,
  CheckCircle2,
  SlidersHorizontal,
  XCircle,
  Eye,
  ShieldCheck,
  Clock
} from 'lucide-react';
import { BackupPlan, HitlAuditEntry } from '../../engine/tacticalOperationsEngine';

interface HitlBriefBoxProps {
  plans: BackupPlan[];
  previewPlanId: string | null;
  onTogglePreview: (planId: string) => void;
  onAuthorize: (
    plan: BackupPlan,
    action: 'APPROVED' | 'MODIFIED' | 'REJECTED',
    qty: number,
    notes: string
  ) => void;
  auditLog: HitlAuditEntry[];
}

export const HitlBriefBox: React.FC<HitlBriefBoxProps> = ({
  plans,
  previewPlanId,
  onTogglePreview,
  onAuthorize,
  auditLog
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [customQty, setCustomQty] = useState<number>(0);
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});

  const pendingCount = plans.filter((p) => p.status === 'PENDING').length;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden font-mono">
      {/* Header */}
      <div className="px-3 py-2.5 bg-[#04283d] border-b border-[#1e3a5f] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Inbox className="w-4 h-4 text-[#f6c51b]" />
          <span className="text-xs font-bold text-[#e7eef4]">HITL BRIEF BOX</span>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
            pendingCount > 0 ? 'bg-[#cd0d0d] text-white' : 'bg-[#24a850]/20 text-emerald-300 border border-[#24a850]'
          }`}
        >
          {pendingCount} Pending Auth
        </span>
      </div>

      {/* Scrollable Brief Cards + Audit Trail */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {plans.length === 0 ? (
          <div className="p-4 rounded-lg border border-[#1e3a5f] bg-[#04283d] text-[11px] text-[#92e6e4]">
            No active resource shortages or corridor isolations requiring backup authorization.
          </div>
        ) : (
          plans.map((plan) => {
            const isPending = plan.status === 'PENDING';
            const isPreview = previewPlanId === plan.planId;
            const isEditing = editingId === plan.planId;

            return (
              <div
                key={plan.planId}
                className={`rounded-xl border p-2.5 space-y-2 ${
                  plan.urgencyLevel === 'CRITICAL' && isPending
                    ? 'bg-[#280b14] border-[#cd0d0d]'
                    : isPending
                    ? 'bg-[#04283d] border-[#f6b622]/70'
                    : 'bg-[#021926] border-[#1e3a5f] opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-wider">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold ${
                          plan.urgencyLevel === 'CRITICAL'
                            ? 'bg-[#cd0d0d] text-white'
                            : 'bg-[#f6b622] text-[#011926]'
                        }`}
                      >
                        {plan.urgencyLevel}
                      </span>
                      <span className="text-[#92e6e4]">{plan.strategyType}</span>
                    </div>
                    <div className="text-[11px] font-bold text-white mt-1">
                      [{plan.affectedZone}] {plan.skuName}
                    </div>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                      plan.status === 'APPROVED' || plan.status === 'MODIFIED'
                        ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300'
                        : plan.status === 'REJECTED'
                        ? 'bg-slate-900 border-slate-600 text-slate-400'
                        : 'bg-amber-950/80 border-amber-500 text-amber-200'
                    }`}
                  >
                    {plan.status}
                  </span>
                </div>

                <div className="text-[10px] text-slate-300 leading-relaxed">
                  {plan.triggerReason}
                </div>

                <div className="p-2 rounded bg-[#011926] border border-[#1e3a5f] text-[10px] space-y-1">
                  <div className="text-[#38bdf8] font-semibold">{plan.summary}</div>
                  <div className="flex items-center justify-between text-[9.5px] text-slate-300">
                    <span className="text-rose-300">{plan.primaryEtaLabel}</span>
                    <span className="text-emerald-300">{plan.backupEtaLabel}</span>
                  </div>
                  <div className="text-[9.5px] text-cyan-200">
                    Qty: {plan.proposedQuantity} · Risk Reduction: -{plan.projectedRiskReductionPct}%
                  </div>
                </div>

                {/* Preview Route on Zonal Map */}
                <button
                  type="button"
                  onClick={() => onTogglePreview(plan.planId)}
                  className={`w-full py-1 rounded border text-[10px] inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    isPreview
                      ? 'bg-purple-500/25 border-purple-400 text-purple-200 font-bold'
                      : 'bg-[#011926] border-[#1e3a5f] text-[#c084fc] hover:border-purple-400/70'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  {isPreview ? 'Hide Backup Route Preview' : 'Preview Backup Route on Zonal Map'}
                </button>

                {isPending && (
                  <div className="space-y-1.5 pt-1 border-t border-[#1e3a5f]">
                    {isEditing && (
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className="text-[#92e6e4]">Qty:</span>
                        <input
                          type="number"
                          min={1}
                          value={customQty}
                          onChange={(e) => setCustomQty(Math.max(1, Number(e.target.value)))}
                          className="w-20 px-1.5 py-0.5 rounded bg-[#011926] border border-[#38bdf8] text-white"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      placeholder="Operator authorization / rejection note..."
                      value={notesMap[plan.planId] ?? ''}
                      onChange={(e) =>
                        setNotesMap((prev) => ({ ...prev, [plan.planId]: e.target.value }))
                      }
                      className="w-full px-2 py-1 rounded bg-[#011926] border border-[#1e3a5f] text-[10px] text-white placeholder:text-slate-500"
                    />

                    <div className="grid grid-cols-3 gap-1.5 text-[9.5px]">
                      <button
                        type="button"
                        onClick={() =>
                          onAuthorize(
                            plan,
                            isEditing ? 'MODIFIED' : 'APPROVED',
                            isEditing ? customQty : plan.proposedQuantity,
                            notesMap[plan.planId] ?? ''
                          )
                        }
                        className="py-1.5 px-1 rounded bg-[#24a850] hover:bg-emerald-500 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {isEditing ? 'Commit' : 'Authorize'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!isEditing) {
                            setEditingId(plan.planId);
                            setCustomQty(plan.proposedQuantity);
                          } else {
                            setEditingId(null);
                          }
                        }}
                        className="py-1.5 px-1 rounded bg-[#04283d] border border-[#38bdf8]/60 text-[#38bdf8] hover:bg-[#38bdf8]/15 font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        Modify
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAuthorize(
                            plan,
                            'REJECTED',
                            0,
                            notesMap[plan.planId] || 'Rejected by EOC Commander'
                          )
                        }
                        className="py-1.5 px-1 rounded bg-[#04283d] border border-rose-500/60 text-rose-300 hover:bg-rose-950/60 font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" />
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Signed HITL Audit Log */}
        {auditLog.length > 0 && (
          <div className="pt-2 border-t border-[#1e3a5f] space-y-1.5">
            <div className="text-[10px] font-bold text-[#92e6e4] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              SIGNED HITL AUDIT TRAIL ({auditLog.length})
            </div>
            {auditLog.slice(0, 6).map((entry) => (
              <div
                key={entry.id}
                className="p-2 rounded bg-[#04283d] border border-[#1e3a5f] text-[9.5px] space-y-0.5"
              >
                <div className="flex items-center justify-between text-[#38bdf8] font-bold">
                  <span>
                    [{entry.action}] {entry.planId}
                  </span>
                  <span className="text-[#6d91b0] inline-flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5" />
                    {entry.operatorId}
                  </span>
                </div>
                <div className="text-slate-300">{entry.summary}</div>
                {entry.notes && <div className="text-slate-400 italic">Note: {entry.notes}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
