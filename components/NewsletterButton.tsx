"use client";

import { Node, mergeAttributes } from "@tiptap/core";
import type { Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { NodeSelection } from "@tiptap/pm/state";
import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  GOLD_BUTTON_STYLE,
  isAbsoluteHttpsUrl,
} from "@shared/newsletterButton";

/** Block the editor can insert, edit, and delete. Saved HTML is an empty marker div. */
export const NewsletterButton = Node.create({
  name: "newsletterButton",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      label: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-label") ?? "",
        renderHTML: (attributes) =>
          attributes.label ? { "data-label": attributes.label } : {},
      },
      href: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-href") ?? "",
        renderHTML: (attributes) =>
          attributes.href ? { "data-href": attributes.href } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-nl-button]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-nl-button": "true" }, HTMLAttributes),
    ];
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("div");
      const pill = document.createElement("span");
      dom.append(pill);
      dom.setAttribute("data-nl-button", "true");
      dom.contentEditable = "false";
      dom.style.display = "block";
      dom.style.textAlign = "center";
      dom.style.margin = "28px 0";
      dom.style.cursor = "pointer";
      pill.style.cssText = `${GOLD_BUTTON_STYLE}font-family:'Nunito Sans',Arial,sans-serif;max-width:100%;pointer-events:none;`;

      const paint = (current: { attrs: { label?: string; href?: string } }) => {
        pill.textContent = current.attrs.label || "Button";
        dom.title = current.attrs.href || "";
      };
      paint(node);

      return {
        dom,
        update: (updated) => {
          if (updated.type.name !== "newsletterButton") return false;
          paint(updated);
          return true;
        },
        ignoreMutation: () => true,
      };
    };
  },
});

export function placeNewsletterButton(
  editor: Editor,
  label: string,
  href: string,
  editPos?: number | null
): boolean {
  const text = label.trim();
  const url = href.trim();
  if (!text || !isAbsoluteHttpsUrl(url)) return false;

  if (editPos != null) {
    const node = editor.state.doc.nodeAt(editPos);
    if (!node || node.type.name !== "newsletterButton") return false;
    return editor
      .chain()
      .focus()
      .setNodeSelection(editPos)
      .updateAttributes("newsletterButton", { label: text, href: url })
      .run();
  }

  const content = {
    type: "newsletterButton",
    attrs: { label: text, href: url },
  };
  const { selection } = editor.state;
  if (
    selection instanceof NodeSelection &&
    selection.node.type.name === "newsletterButton"
  ) {
    return editor.chain().focus().insertContentAt(selection.to, content).run();
  }
  return editor.chain().focus().insertContent(content).run();
}

export function NewsletterButtonBubble({
  editor,
  onEdit,
}: {
  editor: Editor;
  onEdit: () => void;
}) {
  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: "top", offset: 8 }}
      shouldShow={({ editor: ed }) => ed.isActive("newsletterButton")}
    >
      <div
        className="flex items-center gap-1 px-1.5 py-1 rounded-lg shadow-xl"
        style={{
          background: "oklch(0.18 0.025 160)",
          border: "1px solid oklch(0.32 0.02 160)",
        }}
      >
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            onEdit();
          }}
          className="px-2 py-1 rounded text-xs font-bold"
          style={{ color: "oklch(0.92 0.01 160)" }}
        >
          Edit
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            editor.chain().focus().deleteSelection().run();
          }}
          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-bold"
          style={{ color: "oklch(0.72 0.07 10)" }}
        >
          <Trash2 size={14} /> Remove
        </button>
      </div>
    </BubbleMenu>
  );
}

export function NewsletterButtonDialog({
  open,
  mode,
  label,
  href,
  onClose,
  onSubmit,
  onRemove,
}: {
  open: boolean;
  mode: "insert" | "edit";
  label: string;
  href: string;
  onClose: () => void;
  onSubmit: (label: string, href: string) => void;
  onRemove?: () => void;
}) {
  if (!open) return null;
  return (
    <NewsletterButtonDialogForm
      key={`${mode}:${label}:${href}`}
      mode={mode}
      label={label}
      href={href}
      onClose={onClose}
      onSubmit={onSubmit}
      onRemove={onRemove}
    />
  );
}

function NewsletterButtonDialogForm({
  mode,
  label,
  href,
  onClose,
  onSubmit,
  onRemove,
}: {
  mode: "insert" | "edit";
  label: string;
  href: string;
  onClose: () => void;
  onSubmit: (label: string, href: string) => void;
  onRemove?: () => void;
}) {
  const [text, setText] = useState(label);
  const [link, setLink] = useState(href);
  const [error, setError] = useState("");
  const textRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    textRef.current?.focus();
  }, []);

  const submit = () => {
    const nextText = text.trim();
    const nextLink = link.trim();
    if (!nextText) {
      setError("Enter the button text.");
      return;
    }
    if (!isAbsoluteHttpsUrl(nextLink)) {
      setError("Use a full https:// link.");
      return;
    }
    onSubmit(nextText, nextLink);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center"
      style={{ background: "oklch(0 0 0 / 0.45)" }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="nl-button-dialog-title"
        className="w-full max-w-md mx-4 rounded-xl bg-white shadow-2xl p-5 space-y-3"
      >
        <h3 id="nl-button-dialog-title" className="font-bold text-base" style={{ color: "#5a3e28" }}>
          {mode === "edit" ? "Edit button" : "Insert button"}
        </h3>
        <p className="text-xs" style={{ color: "#8a7060" }}>
          {mode === "edit"
            ? "Update this gold button, or remove it."
            : "Drops a gold button where the cursor is. You can add more than one."}
        </p>
        <label className="block text-xs font-bold" style={{ color: "#5a3e28" }} htmlFor="nl-button-text">
          Button text
        </label>
        <input
          id="nl-button-text"
          ref={textRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
            if (e.key === "Escape") onClose();
          }}
          placeholder="Read this"
          className="w-full rounded-lg px-3.5 py-2.5 text-sm border outline-none"
          style={{ borderColor: "oklch(0.90 0.015 80)" }}
        />
        <label className="block text-xs font-bold" style={{ color: "#5a3e28" }} htmlFor="nl-button-link">
          Link
        </label>
        <input
          id="nl-button-link"
          value={link}
          onChange={(e) => {
            setLink(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
            if (e.key === "Escape") onClose();
          }}
          placeholder="https://"
          className="w-full rounded-lg px-3.5 py-2.5 text-sm border outline-none"
          style={{ borderColor: error ? "#b42318" : "oklch(0.90 0.015 80)" }}
        />
        {error ? (
          <p className="text-xs" style={{ color: "#b42318" }}>
            {error}
          </p>
        ) : null}
        <div className="flex items-center justify-between gap-2 pt-1">
          {mode === "edit" && onRemove ? (
            <button
              type="button"
              onClick={onRemove}
              className="text-xs font-bold px-3 py-2 rounded-lg"
              style={{ color: "#b42318" }}
            >
              Remove
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-bold"
              style={{ background: "oklch(0.96 0.01 80)", color: "#5a3e28" }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              className="px-4 py-2 rounded-full text-xs font-bold text-white"
              style={{ background: "#c9a96e" }}
            >
              {mode === "edit" ? "Save" : "Insert"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
