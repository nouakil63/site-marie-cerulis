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
      <main id="contenu" className="article">
        <a className="text-link" href="/blog">
          Le journal
        </a>
        <span className="overline">{post.category}</span>
        <h1>{post.title}</h1>
        <p className="lead">{post.excerpt}</p>
        <img src={`/images/${post.image}.jpg`} alt="" />
        {post.body.split(/\n\s*\n/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        <a className="button" href="/rendez-vous">
          Prendre un temps pour soi
        </a>
      </main>
    </Shell>
  );
}
