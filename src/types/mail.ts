export interface EmailConfiguration {
  id: number;
  user?: number;
  email_address: string;
  display_name: string;
  incoming_server: string;
  incoming_port: number;
  outgoing_server: string;
  outgoing_port: number;
  username: string;
  password?: string; // Optional write-only field
  use_ssl: boolean;
  use_tls: boolean;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export type FolderType = 'Inbox' | 'Sent' | 'Draft' | 'Spam' | 'Trash' | 'Custom';

export interface MailFolder {
  id: number;
  folder_name: string;
  folder_type: FolderType;
  is_system_folder: boolean;
  tenant_id: number;
  created_at?: string;
}

export interface EmailAttachment {
  id: number;
  file_name: string;
  file_path: string;
  file_size: number;
  content_type: string;
  created_at: string;
}

export interface EmailMessage {
  id: number;
  email_configuration: number;
  message_id: string;
  folder: number | MailFolder;
  from_email: string;
  to_email: string; // Comma-separated list in backend database models
  cc_email: string | null;
  bcc_email: string | null;
  subject: string;
  body: string;
  html_body: string | null;
  is_read: boolean;
  is_starred: boolean;
  is_spam: boolean;
  is_deleted: boolean;
  received_date: string | null;
  sent_date: string | null;
  created_at: string;
  attachments?: EmailAttachment[];
}

export interface TestConnectionPayload {
  config_id?: number | null;
  incoming_server: string;
  incoming_port: number;
  outgoing_server: string;
  outgoing_port: number;
  username: string;
  password?: string;
  use_ssl: boolean;
  use_tls: boolean;
}

export interface SendEmailPayload {
  email_configuration_id: number;
  to_email: string[];
  cc_email?: string[];
  bcc_email?: string[];
  subject?: string;
  body?: string;
  html_body?: string;
  // attachments are typically submitted as Multipart Form Data
}
