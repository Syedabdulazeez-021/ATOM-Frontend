import type { Evidence } from "@atom/contracts";
import { formatDate } from "@/lib/format";

/** The quotes behind a finding, with a link to each source. */
export function SourceList({ evidence }: { evidence: Evidence[] }) {
  return evidence.map(({ quote, source_url, retrieved_at }) => {
    const host = hostOf(source_url);
    return (
      <figure key={source_url} className="mt-1.5 text-muted-foreground">
        <blockquote>&ldquo;{quote}&rdquo;</blockquote>
        <figcaption className="mt-1 text-xs">
          {host ? (
            <a
              href={source_url}
              target="_blank"
              rel="noreferrer"
              className="text-primary underline underline-offset-4"
            >
              {host}
            </a>
          ) : (
            "Unknown source"
          )}
          , checked {formatDate(retrieved_at)}
        </figcaption>
      </figure>
    );
  });
}

/** Null for anything that isn't a normal web link, so it never becomes one. */
function hostOf(address: string): string | null {
  if (!URL.canParse(address)) return null;
  const { protocol, hostname } = new URL(address);
  return protocol === "https:" || protocol === "http:" ? hostname : null;
}
