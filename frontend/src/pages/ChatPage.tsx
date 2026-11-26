import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { chatApi } from "../services/api";
import { ChatView } from "../components/ChatView";
import { useMessages } from "../hooks/useApi";

export function ChatPage({ chatId: providedChatId }: { chatId?: string } = {}) {
  const params = useParams();
  const chatId = providedChatId || params.chatId || "";
  const chat = useQuery({ queryKey: ["chat", chatId], queryFn: () => chatApi.get(chatId), enabled: Boolean(chatId) });
  const messages = useMessages(chatId);

  if (chat.isLoading || messages.isLoading) return <div className="loading-panel"><span className="spin">✦</span> Loading conversation…</div>;
  if (chat.isError || messages.isError) return <div className="empty-panel chat-load-error"><h3>Couldn’t load this conversation</h3><p>Check your connection and try again.</p><button className="button button-secondary" onClick={() => { chat.refetch(); messages.refetch(); }}>Try again</button></div>;
  if (!chat.data) return null;
  return <ChatView chat={chat.data} messages={messages.data || []} />;
}
