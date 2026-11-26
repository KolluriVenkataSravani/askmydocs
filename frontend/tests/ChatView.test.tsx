import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatView } from "../src/components/ChatView";
import { chatApi } from "../src/services/api";
import type { Message } from "../src/types/api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderChat(messages: Message[] = []) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ChatView
        chat={{
          id: "chat-1",
          title: "Test conversation",
          scope_type: "global",
          scope_id: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }}
        messages={messages}
      />
    </QueryClientProvider>,
  );
}

describe("ChatView composer", () => {
  it("clears the typed question immediately when Enter sends it", async () => {
    const sendMock = vi.spyOn(chatApi, "send").mockReturnValue(new Promise(() => {}));
    renderChat();
    const composer = screen.getByRole("textbox", { name: "Your question" }) as HTMLTextAreaElement;

    fireEvent.change(composer, { target: { value: "Find the key points" } });
    fireEvent.keyDown(composer, { key: "Enter", code: "Enter", charCode: 13, shiftKey: false });

    expect(composer.value).toBe("");
    expect(screen.getByText("Find the key points")).toBeTruthy();
    expect(screen.getByText("Searching your sources and the web when needed…")).toBeTruthy();
    await waitFor(() => expect(sendMock).toHaveBeenCalledWith("chat-1", "Find the key points"));
  });

  it("keeps Shift+Enter as a newline instead of submitting", () => {
    const sendMock = vi.spyOn(chatApi, "send");
    renderChat();
    const composer = screen.getByRole("textbox", { name: "Your question" }) as HTMLTextAreaElement;

    fireEvent.change(composer, { target: { value: "First line" } });
    fireEvent.keyDown(composer, { key: "Enter", code: "Enter", charCode: 13, shiftKey: true });

    expect(composer.value).toBe("First line");
    expect(sendMock).not.toHaveBeenCalled();
  });
});

describe("ChatView sources", () => {
  it("shows a document page reference only once while keeping other pages", () => {
    const message: Message = {
      id: "assistant-1",
      role: "assistant",
      content: "Answer",
      created_at: new Date().toISOString(),
      citations: {
        retrieval_count: 3,
        sources: [
          {
            source_number: 1,
            document_id: "document-1",
            document_name: "Resume.pdf",
            page_number: 1,
            chunk_index: 0,
          },
          {
            source_number: 2,
            document_id: "document-1",
            document_name: "Resume.pdf",
            page_number: 1,
            chunk_index: 1,
          },
          {
            source_number: 3,
            document_id: "document-1",
            document_name: "Resume.pdf",
            page_number: 2,
            chunk_index: 2,
          },
        ],
      },
    };

    const { container } = renderChat([message]);

    expect(container.querySelectorAll(".source-chip")).toHaveLength(2);
    expect(screen.getAllByText("p. 1")).toHaveLength(1);
    expect(screen.getAllByText("p. 2")).toHaveLength(1);
  });

  it("renders unique web citations as external links", () => {
    const message: Message = {
      id: "assistant-web",
      role: "assistant",
      content: "Here is the latest information.",
      created_at: new Date().toISOString(),
      citations: {
        retrieval_count: 0,
        sources: [
          {
            source_type: "web",
            source_number: 1,
            title: "Public reference",
            url: "https://example.com/reference",
          },
          {
            source_type: "web",
            source_number: 2,
            title: "Duplicate reference",
            url: "https://example.com/reference",
          },
        ],
      },
    };

    const { container } = renderChat([message]);
    const citationLink = screen.getByRole("link", { name: /Public reference/ });

    expect(container.querySelectorAll(".source-chip")).toHaveLength(1);
    expect(citationLink.getAttribute("href")).toBe("https://example.com/reference");
    expect(citationLink.getAttribute("target")).toBe("_blank");
  });
});
