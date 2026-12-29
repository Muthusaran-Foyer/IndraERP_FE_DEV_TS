export interface Lead {
  id: string; // Auto-generated
  
  // Section 1: Lead Information
  leadName: string;
  companyName: string;
  leadType: string;
  leadCategory?: 'Customer' | 'Supplier' | 'Both' | string;
  leadDescription?: string;
  leadSource: string;
  industry?: string;
  website?: string;
  annualRevenue?: number;
  currency?: string;
  noOfEmployees?: number;
  gstVatNumber?: string;
  
  // Section 2: Primary Contact Information
  contactPerson: string;
  designation?: string;
  email: string;
  alternateEmail?: string;
  mobileNumber: string;
  alternateMobile?: string;
  officePhone?: string;
  
  // Section 3: Address Information
  addressLine1: string;
  addressLine2?: string;
  country: string;
  state: string;
  city: string;
  postalCode?: string;
  landmark?: string;
  
  // Section 4: Product / Service Interest
  interestedProducts?: string[];
  expectedQuantity?: number;
  budget?: number;
  budgetCurrency?: string;
  requirementDescription?: string;
  expectedPurchaseDate?: string;

  // Metadata/Status Tracker fields
  status: 'New' | 'Contacted' | 'Qualified' | 'Unqualified' | 'Proposal Sent' | 'Negotiation' | 'Converted' | 'Disqualified' | 'Nurturing';
  score: number;
  assignedTo: string;
  createdAt: string;

  // Extended fields for Lead Overview
  companySize?: string;
  preferredContactMethod?: string;
  bestTimeToContact?: string;
  leadSourceDetails?: string;
  tags?: string[];
  rating?: number;
  followUpDate?: string;
  buildingDoorNo?: string;
  streetName?: string;
  areaName?: string;
  pincode?: string;
  fax?: string;
  linkedInProfile?: string;
  twitterProfile?: string;
  
  activities?: Array<{
    id: string;
    type: string;
    status?: string;
    details: string;
    date: string;
    user?: string;
  }>;
  tasksList?: Array<{
    id: string;
    title: string;
    dueDate: string;
    completed: boolean;
    owner: string;
  }>;
  notesList?: Array<{
    id: string;
    content: string;
    date: string;
    user: string;
  }>;
  documentsList?: Array<{
    id: string;
    name: string;
    date: string;
    type: string;
  }>;
  firstName?: string;
  lastName?: string;
  linkedinProfile?: string;
  dateOfBirth?: string;
  sourceDetails?: string;
  noteText?: string;
}

export interface Opportunity {
  id: string;
  name: string;
  account: string;
  stage: 'Qualification' | 'Proposal' | 'Negotiation' | 'Closed Won' | 'Closed Lost';
  amount: number;
  probability: number; // percentage 0-100
  expectedClose: string;
  assignedRep: string;
  createdAt: string;
  dealCode?: string;
  dealType?: string;
  leadName?: string;
  dealOwner?: string;
  dealJsonCount?: number;
  raw?: any;

  // Extended fields for Opportunity Overview
  email?: string;
  mobileNumber?: string;
  city?: string;
  state?: string;
  country?: string;
  industry?: string;
  website?: string;
  description?: string;
  tags?: string[];
  rating?: number;
  companySize?: string;
  annualRevenue?: number;
  noOfEmployees?: number;
  
  activities?: Array<{
    id: string;
    type: string;
    status?: string;
    details: string;
    date: string;
    user?: string;
  }>;
  tasksList?: Array<{
    id: string;
    title: string;
    dueDate: string;
    completed: boolean;
    owner: string;
  }>;
  notesList?: Array<{
    id: string;
    content: string;
    date: string;
    user: string;
  }>;
  documentsList?: Array<{
    id: string;
    name: string;
    date: string;
    type: string;
  }>;
}
