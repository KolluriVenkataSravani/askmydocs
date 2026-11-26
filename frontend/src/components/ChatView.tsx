import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, BookOpen, Globe2, LoaderCircle, Sparkles } from "lucide-react";
import { chatApi } from "../services/api";
import type { Chat, Citation, Message } from "../types/api";

interface Props {
  chat: Chat;
  messages: Message[];
}

const starterQuestions = [
  "Summarize the key ideas",
  "What should I know first?",
  "Compare the main points",
];

function uniqueSourceReferences(sources: Citation[]): Citation[] {
  const seen = new Set<string>();
  return sources.filter((source) => {
    const key = source.source_type === "web"
      ? `web:${source.url}`
      : `document:${source.document_id}:${source.page_number}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function ChatView({ chat, messages }: Props) {
  const [input, setInput] = useState("");
  const [optimisticMessage, setOptimisticMessage] = useState<{ content: string; status: "pending" | "failed" } | null>(null);
  const queryClient = useQueryClient();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const isGlobal = chat.scope_type === "global";

  const send = useMutation({
    mutationFn: (content: string) => chatApi.send(chat.id, content),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["messages", chat.id] }),
        queryClient.invalidateQueries({ queryKey: ["chats"] }),
      ]);
      setOptimisticMessage(null);
    },
    onError: () => setOptimisticMessage((current) => current ? { ...current, status: "failed" } : null),
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages.length, optimisticMessage?.content, send.isPending]);

  const submit = (event?: FormEvent, content = input) => {
    event?.preventDefault();
    const question = content.trim();
    if (!question || send.isPending) return;

    send.reset();
    setOptimisticMessage({ content: question, status: "pending" });
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    send.mutate(question);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  const handleInput = (value: string) => {
    setInput(value);
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 180)}px`;
    }
  };

  return (
    <section className="chat-page">
      <header className="chat-topbar">
        <div className="chat-title-icon">{isGlobal ? <Globe2 size={18} /> : <BookOpen size={18} />}</div>
        <div className="chat-title-copy">
          <div className="chat-title-line">
            <h1>{chat.title}</h1>
            <span className="scope-pill">{isGlobal ? "All documents" : chat.scope_type === "document" ? "Document chat" : "Space chat"}</span>
          </div>
          <p>{isGlobal ? "Answers grounded in your entire library" : "Answers grounded in your selected sources"}</p>
        </div>
        <div className="secure-label"><span className="online-dot" /> Private workspace</div>
      </header>

      <div className="conversation">
        {messages.length === 0 && !optimisticMessage ? (
          <div className="welcome-panel">
            <div className="welcome-emblem"><Sparkles size={24} /></div>
            <span className="eyebrow">YOUR DOCUMENTS, IN CONTEXT</span>
            <h2>{isGlobal ? "What would you like to discover?" : "Let’s explore your documents."}</h2>
            <p>Ask a question, find a detail, or connect ideas across your sources. Answers include page references so you can verify them.</p>
            <div className="suggestion-list">
              {starterQuestions.map((question) => (
                <button key={question} className="suggestion" onClick={() => submit(undefined, question)}>
                  <span>{question}</span><ArrowUp size={15} />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="message-list">
            {messages.map((message) => (
              <article key={message.id} className={`message-row ${message.role}`}>
                {message.role === "assistant" && <div className="assistant-avatar"><Sparkles size={15} /></div>}
                <div className="message-body">
                  {message.role === "user" ? <div className="user-bubble">{message.content}</div> : (
                    <>
                      <div className="assistant-answer"><ReactMarkdown>{message.content}</ReactMarkdown></div>
                      {!!message.citations?.sources?.length && (
                        <div className="source-list">
                          <span className="source-heading">SOURCES</span>
                          {uniqueSourceReferences(message.citations.sources).map((citation) => {
                            if (citation.source_type === "web") {
                              return (
                                <a
                                  className="source-chip"
                                  key={`${message.id}-web-${citation.url}`}
                                  href={citation.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Globe2 size={13} />
                                  <span>{citation.title}</span>
                                  <b>Web</b>
                                </a>
                              );
                            }
                            return (
                              <span
                                className="source-chip"
                                key={`${message.id}-${citation.document_id}-${citation.page_number}`}
                              >
                                <BookOpen size={13} />
                                <span>{citation.document_name}</span>
                                <b>p. {citation.page_number}</b>
                                {citation.knowledge_space_name && <small>{citation.knowledge_space_name}</small>}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                  {message.role === "user" && <span className="message-time">{new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>}
                </div>
              </article>
            ))}

            {optimisticMessage && (
              <article className="message-row user">
                <div className="message-body">
                  <div className="user-bubble">{optimisticMessage.content}</div>
                  {optimisticMessage.status === "failed" && <span className="message-time failure-note">Not sent yet</span>}
                </div>
              </article>
            )}

            {send.isPending && (
              <article className="message-row assistant">
                <div className="assistant-avatar"><Sparkles size={15} /></div>
                <div className="thinking-card"><span className="thinking-dots"><i /><i /><i /></span><span>Searching your sources and the web when needed…</span></div>
              </article>
            )}

            {send.isError && (
              <div className="inline-error" role="alert">
                <span>That didn’t go through. Your question is saved here.</span>
                <button onClick={() => {
                  setInput(optimisticMessage?.content || "");
                  setOptimisticMessage(null);
                  send.reset();
                  textareaRef.current?.focus();
                }}>Edit and retry</button>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="composer-wrap">
        <form className="chat-composer" onSubmit={(event) => submit(event)}>
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(event) => handleInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about your documents…"
            rows={1}
            aria-label="Your question"
          />
          <div className="composer-footer">
            <span className="composer-hint"><span className="keyboard-key">↵</span> to send <span className="hint-divider">·</span> Shift + ↵ for a new line</span>
            <button type="submit" className="send-button" disabled={!input.trim() || send.isPending} aria-label="Send message">
              {send.isPending ? <LoaderCircle size={17} className="spin" /> : <ArrowUp size={18} />}
            </button>
          </div>
        </form>
        <p className="composer-disclaimer"><ArrowDown size={12} /> Web searches may send your question to Tavily. Check cited sources for important details.</p>
      </div>
    </section>
  );
}
