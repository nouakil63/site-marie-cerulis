import { postImage } from "@/lib/site-content";
import type { Post } from "@/lib/model";
export default function PostCards({ posts }: { posts: Post[] }) {
  return (
    <div className="post-grid">
      {posts.map((p) => (
        <a className="post-card" href={`/blog/${p.slug}`} key={p.id} data-cms-post={p.id}>
          <div className="post-image">
            <img src={postImage(p.image)} alt="" loading="lazy" />
          </div>
          <span className="category">{p.category}</span>
          <h3>{p.title}</h3>
          <p>{p.excerpt}</p>
          <span className="text-link">Lire l’article</span>
        </a>
      ))}
    </div>
  );
}
