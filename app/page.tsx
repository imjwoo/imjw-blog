import { HomeChat } from "@/components/home/home-chat";
import { blogReady, posts } from "@/data/site";

const recentPosts = (blogReady ? [...posts] : [])
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, 3)
  .map(({ slug, title, date }) => ({ slug, title, date }));

export default function HomePage() {
  return <HomeChat posts={recentPosts} />;
}
