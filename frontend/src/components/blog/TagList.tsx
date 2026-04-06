import Link from "next/link";

export default function TagList({
  tags,
  activeTag,
}: {
  tags: string[];
  activeTag?: string;
}) {
  return (
    <div className="flex gap-2 flex-wrap">
      <Link
        href="/"
        className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${
          !activeTag
            ? "bg-primary text-white"
            : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
        }`}
      >
        All
      </Link>
      {tags.map((tag) => (
        <Link
          key={tag}
          href={`/tags/${tag}`}
          className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${
            activeTag === tag
              ? "bg-primary text-white"
              : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
          }`}
        >
          {tag}
        </Link>
      ))}
    </div>
  );
}
