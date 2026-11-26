import { Link } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { ArrowRight, BookOpen, FileText, Globe2, MessageCircle, Plus, Sparkles } from "lucide-react";
import { useChats, useSpaces } from "../hooks/useApi";
import { documentApi } from "../services/api";

export function Dashboard() {
  const spaces = useSpaces();
  const chats = useChats();
  const documentQueries = useQueries({
    queries: (spaces.data || []).map((space) => ({
      queryKey: ["documents", space.id],
      queryFn: () => documentApi.list(space.id),
    })),
  });
  const documents = documentQueries.flatMap((query) => query.data || []);
  const totalDocuments = spaces.isLoading ? "—" : documents.length;

  return (
    <section className="dashboard-page">
      <header className="welcome-header">
        <div>
          <span className="eyebrow">YOUR PRIVATE KNOWLEDGE WORKSPACE</span>
          <h1>Good to see you <span className="wave">✦</span></h1>
          <p>Bring your documents together. Ask better questions. Find the answers that matter.</p>
        </div>
        <Link className="button button-primary" to="/spaces?create=true"><Plus size={17} /> New space</Link>
      </header>

      <section className="hero-card">
        <div className="hero-orb hero-orb-one" />
        <div className="hero-orb hero-orb-two" />
        <div className="hero-content">
          <span className="hero-kicker"><Sparkles size={14} /> YOUR LIBRARY, READY TO THINK</span>
          <h2>Answers are already<br />inside your documents.</h2>
          <p>Chat with a single PDF, explore a whole space, or connect ideas across your entire library.</p>
          <Link className="hero-action" to="/global-chat">Ask across your library <ArrowRight size={16} /></Link>
        </div>
        <div className="hero-illustration" aria-hidden="true">
          <div className="hero-doc hero-doc-back"><span /><span /><span /></div>
          <div className="hero-doc hero-doc-front"><BookOpen size={31} /><span /><span /><span /></div>
          <div className="hero-spark"><Sparkles size={18} /></div>
        </div>
      </section>

      <div className="stats-row">
        <article className="stat-card">
          <span className="stat-icon violet"><BookOpen size={18} /></span>
          <span className="stat-label">Knowledge spaces</span>
          <strong>{spaces.isLoading ? "—" : spaces.data?.length ?? 0}</strong>
          <small>Organized collections</small>
        </article>
        <article className="stat-card">
          <span className="stat-icon blue"><FileText size={18} /></span>
          <span className="stat-label">Documents</span>
          <strong>{totalDocuments}</strong>
          <small>PDFs in your library</small>
        </article>
        <article className="stat-card">
          <span className="stat-icon amber"><MessageCircle size={18} /></span>
          <span className="stat-label">Conversations</span>
          <strong>{chats.isLoading ? "—" : chats.data?.length ?? 0}</strong>
          <small>Questions explored</small>
        </article>
      </div>

      <div className="section-heading">
        <div><h2>Your spaces</h2><p>A place for every collection of ideas.</p></div>
        <Link to="/spaces">View all <ArrowRight size={15} /></Link>
      </div>

      {spaces.isError ? (
        <div className="empty-panel"><p>We couldn’t load your spaces.</p><button className="button button-secondary" onClick={() => spaces.refetch()}>Try again</button></div>
      ) : spaces.isLoading ? (
        <div className="space-grid">{[1, 2, 3].map((item) => <div className="space-skeleton" key={item} />)}</div>
      ) : spaces.data?.length ? (
        <div className="space-grid">
          {spaces.data.slice(0, 6).map((space, index) => {
            const docs = documentQueries[index]?.data || [];
            return (
              <Link className="space-card" key={space.id} to={`/spaces/${space.id}`}>
                <div className={`space-card-icon tone-${index % 4}`}><BookOpen size={19} /></div>
                <div className="space-card-copy"><h3>{space.name}</h3><p>{space.description || "A space for your documents and ideas."}</p></div>
                <div className="space-card-meta"><span><FileText size={14} /> {docs.length} {docs.length === 1 ? "document" : "documents"}</span><ArrowRight size={16} /></div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="empty-panel empty-spaces">
          <div className="empty-icon"><BookOpen size={23} /></div>
          <h3>Your library starts with a space</h3>
          <p>Create a knowledge space to keep related PDFs together. You can chat with a document, a space, or your full library.</p>
          <Link className="button button-primary" to="/spaces?create=true"><Plus size={16} /> Create your first space</Link>
        </div>
      )}

      <div className="section-heading recent-heading">
        <div><h2>Recent conversations</h2><p>Pick up where you left off.</p></div>
        <Link to="/global-chat"><Globe2 size={15} /> Global chat</Link>
      </div>
      {chats.isLoading ? <div className="recent-loading">Loading your conversations…</div> : chats.data?.length ? (
        <div className="recent-chats">
          {chats.data.slice(0, 4).map((chat) => (
            <Link to={`/chats/${chat.id}`} className="recent-chat" key={chat.id}>
              <span className="recent-chat-icon"><MessageCircle size={16} /></span>
              <span className="recent-chat-title">{chat.title}<small>{chat.scope_type.replace("_", " ")} · {new Date(chat.updated_at).toLocaleDateString()}</small></span>
              <ArrowRight size={15} />
            </Link>
          ))}
        </div>
      ) : <p className="recent-loading">Your conversations will appear here when you start chatting.</p>}
    </section>
  );
}
