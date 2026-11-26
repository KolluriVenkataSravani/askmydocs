import { ChangeEvent, DragEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CircleAlert,
  FileText,
  FolderOpen,
  LoaderCircle,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useDocuments, useSpaces } from "../hooks/useApi";
import { chatApi, documentApi, spaceApi } from "../services/api";

export function SpaceDetail() {
  const { spaceId = "" } = useParams();
  const navigate = useNavigate();
  const spaces = useSpaces();
  const documents = useDocuments(spaceId);
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState(false);
  const [spaceName, setSpaceName] = useState("");
  const space = spaces.data?.find((item) => item.id === spaceId);

  const upload = useMutation({
    mutationFn: (selectedFile: File) => documentApi.upload(spaceId, selectedFile),
    onSuccess: async () => {
      setFile(null);
      await queryClient.invalidateQueries({ queryKey: ["documents", spaceId] });
    },
  });
  const openChat = useMutation({
    mutationFn: (payload: { title: string; scope_type: "document" | "knowledge_space"; scope_id: string }) =>
      chatApi.create(payload),
    onSuccess: (chat) => navigate(`/chats/${chat.id}`),
  });
  const deleteDocument = useMutation({
    mutationFn: documentApi.delete,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["documents", spaceId] }),
  });
  const renameSpace = useMutation({
    mutationFn: () => spaceApi.update(spaceId, { name: spaceName.trim() }),
    onSuccess: async () => {
      setEditing(false);
      await queryClient.invalidateQueries({ queryKey: ["knowledge-spaces"] });
    },
  });
  const removeSpace = useMutation({
    mutationFn: () => spaceApi.delete(spaceId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["knowledge-spaces"] });
      navigate("/spaces");
    },
  });

  const acceptFile = (selected?: File) => {
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith(".pdf")) {
      setFile(null);
      return;
    }
    setFile(selected);
  };
  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => acceptFile(event.target.files?.[0]);
  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    acceptFile(event.dataTransfer.files[0]);
  };
  const startRename = () => {
    setSpaceName(space?.name || "");
    setEditing(true);
  };
  const startSpaceChat = () => {
    if (space) openChat.mutate({ title: `${space.name} Chat`, scope_type: "knowledge_space", scope_id: space.id });
  };
  const startDocumentChat = (documentId: string, title: string) => {
    openChat.mutate({ title, scope_type: "document", scope_id: documentId });
  };

  if (spaces.isLoading) return <div className="loading-panel"><LoaderCircle className="spin" /> Loading space…</div>;
  if (!space) {
    return <div className="empty-panel"><h3>Space not found</h3><Link to="/spaces" className="button button-secondary"><ArrowLeft size={16} /> Back to spaces</Link></div>;
  }

  const readyCount = documents.data?.filter((document) => document.status === "ready").length || 0;

  return (
    <section className="content-page space-detail-page">
      <Link to="/spaces" className="back-link"><ArrowLeft size={15} /> All spaces</Link>
      <header className="space-detail-header">
        <div className="space-heading">
          <div className="space-heading-icon"><FolderOpen size={22} /></div>
          <div>
            <span className="eyebrow">KNOWLEDGE SPACE</span>
            <h1>{space.name}</h1>
            <p>{space.description || "A home for related documents and ideas."}</p>
          </div>
        </div>
        <div className="space-header-actions">
          <button className="button button-secondary" onClick={startRename}><Pencil size={15} /> Edit space</button>
          <button className="button button-primary" onClick={startSpaceChat} disabled={openChat.isPending}>
            {openChat.isPending ? <LoaderCircle size={16} className="spin" /> : <MessageCircle size={16} />}
            Chat with space
          </button>
          <button className="icon-button danger-icon" title="Delete space" aria-label="Delete knowledge space" onClick={() => {
            if (window.confirm(`Delete "${space.name}" and all its documents?`)) removeSpace.mutate();
          }}><Trash2 size={17} /></button>
        </div>
      </header>

      {editing && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setEditing(false);
        }}>
          <form className="create-dialog" onSubmit={(event) => { event.preventDefault(); renameSpace.mutate(); }}>
            <div className="dialog-heading">
              <span className="dialog-icon"><Pencil size={18} /></span>
              <div><h2>Rename this space</h2><p>Choose a name that’s easy to recognize.</p></div>
              <button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setEditing(false)}><X size={18} /></button>
            </div>
            <label htmlFor="rename-space">Space name</label>
            <input id="rename-space" autoFocus maxLength={200} value={spaceName} onChange={(event) => setSpaceName(event.target.value)} required />
            {renameSpace.isError && <p className="form-error">Could not rename the space. The name may already be in use.</p>}
            <div className="dialog-actions">
              <button type="button" className="button button-quiet" onClick={() => setEditing(false)}>Cancel</button>
              <button className="button button-primary" disabled={renameSpace.isPending || !spaceName.trim()}>{renameSpace.isPending ? "Saving…" : "Save changes"}</button>
            </div>
          </form>
        </div>
      )}

      {removeSpace.isError && <div className="inline-error" role="alert">Could not delete the space. Please try again.</div>}
      {openChat.isError && <div className="inline-error" role="alert">Could not open this chat. Please try again.</div>}

      <div className="space-summary-row">
        <div><span className="summary-icon"><FileText size={16} /></span><span><b>{documents.data?.length ?? 0}</b> documents</span></div>
        <span className="summary-separator" />
        <div><span className="summary-icon summary-ready"><CheckCircle2 size={16} /></span><span><b>{readyCount}</b> ready to chat</span></div>
      </div>

      <div className="section-heading docs-heading">
        <div><h2>Documents</h2><p>Add PDFs to make this space searchable.</p></div>
      </div>

      <label
        className={`upload-dropzone${dragging ? " dragging" : ""}${file ? " has-file" : ""}`}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <input type="file" accept=".pdf,application/pdf" onChange={handleFileInput} hidden />
        <span className="upload-icon">{file ? <FileText size={22} /> : <UploadCloud size={23} />}</span>
        <span className="upload-copy">
          <strong>{file ? file.name : "Drop a PDF here, or browse files"}</strong>
          <small>{file ? `${(file.size / (1024 * 1024)).toFixed(1)} MB · Ready to upload` : "PDF files up to 25 MB · Text is extracted and indexed locally"}</small>
        </span>
        {file && <button type="button" className="icon-button" aria-label="Remove selected file" onClick={(event) => { event.preventDefault(); setFile(null); }}><X size={17} /></button>}
        {!file && <span className="browse-button">Choose PDF</span>}
      </label>

      <div className="upload-actions">
        <span className="upload-footnote"><BookOpen size={14} /> Your documents remain private to your workspace.</span>
        <button className="button button-primary" disabled={!file || upload.isPending} onClick={() => file && upload.mutate(file)}>
          {upload.isPending ? <><LoaderCircle size={16} className="spin" /> Uploading & indexing…</> : <><Plus size={16} /> Add document</>}
        </button>
      </div>
      {upload.isError && <div className="inline-error" role="alert">Upload failed. Check that the PDF is valid and smaller than 25 MB, then try again.</div>}
      {upload.isSuccess && <div className="upload-success"><CheckCircle2 size={16} /> PDF uploaded and indexed.</div>}

      {documents.isLoading ? (
        <div className="document-list"><div className="document-skeleton" /><div className="document-skeleton" /></div>
      ) : documents.isError ? (
        <div className="empty-panel compact-empty"><p>Documents couldn’t be loaded.</p><button className="button button-secondary" onClick={() => documents.refetch()}>Try again</button></div>
      ) : documents.data?.length ? (
        <div className="document-list">
          {documents.data.map((document) => (
            <article className="document-row" key={document.id}>
              <div className="document-icon"><FileText size={19} /></div>
              <div className="document-info">
                <strong>{document.name}</strong>
                <span>{document.page_count ? `${document.page_count} pages · ` : ""}{(document.size_bytes / (1024 * 1024)).toFixed(1)} MB · Added {new Date(document.created_at).toLocaleDateString()}</span>
              </div>
              <span className={`status-badge status-${document.status}`}>
                {document.status === "ready" ? <CheckCircle2 size={13} /> : document.status === "failed" || document.status === "scanned" ? <CircleAlert size={13} /> : <LoaderCircle size={13} className={document.status === "processing" ? "spin" : ""} />}
                {document.status}
              </span>
              {document.status === "scanned" && <span className="document-warning" title={document.error_message || "OCR required"}><CircleAlert size={15} /></span>}
              <button className="button button-quiet doc-chat-button" disabled={document.status !== "ready" || openChat.isPending} onClick={() => startDocumentChat(document.id, document.name)}>
                <MessageCircle size={15} /> Chat
              </button>
              <button className="icon-button doc-delete" aria-label={`Delete ${document.name}`} disabled={deleteDocument.isPending} onClick={() => {
                if (window.confirm(`Delete "${document.name}"?`)) deleteDocument.mutate(document.id);
              }}><Trash2 size={16} /></button>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-panel compact-empty document-empty">
          <div className="empty-icon"><FileText size={21} /></div>
          <h3>No documents in this space yet</h3>
          <p>Upload a PDF and it will become searchable for grounded answers.</p>
        </div>
      )}

      <div className="space-detail-bottom"><Link to="/spaces"><ArrowLeft size={14} /> Back to all spaces</Link><span>AskMyDocs keeps sources attached to every answer.</span><ArrowRight size={14} /></div>
    </section>
  );
}
