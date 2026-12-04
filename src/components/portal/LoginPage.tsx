import React, { useState } from 'react';
import { Shield, ArrowLeft, Lock, Eye, UserCheck } from 'lucide-react';
import { ROLE_DEFINITIONS, UserRole, useAuth } from '../../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { setPortalView, loginAsRole, enterReadOnlyDemo } = useAuth();
  const [selectedRole, setSelectedRole] = useState<UserRole>('EOC_OPERATOR');
  const [displayName, setDisplayName] = useState('A. Sharma (District EOC)');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginAsRole(selectedRole, displayName);
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F4F6] flex flex-col justify-center items-center p-4 font-sans">
      <div className="w-full max-w-3xl rounded-2xl border border-[#2A2F3A] bg-[#121419] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#171A21] border-b border-[#2A2F3A] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-amber-400" />
            <div>
              <div className="text-sm font-bold tracking-tight text-white">
                CRISISGRID · OPERATOR ACCESS
              </div>
              <div className="text-[10px] font-mono text-[#6E7685] uppercase">
                Role-Based Command Centre Authentication
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPortalView('LANDING')}
            className="flex items-center gap-1.5 text-xs font-mono text-[#A1A8B3] hover:text-amber-300 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Portal</span>
          </button>
        </div>

        {/* Prototype Auth Notice */}
        <div className="px-6 py-2.5 bg-amber-500/10 border-b border-amber-500/25 text-[11px] font-mono text-amber-300 flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>
            PROTOTYPE DEVELOPMENT AUTHENTICATION: Local role-verification simulation for Varuna
            District demonstration (not production SSO).
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A1A8B3] mb-1.5">
              Operator Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Enter operator name"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D10] border border-[#2A2F3A] text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <div className="text-[11px] font-mono uppercase text-[#A1A8B3] mb-2">
              Select Operational Role
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ROLE_DEFINITIONS.map((role) => {
                const active = selectedRole === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRole(role.id)}
                    className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                      active
                        ? 'bg-[#1E222B] border-amber-500/70'
                        : 'bg-[#171A21] border-[#2A2F3A] hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{role.label}</span>
                      {role.readOnly && (
                        <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[9px] font-mono text-zinc-300">
                          READ-ONLY
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#A1A8B3] mt-1 leading-snug">
                      {role.accessSummary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2A2F3A]">
            <button
              type="button"
              onClick={enterReadOnlyDemo}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#171A21] border border-[#2A2F3A] hover:border-zinc-500 text-xs font-mono text-zinc-200 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-amber-400" />
              <span>Explore Read-Only Demo</span>
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0B0D10] text-xs font-mono font-bold cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              <span>Enter Operational Command Centre</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
