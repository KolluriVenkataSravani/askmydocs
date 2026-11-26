export type ChatScope = "document" | "knowledge_space" | "global";

export interface KnowledgeSpace {
  id: string;
  name: string;
  description?: string | null;
  created_at: string;
  updated_at: string;
}

export type DocumentStatus = "pending" | "processing" | "ready" | "failed" | "scanned";

export interface DocumentInfo {
  id: string;
  knowledge_space_id: string;
  name: string;
  content_hash: string;
  mime_type: string;
  size_bytes: number;
  status: DocumentStatus;
  page_count?: number | null;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Chat {
  id: string;
  title: string;
  scope_type: ChatScope;
  scope_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentCitation {
  source_type?: "document";
  source_number: number;
  document_id: string;
  document_name: string;
  knowledge_space_id?: string | null;
  knowledge_space_name?: string | null;
  page_number: number;
  chunk_index: number;
}

export interface WebCitation {
  source_type: "web";
  source_number: number;
  title: string;
  url: string;
}

export type Citation = DocumentCitation | WebCitation;

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: { sources: Citation[]; retrieval_count: number } | null;
  latency_ms?: number | null;
  created_at: string;
}
