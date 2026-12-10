import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type ThemeMode = 'light' | 'dark' | 'system';
type LayoutDensity = 'compact' | 'comfortable';
type SidebarStyle = 'full' | 'collapsed';

export interface UserProfile {
  name: string;
  email: string;
  avatarUrl: string;
  jobTitle: string;
  role: string;
  phone: string;
  location: string;
  workspace: string;
  workspaceRole: string;
  bio: string;
}

export interface AccountContact {
  id?: number;
  isNew?: boolean;
  title: string;
  first_name: string;
  last_name: string;
  job_title: string;
  phone: string;
  fax: string;
  mobile: string;
  email: string;
  remarks: string;
}

export interface AccountBank {
  id?: number;
  isNew?: boolean;
  b_name: string;
  address: string;
  b_account_no: string;
  swift: string;
  blz: string;
  bic: string;
  iban: string;
}

export interface Account {
  id: string;
  com_code: string;
  com_name: string;
  com_displayname: string;
  cust_supp: string;
  com_ustid: string;
  tax_no: string;
  com_credit_days: string;
  com_sales_person: string;
  com_no_tax: string;
  com_street: string;
  com_state: string;
  com_country: string;
  com_city: string;
  com_zip: string;
  com_email: string;
  com_fax: string;
  com_phone: string;
  com_mobile: string;
  com_remarks: string;
  contacts: AccountContact[];
  banks: AccountBank[];
  createdAt: string;
  
  // Legacy fields for table backward compatibility during transition if needed
  name?: string;
  industry?: string;
  website?: string;
  location?: string;
  opportunitiesCount?: number;
  pipelineValue?: number;
  assignedRep?: string;
}

const createDefaultAccount = (id: string, name: string): Account => ({
  id,
  com_code: id,
  com_name: name,
  com_displayname: name,
  cust_supp: '1',
  com_ustid: '',
  tax_no: '',
  com_credit_days: '30',
  com_sales_person: '1',
  com_no_tax: '',
  com_street: '',
  com_state: '',
  com_country: 'NL',
  com_city: '',
  com_zip: '',
  com_email: '',
  com_fax: '',
  com_phone: '',
  com_mobile: '',
  com_remarks: '',
  contacts: [],
  banks: [],
  createdAt: new Date().toISOString().split('T')[0],
  name,
  industry: 'Technology',
  website: 'www.example.com',
  location: 'Unknown',
  opportunitiesCount: Math.floor(Math.random() * 5),
  pipelineValue: Math.floor(Math.random() * 50000)
});

const initialAccounts: Account[] = [
  createDefaultAccount('ACC-201', 'Acme Corporation'),
  createDefaultAccount('ACC-202', 'Nexus Logistics'),
  createDefaultAccount('ACC-203', 'Global Solutions Group'),
  createDefaultAccount('ACC-204', 'Dutch Trading Company'),
  createDefaultAccount('ACC-205', 'Vanguard Industrial')
];

interface ThemeState {
  mode: ThemeMode;
  primaryColor: string;
  density: LayoutDensity;
  sidebarStyle: SidebarStyle;
  isSidebarOpen: boolean;
  isRightPanelOpen: boolean;
  user: UserProfile;
  setMode: (mode: ThemeMode) => void;
  setPrimaryColor: (color: string) => void;
  setDensity: (density: LayoutDensity) => void;
  setSidebarStyle: (style: SidebarStyle) => void;
  toggleSidebar: () => void;
  toggleRightPanel: () => void;
  updateUserProfile: (user: Partial<UserProfile>) => void;
  accounts: Account[];
  addAccount: (account: Account) => void;
  updateAccount: (id: string, updatedAccount: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
}

export const useStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: 'light',
      primaryColor: '#f43f5e', // Rose
      density: 'comfortable',
      sidebarStyle: 'full',
      isSidebarOpen: true,
      isRightPanelOpen: false,
      user: {
        name: 'Rani javaji',
        email: 'rani.javaji@indra.erp',
        avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
        jobTitle: 'Inventory Manager',
        role: 'Operations Admin',
        phone: '+49 170 9876543',
        location: 'Frankfurt, DE',
        workspace: 'igrid-muthu/indra_erp_fe',
        workspaceRole: 'Workspace Owner',
        bio: 'Lead Inventory Manager at Indra ERP. Passionate about supply chain optimization, analytics, and operational efficiency.',
      },
      setMode: (mode) => {
        if (typeof window !== 'undefined') {
          const root = window.document.documentElement;
          root.classList.remove('light', 'dark');
          if (mode === 'system') {
            const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
            root.classList.add(systemTheme);
          } else {
            root.classList.add(mode);
          }
        }
        set({ mode });
      },
      setPrimaryColor: (primaryColor) => set({ primaryColor }),
      setDensity: (density) => set({ density }),
      setSidebarStyle: (sidebarStyle) => set({ sidebarStyle }),
      toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
      toggleRightPanel: () => set((state) => ({ isRightPanelOpen: !state.isRightPanelOpen })),
      updateUserProfile: (updatedUser) => set((state) => ({
        user: { ...state.user, ...updatedUser }
      })),
      accounts: initialAccounts,
      addAccount: (account) => set((state) => ({ accounts: [...state.accounts, account] })),
      updateAccount: (id, updatedAccount) => set((state) => ({
        accounts: state.accounts.map(acc => acc.id === id ? { ...acc, ...updatedAccount } : acc)
      })),
      deleteAccount: (id) => set((state) => ({
        accounts: state.accounts.filter(acc => acc.id !== id)
      })),
    }),
    {
      name: 'app-theme-store',
      partialize: (state) => ({
        mode: state.mode,
        primaryColor: state.primaryColor,
        density: state.density,
        sidebarStyle: state.sidebarStyle,
        isSidebarOpen: state.isSidebarOpen,
        user: state.user,
      }),
    }
  )
);
