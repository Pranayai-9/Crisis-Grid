import React, { createContext, useContext, useState } from 'react';

export type UserRole =
  | 'SYSTEM_ADMIN'
  | 'EOC_OPERATOR'
  | 'RESOURCE_COORDINATOR'
  | 'DM_OFFICER'
  | 'FIELD_RESPONDER'
  | 'RESEARCHER'
  | 'DEMO_VISITOR';

export interface RoleDefinition {
  id: UserRole;
  label: string;
  accessSummary: string;
  readOnly: boolean;
}

export const ROLE_DEFINITIONS: RoleDefinition[] = [
  {
    id: 'EOC_OPERATOR',
    label: 'District EOC Operator',
    accessSummary: 'Situational awareness, incident management, digital twin & recommendations',
    readOnly: false
  },
  {
    id: 'RESOURCE_COORDINATOR',
    label: 'Resource Coordinator',
    accessSummary: 'Resource inventory, allocation optimization and dispatch workflows',
    readOnly: false
  },
  {
    id: 'DM_OFFICER',
    label: 'Disaster Management Officer',
    accessSummary: 'District-wide monitoring, priority intelligence & operational oversight',
    readOnly: false
  },
  {
    id: 'FIELD_RESPONDER',
    label: 'Field Responder',
    accessSummary: 'Assigned incidents, route intelligence and field status updates',
    readOnly: false
  },
  {
    id: 'RESEARCHER',
    label: 'Researcher / Analyst',
    accessSummary: 'Simulation control, mission replay, ML analytics & evaluation',
    readOnly: false
  },
  {
    id: 'SYSTEM_ADMIN',
    label: 'System Administrator',
    accessSummary: 'Full system configuration, data sources, audit logs & permissions',
    readOnly: false
  },
  {
    id: 'DEMO_VISITOR',
    label: 'Demo Visitor (Read-Only)',
    accessSummary: 'Read-only synthetic Varuna Digital Twin & scenario exploration',
    readOnly: true
  }
];

export type PortalView = 'LANDING' | 'LOGIN' | 'APP';

export interface AuthUser {
  name: string;
  role: UserRole;
  roleLabel: string;
  readOnly: boolean;
}

interface AuthContextType {
  portalView: PortalView;
  setPortalView: (view: PortalView) => void;
  user: AuthUser | null;
  loginAsRole: (role: UserRole, displayName?: string) => void;
  enterReadOnlyDemo: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [portalView, setPortalView] = useState<PortalView>('LANDING');
  const [user, setUser] = useState<AuthUser | null>(null);

  const loginAsRole = (role: UserRole, displayName?: string) => {
    const def = ROLE_DEFINITIONS.find((r) => r.id === role) ?? ROLE_DEFINITIONS[0];
    setUser({
      name: displayName?.trim() || def.label,
      role: def.id,
      roleLabel: def.label,
      readOnly: def.readOnly
    });
    setPortalView('APP');
  };

  const enterReadOnlyDemo = () => {
    loginAsRole('DEMO_VISITOR', 'Public Demo Visitor');
  };

  const logout = () => {
    setUser(null);
    setPortalView('LANDING');
  };

  return (
    <AuthContext.Provider
      value={{
        portalView,
        setPortalView,
        user,
        loginAsRole,
        enterReadOnlyDemo,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
