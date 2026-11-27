import { Shell } from "@/components/Shell";
import PostCards from "@/components/PostCards";
import { listPosts } from "@/lib/server";
export const dynamic = "force-dynamic";
export const metadata = { title: "Le journal" };
export default async function Blog() {
  return (
    <Shell>
      <main id="contenu">
        <div className="page-intro">
          <span className="overline">Le journal de Marie</span>
          <h1>Au fil du vivant.</h1>
          <p>
            Des mots, des idées et des invitations à porter un autre regard sur
            le quotidien.
          </p>
        </div>
        <section className="section blog-list">
          <PostCards posts={await listPosts()} />
        </section>
      </main>
    </Shell>
  );
}
