import Link from "next/link";
import { postImage } from "@/lib/site-content";
import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { listPosts } from "@/lib/server";
export const dynamic = "force-dynamic";
export default async function Article({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = (await listPosts()).find((p) => p.slug === slug);
  if (!post) notFound();
  return (
    <Shell>
      <main id="contenu" className="article" data-cms-post={post.id}>
        <Link className="text-link" href="/blog">
          Le journal
        </Link>
        <span className="overline">{post.category}</span>
        <h1>{post.title}</h1>
        <p className="lead">{post.excerpt}</p>
        <img src={postImage(post.image)} alt="" />
        {post.body.split(/\n\s*\n/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        <Link className="button" href="/rendez-vous">
          Prendre un temps pour soi
        </Link>
      </main>
    </Shell>
  );
}
