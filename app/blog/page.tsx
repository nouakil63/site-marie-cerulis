import { Text } from "@/components/SiteEditor";
import BotanicalAccent from "@/components/BotanicalAccent";
import { Shell } from "@/components/Shell";
import PostCards from "@/components/PostCards";
import { listPosts } from "@/lib/server";
export const dynamic = "force-dynamic";
export const metadata = { title: "Le journal" };
export default async function Blog() {
  return (
    <Shell>
      <main id="contenu">
        <div className="botanical-section">
          <BotanicalAccent placement="intro-left" />
          <div className="page-intro" data-cms-section="blog">
            <span className="overline"><Text section="blog" field="label" /></span>
            <h1><Text section="blog" field="title" /></h1>
            <p><Text section="blog" field="body" /></p>
          </div>
        </div>
        <section className="section blog-list">
          <PostCards posts={await listPosts()} />
        </section>
      </main>
    </Shell>
  );
}
