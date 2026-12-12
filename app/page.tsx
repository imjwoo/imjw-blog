import { HomeChat } from "@/components/home/home-chat";
import { posts } from "@/data/site";

const recentPosts = [...posts]
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, 3)
  .map(({ slug, title, date }) => ({ slug, title, date }));

export default function HomePage() {
  return <HomeChat posts={recentPosts} />;
}
