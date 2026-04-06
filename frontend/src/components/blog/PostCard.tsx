import Link from "next/link";
import type { Post } from "@/lib/posts";

const GRADIENTS = [
  "from-primary via-primary-dim to-secondary",
  "from-secondary via-primary to-primary-container",
  "from-tertiary via-primary-dim to-primary",
  "from-primary to-tertiary",
];

export default function PostCard({ post, index = 0 }: { post: Post; index?: number }) {
  const gradient = GRADIENTS[index % GRADIENTS.length];

  return (
    <Link href={`/posts/${post.slug}`} className="group">
      <article className="bg-white rounded-3xl overflow-hidden shadow-[0_10px_40px_rgba(70,71,211,0.06)] hover:shadow-[0_20px_60px_rgba(70,71,211,0.12)] transition-all duration-500 hover:-translate-y-2">
        {/* Gradient Thumbnail */}
        <div className={`relative h-52 bg-gradient-to-br ${gradient} p-8 flex flex-col justify-end overflow-hidden`}>
          {/* Pattern overlay */}
          <div
            className="absolute inset-0 opacity-10"
            style={{
              backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />
          {/* Icon */}
          <div className="absolute top-5 right-5 w-12 h-12 bg-white/15 backdrop-blur-sm rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
            <span className="material-symbols-outlined text-white text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
              code
            </span>
          </div>
          {/* Tags */}
          <div className="relative flex gap-1.5 flex-wrap">
            {post.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="text-[10px] font-bold bg-white/20 text-white backdrop-blur-sm px-2.5 py-1 rounded-full uppercase tracking-wider"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="p-6 flex flex-col gap-3">
          <h3 className="text-lg font-bold text-on-surface leading-snug group-hover:text-primary transition-colors line-clamp-2">
            {post.title}
          </h3>
          <p className="text-sm text-on-surface-variant leading-relaxed line-clamp-2">
            {post.summary}
          </p>
          <div className="flex items-center justify-between pt-3 border-t border-surface-container/50 mt-1">
            <time className="text-xs font-medium text-on-surface-variant">
              {post.date}
            </time>
            <div className="flex items-center gap-1.5 text-xs font-medium text-primary opacity-0 group-hover:opacity-100 transition-opacity">
              Read more
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
