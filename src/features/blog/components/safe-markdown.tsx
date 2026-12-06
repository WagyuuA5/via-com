import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { sanitizeMarkdownSource, slugifyHeading } from "../utils";

export function SafeMarkdown({ content }: { content: string }) {
  const safeContent = sanitizeMarkdownSource(content);

  return (
    <div className="space-y-4 text-sm sm:text-base leading-relaxed text-foreground/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          h2: ({ children }) => {
            const text = String(children ?? "");
            return (
              <h2
                id={slugifyHeading(text)}
                className="pt-4 text-xl font-bold tracking-tight text-foreground scroll-mt-24"
              >
                {children}
              </h2>
            );
          },
          h3: ({ children }) => {
            const text = String(children ?? "");
            return (
              <h3
                id={slugifyHeading(text)}
                className="pt-2 text-lg font-semibold text-foreground scroll-mt-24"
              >
                {children}
              </h3>
            );
          },
          p: ({ children }) => (
            <p className="leading-relaxed text-muted-foreground">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1.5 text-muted-foreground">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1.5 text-muted-foreground">
              {children}
            </ol>
          ),
          a: ({ href, children }) => {
            const safeHref =
              href && !href.trim().toLowerCase().startsWith("javascript:")
                ? href
                : "#";
            const isExternal = safeHref.startsWith("http");
            return (
              <a
                href={safeHref}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noopener noreferrer" : undefined}
                className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {safeContent}
      </ReactMarkdown>
    </div>
  );
}
