import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpenText,
  ChevronRight,
  FolderOpen,
  Globe2,
  LayoutDashboard,
  Menu,
  MessageCircle,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { useChats, useSpaces } from "../hooks/useApi";

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const spaces = useSpaces();
  const chats = useChats();

  const closeSidebar = () => setSidebarOpen(false);
  const linkClass = ({ isActive }: { isActive: boolean }) => `nav-link${isActive ? " active" : ""}`;

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={closeSidebar} />}
      <aside className={`sidebar${sidebarOpen ? " sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <Link className="brand" to="/" onClick={closeSidebar}>
            <span className="brand-mark"><BookOpenText size={19} /></span>
            <span>AskMyDocs<small>PERSONAL KNOWLEDGE</small></span>
          </Link>
          <button className="icon-button mobile-close" onClick={closeSidebar} aria-label="Close menu"><X size={19} /></button>
        </div>

        <Link className="new-chat-button" to="/global-chat" onClick={closeSidebar}>
          <Plus size={17} /> Start a chat
        </Link>

        <nav className="primary-nav" aria-label="Main navigation">
          <NavLink to="/" end className={linkClass} onClick={closeSidebar}>
            <LayoutDashboard size={17} /><span>Overview</span>
          </NavLink>
          <NavLink to="/global-chat" className={linkClass} onClick={closeSidebar}>
            <Globe2 size={17} /><span>Ask all documents</span><Sparkles className="nav-spark" size={14} />
          </NavLink>
          <NavLink to="/spaces" className={linkClass} onClick={closeSidebar}>
            <FolderOpen size={17} /><span>Knowledge spaces</span>
          </NavLink>
        </nav>

        <div className="sidebar-list">
          <div className="sidebar-label">
            <span>Your spaces</span>
            <Link to="/spaces?create=true" aria-label="Create knowledge space" onClick={closeSidebar}><Plus size={15} /></Link>
          </div>
          {spaces.isLoading ? (
            <p className="sidebar-muted">Loading spaces…</p>
          ) : spaces.isError ? (
            <p className="sidebar-muted">Spaces unavailable</p>
          ) : spaces.data?.length ? spaces.data.map((space) => (
            <NavLink className={linkClass} key={space.id} to={`/spaces/${space.id}`} onClick={closeSidebar}>
              <span className="space-dot" /><span className="truncate">{space.name}</span><ChevronRight className="nav-chevron" size={14} />
            </NavLink>
          )) : (
            <p className="sidebar-muted">Create a space to organize your PDFs.</p>
          )}
        </div>

        <div className="sidebar-list recent-list">
          <div className="sidebar-label"><span>Recent conversations</span></div>
          {chats.data?.slice(0, 6).map((chat) => (
            <NavLink className={linkClass} key={chat.id} to={`/chats/${chat.id}`} onClick={closeSidebar}>
              <MessageCircle size={16} /><span className="truncate">{chat.title}</span>
            </NavLink>
          ))}
        </div>

        <div className="sidebar-footer">
          <div className="avatar">A</div>
          <div><strong>My workspace</strong><span>Development account</span></div>
          <span className="online-dot" />
        </div>
      </aside>

      <div className="workspace">
        <header className="mobile-header">
          <button className="icon-button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <Link className="mobile-brand" to="/">AskMyDocs</Link>
          <Link className="icon-button" to="/spaces?create=true" aria-label="Create space"><Plus size={19} /></Link>
        </header>
        <AnimatePresence mode="wait">
          <motion.main
            className={`main-content${location.pathname.startsWith("/chats") || location.pathname === "/global-chat" ? " main-chat" : ""}`}
            key={location.pathname}
            initial={{ opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <Outlet />
          </motion.main>
        </AnimatePresence>
      </div>
    </div>
  );
}
