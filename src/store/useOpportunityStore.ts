import { create } from 'zustand';
import { Opportunity } from '@/types/marketing';

interface OpportunityState {
  opportunities: Opportunity[];
  setOpportunities: (opportunities: Opportunity[]) => void;
  addOpportunity: (opportunity: Opportunity) => void;
  deleteOpportunity: (id: string) => void;
  updateOpportunity: (id: string, updatedOpp: Partial<Opportunity>) => void;
}

const initialOpportunities: Opportunity[] = [
  {
    id: 'OPP-401',
    name: 'Standard Supply Agreement',
    account: 'Acme Corporation',
    stage: 'Negotiation',
    amount: 45000,
    probability: 80,
    expectedClose: '2026-06-15',
    assignedRep: 'John Doe',
    createdAt: '2026-04-10',
    email: 'procurement@acme.com',
    mobileNumber: '+1 (555) 019-2834',
    city: 'Chicago',
    state: 'Illinois',
    country: 'USA',
    industry: 'Manufacturing',
    website: 'www.acme.com',
    description: 'Annual supply agreement for raw manufacturing materials.',
    tags: ['B2B', 'High Probability', 'Manufacturing'],
    rating: 4,
    companySize: '1000+ employees',
    annualRevenue: 25000000,
    noOfEmployees: 1500,
    activities: [
      { id: 'ACT-O1', type: 'Phone Call', status: 'Completed', details: 'Negotiated contract terms for logistics and warehousing pricing.', date: 'Jun 12, 2026 03:00 PM', user: 'John Doe' },
      { id: 'ACT-O2', type: 'Email Sent', status: 'Completed', details: 'Sent updated agreement proposal draft.', date: 'Jun 10, 2026 11:30 AM', user: 'John Doe' },
      { id: 'ACT-O3', type: 'Opportunity Created', details: 'Initialized deal for standard supply.', date: 'Apr 10, 2026 09:00 AM', user: 'John Doe' }
    ],
    tasksList: [
      { id: 'TSK-O1', title: 'Final contract review by legal', dueDate: 'June 14, 2026', completed: false, owner: 'John Doe' },
      { id: 'TSK-O2', title: 'Schedule final signing ceremony', dueDate: 'June 15, 2026', completed: false, owner: 'John Doe' }
    ],
    notesList: [
      { id: 'NTE-O1', content: 'Client requested a 5% discount on bulk orders over 10,000 units. Waiting on management approval.', date: 'Jun 11, 2026', user: 'John Doe' }
    ],
    documentsList: [
      { id: 'DOC-O1', name: 'Draft_Supply_Agreement_v3.pdf', date: 'Jun 10, 2026', type: 'pdf' }
    ]
  },
  {
    id: 'OPP-402',
    name: 'Warehouse Automation Rollout',
    account: 'Nexus Logistics',
    stage: 'Proposal',
    amount: 31000,
    probability: 60,
    expectedClose: '2026-07-01',
    assignedRep: 'Jane Smith',
    createdAt: '2026-04-15',
    email: 'contact@nexuslogistics.com',
    mobileNumber: '+1 (555) 014-9988',
    city: 'Atlanta',
    state: 'Georgia',
    country: 'USA',
    industry: 'Logistics',
    website: 'www.nexuslogistics.com',
    description: 'System rollout of automated sorting conveyors.',
    tags: ['Automation', 'Logistics', 'Enterprise'],
    rating: 3,
    companySize: '501 - 1000 employees',
    annualRevenue: 18000000,
    noOfEmployees: 750,
    activities: [
      { id: 'ACT-O4', type: 'Email Sent', status: 'Completed', details: 'Sent detailed system blueprint and architecture details.', date: 'Apr 20, 2026 02:15 PM', user: 'Jane Smith' },
      { id: 'ACT-O5', type: 'Meeting', status: 'Completed', details: 'Technical discovery workshop with warehouse managers.', date: 'Apr 18, 2026 10:00 AM', user: 'Jane Smith' }
    ],
    tasksList: [
      { id: 'TSK-O3', title: 'Revise conveyor layout diagrams', dueDate: 'June 20, 2026', completed: false, owner: 'Jane Smith' },
      { id: 'TSK-O4', title: 'Prepare hardware pricing quote', dueDate: 'June 25, 2026', completed: false, owner: 'Jane Smith' }
    ],
    notesList: [
      { id: 'NTE-O2', content: 'Customer is concerned about down-time during integration. Need to highlight phased deployment plan.', date: 'Apr 19, 2026', user: 'Jane Smith' }
    ],
    documentsList: [
      { id: 'DOC-O2', name: 'Nexus_Automation_Proposal.pdf', date: 'Apr 20, 2026', type: 'pdf' }
    ]
  },
  {
    id: 'OPP-403',
    name: 'Software Licenses Q3',
    account: 'Global Solutions Group',
    stage: 'Qualification',
    amount: 82000,
    probability: 30,
    expectedClose: '2026-08-30',
    assignedRep: 'John Doe',
    createdAt: '2026-04-20',
    email: 'info@globalsolutions.com',
    mobileNumber: '+1 (555) 012-3456',
    city: 'New York',
    state: 'New York',
    country: 'USA',
    industry: 'Consulting',
    website: 'www.globalsolutions.com',
    description: 'Enterprise SaaS licenses renewal and add-ons.',
    tags: ['Software', 'SaaS', 'Renewal'],
    rating: 2,
    companySize: '5000+ employees',
    annualRevenue: 120000000,
    noOfEmployees: 6200,
    activities: [
      { id: 'ACT-O6', type: 'Opportunity Created', details: 'Initialized SaaS licensing expansion deal.', date: 'Apr 20, 2026 11:00 AM', user: 'John Doe' }
    ],
    tasksList: [
      { id: 'TSK-O5', title: 'Call IT Lead to discuss user headcount', dueDate: 'July 10, 2026', completed: false, owner: 'John Doe' }
    ],
    notesList: [],
    documentsList: []
  },
  {
    id: 'OPP-404',
    name: 'Retail Packaging Batch',
    account: 'Dutch Trading Company',
    stage: 'Closed Won',
    amount: 12000,
    probability: 100,
    expectedClose: '2026-05-10',
    assignedRep: 'John Doe',
    createdAt: '2026-05-02',
    email: 'sales@dutchtrading.nl',
    mobileNumber: '+31 20 555 1234',
    city: 'Amsterdam',
    state: 'North Holland',
    country: 'Netherlands',
    industry: 'Retail',
    website: 'www.dutchtrading.nl',
    description: 'Bulk packaging box production batch.',
    tags: ['Retail', 'BulkOrder'],
    rating: 5,
    companySize: '51 - 200 employees',
    annualRevenue: 4000000,
    noOfEmployees: 110,
    activities: [
      { id: 'ACT-O7', type: 'Deal Won', details: 'Client signed the PO and paid deposit.', date: 'May 10, 2026 05:00 PM', user: 'John Doe' }
    ],
    tasksList: [],
    notesList: [],
    documentsList: []
  },
  {
    id: 'OPP-405',
    name: 'Forklift Spare Parts Order',
    account: 'Vanguard Industrial',
    stage: 'Closed Lost',
    amount: 28000,
    probability: 0,
    expectedClose: '2026-05-05',
    assignedRep: 'Jane Smith',
    createdAt: '2026-05-05',
    email: 'support@vanguardind.com',
    mobileNumber: '+1 (555) 018-7766',
    city: 'Houston',
    state: 'Texas',
    country: 'USA',
    industry: 'Industrial',
    website: 'www.vanguardindustrial.com',
    description: 'Spare parts supply for warehouse forklift fleet.',
    tags: ['Industrial', 'Spares'],
    rating: 1,
    companySize: '201 - 500 employees',
    annualRevenue: 9000000,
    noOfEmployees: 340,
    activities: [
      { id: 'ACT-O8', type: 'Deal Lost', details: 'Lost to competitor offering lower delivery times.', date: 'May 05, 2026 04:30 PM', user: 'Jane Smith' }
    ],
    tasksList: [],
    notesList: [],
    documentsList: []
  }
];

export const useOpportunityStore = create<OpportunityState>((set) => ({
  opportunities: initialOpportunities,
  setOpportunities: (opportunities) => set({ opportunities }),
  addOpportunity: (opportunity) =>
    set((state) => ({ opportunities: [opportunity, ...state.opportunities] })),
  deleteOpportunity: (id) =>
    set((state) => ({
      opportunities: state.opportunities.filter((o) => o.id !== id),
    })),
  updateOpportunity: (id, updatedOpp) =>
    set((state) => ({
      opportunities: state.opportunities.map((o) =>
        o.id === id ? { ...o, ...updatedOpp } : o
      ),
    })),
}));
