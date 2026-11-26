import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, FileSearch, Globe2, LoaderCircle, LockKeyhole, Sparkles } from "lucide-react";
import { chatApi } from "../services/api";
import { useChats, useSpaces } from "../hooks/useApi";
import { ChatPage } from "./ChatPage";

export function GlobalChat() {
  const chats = useChats();
  const spaces = useSpaces();
  const queryClient = useQueryClient();
  const existing = chats.data?.find((chat) => chat.scope_type === "global");
  const create = useMutation({
    mutationFn: () => chatApi.create({ title: "Global Knowledge Chat", scope_type: "global" }),
    onSuccess: async (chat) => {
      await queryClient.invalidateQueries({ queryKey: ["chats"] });
      queryClient.setQueryData(["chat", chat.id], chat);
    },
  });

  if (existing) return <ChatPage key={existing.id} chatId={existing.id} />;

  return (
    <section className="global-intro">
      <div className="global-intro-glow" />
      <div className="global-emblem"><Globe2 size={26} /></div>
      <span className="eyebrow">ONE QUESTION, YOUR WHOLE LIBRARY</span>
      <h1>Connect the dots<br />across your documents.</h1>
      <p>Ask a question across all your knowledge spaces. Get a clear answer grounded in your PDFs—with sources and page numbers to verify every detail.</p>
      <div className="global-benefits">
        <span><FileSearch size={16} /> Search every space</span>
        <span><Sparkles size={16} /> Compare ideas</span>
        <span><LockKeyhole size={15} /> Private to you</span>
      </div>
      {spaces.data?.length === 0 && (
        <div className="global-empty-note">Create a knowledge space and add a PDF first to get grounded answers.</div>
      )}
      <button className="button button-primary global-start" onClick={() => create.mutate()} disabled={create.isPending || chats.isLoading}>
        {create.isPending ? <LoaderCircle size={16} className="spin" /> : <>Start global chat <ArrowRight size={16} /></>}
      </button>
      {create.isError && <p className="form-error">Could not start a global chat. Please try again.</p>}
      <small>Your chats are saved so you can return to them later.</small>
    </section>
  );
}
