import axios from "axios";
import type { Chat, DocumentInfo, KnowledgeSpace, Message } from "../types/api";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "",
  headers: { "X-Dev-User": "dev-user@example.com" },
});

export const spaceApi = {
  list: () => api.get<KnowledgeSpace[]>("/api/v1/knowledge-spaces").then((r) => r.data),
  get: (id: string) => api.get<KnowledgeSpace>(`/api/v1/knowledge-spaces/${id}`).then((r) => r.data),
  create: (payload: { name: string; description?: string }) =>
    api.post<KnowledgeSpace>("/api/v1/knowledge-spaces", payload).then((r) => r.data),
  update: (id: string, payload: { name?: string; description?: string }) =>
    api.patch<KnowledgeSpace>(`/api/v1/knowledge-spaces/${id}`, payload).then((r) => r.data),
  delete: (id: string) => api.delete(`/api/v1/knowledge-spaces/${id}`),
};

export const documentApi = {
  list: (spaceId: string) =>
    api.get<DocumentInfo[]>(`/api/v1/knowledge-spaces/${spaceId}/documents`).then((r) => r.data),
  upload: (spaceId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api.post<DocumentInfo>(`/api/v1/knowledge-spaces/${spaceId}/documents`, form).then((r) => r.data);
  },
  delete: (id: string) => api.delete(`/api/v1/documents/${id}`),
};

export const chatApi = {
  list: () => api.get<Chat[]>("/api/v1/chats").then((r) => r.data),
  create: (payload: { title: string; scope_type: Chat["scope_type"]; scope_id?: string }) =>
    api.post<Chat>("/api/v1/chats", payload).then((r) => r.data),
  get: (id: string) => api.get<Chat>(`/api/v1/chats/${id}`).then((r) => r.data),
  messages: (id: string) => api.get<Message[]>(`/api/v1/chats/${id}/messages`).then((r) => r.data),
  send: (id: string, content: string) =>
    api.post<Message>(`/api/v1/chats/${id}/messages`, { content }).then((r) => r.data),
};
