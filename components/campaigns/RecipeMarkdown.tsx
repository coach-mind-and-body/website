"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Recipe text for a gift. Loaded only when a recipe gift is opened. */
export default function RecipeMarkdown({ body }: { body: string }) {
  return (
    <div className="cmp-recipe">
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml>
        {body}
      </ReactMarkdown>
    </div>
  );
}
