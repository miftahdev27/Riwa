/** Renders admin-authored text exactly as entered. "## " = heading, "- " = bullet, blank line = paragraph. No HTML injection. */
export function RichText({ body, className = "" }: { body: string; className?: string }) {
  const blocks = body.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={`space-y-4 leading-relaxed text-mocha ${className}`}>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => l.startsWith("- "))) return <ul key={i} className="list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{l.slice(2)}</li>)}</ul>;
        return lines.map((l, j) => l.startsWith("## ")
          ? <h2 key={`${i}-${j}`} className="pt-2 font-display text-2xl font-semibold text-espresso">{l.slice(3)}</h2>
          : <p key={`${i}-${j}`} className="prose-copy">{l}</p>);
      })}
    </div>
  );
}
