import { FormEvent, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, Plus, Search, X } from "lucide-react";
import { useCreateSpace, useSpaces } from "../hooks/useApi";

export function SpacesPage() {
  const [params, setParams] = useSearchParams();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [search, setSearch] = useState("");
  const spaces = useSpaces();
  const create = useCreateSpace();
  const showForm = params.get("create") === "true";

  const filteredSpaces = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (spaces.data || []).filter((space) =>
      `${space.name} ${space.description || ""}`.toLowerCase().includes(term),
    );
  }, [spaces.data, search]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    create.mutate(
      { name: name.trim(), description: description.trim() || undefined },
      {
        onSuccess: () => {
          setName("");
          setDescription("");
          setParams({});
        },
      },
    );
  };

  return (
    <section className="content-page">
      <header className="page-intro">
        <div>
          <span className="eyebrow">KEEP YOUR LIBRARY ORGANIZED</span>
          <h1>Knowledge spaces</h1>
          <p>Group related documents together and chat with the knowledge inside them.</p>
        </div>
        <button className="button button-primary" onClick={() => setParams({ create: "true" })}><Plus size={17} /> Create a space</button>
      </header>

      {showForm && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setParams({});
        }}>
          <form className="create-dialog" onSubmit={submit}>
            <div className="dialog-heading">
              <span className="dialog-icon"><BookOpen size={19} /></span>
              <div><h2>Create a knowledge space</h2><p>Give your documents a home.</p></div>
              <button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setParams({})}><X size={18} /></button>
            </div>
            <label htmlFor="space-name">Space name</label>
            <input id="space-name" autoFocus maxLength={200} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Product research" required />
            <label htmlFor="space-description">Description <span>Optional</span></label>
            <textarea id="space-description" maxLength={5000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What kind of documents belong here?" />
            {create.isError && <p className="form-error">This space could not be created. Try a different name.</p>}
            <div className="dialog-actions">
              <button type="button" className="button button-quiet" onClick={() => setParams({})}>Cancel</button>
              <button className="button button-primary" disabled={create.isPending || !name.trim()}>{create.isPending ? "Creating…" : "Create space"} <ArrowRight size={16} /></button>
            </div>
          </form>
        </div>
      )}

      <div className="spaces-toolbar">
        <div><strong>{spaces.data?.length ?? 0}</strong> {spaces.data?.length === 1 ? "space" : "spaces"}</div>
        <label className="search-field">
          <Search size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search spaces" />
          {search && <button aria-label="Clear search" onClick={() => setSearch("")}><X size={14} /></button>}
        </label>
      </div>

      {spaces.isLoading ? (
        <div className="space-grid">{[1, 2, 3].map((item) => <div className="space-skeleton" key={item} />)}</div>
      ) : spaces.isError ? (
        <div className="empty-panel"><h3>Spaces couldn’t be loaded</h3><button className="button button-secondary" onClick={() => spaces.refetch()}>Try again</button></div>
      ) : filteredSpaces.length ? (
        <div className="space-grid">
          {filteredSpaces.map((space, index) => (
            <Link className="space-card" key={space.id} to={`/spaces/${space.id}`}>
              <div className={`space-card-icon tone-${index % 4}`}><BookOpen size={19} /></div>
              <div className="space-card-copy"><h3>{space.name}</h3><p>{space.description || "A space for your documents and ideas."}</p></div>
              <div className="space-card-meta"><span>Open space</span><ArrowRight size={16} /></div>
            </Link>
          ))}
        </div>
      ) : search ? (
        <div className="empty-panel"><div className="empty-icon"><Search size={21} /></div><h3>No matching spaces</h3><p>Try a different search term.</p></div>
      ) : (
        <div className="empty-panel empty-spaces">
          <div className="empty-icon"><BookOpen size={23} /></div>
          <h3>No spaces yet</h3>
          <p>Create a space for a topic, team, or project. Add PDFs and ask questions across them.</p>
          <button className="button button-primary" onClick={() => setParams({ create: "true" })}><Plus size={16} /> Create your first space</button>
        </div>
      )}
    </section>
  );
}
