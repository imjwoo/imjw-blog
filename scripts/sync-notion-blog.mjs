import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SAFE_SLUG_PATTERN = /^[a-z0-9가-힣]+(?:-[a-z0-9가-힣]+)*$/u;

function assertSafeSlug(slug) {
  if (!SAFE_SLUG_PATTERN.test(slug)) {
    throw new Error(`Unsafe blog slug: ${JSON.stringify(slug)}`);
  }
}

// Notion에서 삭제되거나 교체된 이미지의 이전 산출물이 배포에 남지 않도록
// 동기화 시작 시 생성 이미지 루트를 비우고 현재 콘텐츠만 다시 내려받습니다.
async function resetGeneratedBlogImages(blogImageRoot) {
  const root = path.resolve(blogImageRoot);
  await rm(root, { recursive: true, force: true });
  await mkdir(root, { recursive: true });
}

const notionToken = process.env.NOTION_TOKEN;
const databaseId = process.env.NOTION_DATABASE_ID;
const notionVersion = "2022-06-28";

const rootDir = process.cwd();
const generatedFile = path.join(rootDir, "data", "notion-posts.ts");
const blogImageRoot = path.join(rootDir, "public", "images", "blog");

async function notionFetch(endpoint, init = {}) {
  const response = await fetch(`https://api.notion.com/v1${endpoint}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${notionToken}`,
      "Notion-Version": notionVersion,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Notion API error ${response.status}: ${body}`);
  }

  return response.json();
}

function richTextToPlainText(richText = []) {
  return richText.map((item) => item.plain_text ?? "").join("");
}

// Notion rich text 를 인라인 조각으로 변환한다. 인접한 같은 종류(코드/일반)는 하나로 합친다.
// 인라인 코드가 하나도 없으면 spans 를 돌려주지 않아서(undefined) 생성 데이터가 커지지 않게 한다.
function richTextToInlineSegments(richText = []) {
  const spans = [];

  for (const item of richText) {
    const text = item.plain_text ?? "";
    if (!text) continue;
    const code = Boolean(item.annotations?.code);
    const last = spans[spans.length - 1];
    if (last && Boolean(last.code) === code) {
      last.text += text;
    } else {
      spans.push(code ? { text, code: true } : { text });
    }
  }

  const text = spans.map((span) => span.text).join("");
  const hasCode = spans.some((span) => span.code);
  return { text, spans: hasCode ? spans : undefined };
}

function titleProperty(properties) {
  const property = properties.Title ?? properties.Name ?? Object.values(properties).find((item) => item.type === "title");
  return richTextToPlainText(property?.title ?? "");
}

function textProperty(properties, name) {
  const property = properties[name];
  if (!property) return "";
  if (property.type === "rich_text") return richTextToPlainText(property.rich_text);
  if (property.type === "url") return property.url ?? "";
  return "";
}

function selectProperty(properties, name) {
  const property = properties[name];
  return property?.select?.name ?? "";
}

function multiSelectProperty(properties, name) {
  const property = properties[name];
  return property?.multi_select?.map((item) => item.name) ?? [];
}

function dateProperty(properties, name, fallback) {
  const property = properties[name];
  return property?.date?.start ?? fallback;
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9가-힣]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function headingId(value) {
  return slugify(value) || "section";
}

function isKeywordParagraph(text) {
  return /^키워드\s*:/i.test(text.trim());
}

function tableCellToPlainText(cell = []) {
  return richTextToPlainText(cell).trim();
}

function escapeMarkdownTableCell(value) {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function tableToMarkdown(headers, rows) {
  if (!headers.length) return "";

  const headerLine = `| ${headers.map(escapeMarkdownTableCell).join(" | ")} |`;
  const separatorLine = `| ${headers.map(() => "---").join(" | ")} |`;
  const rowLines = rows.map((row) => `| ${row.map(escapeMarkdownTableCell).join(" | ")} |`);

  return [headerLine, separatorLine, ...rowLines].join("\n");
}

async function notionTableToContentBlock(block) {
  const children = await fetchBlockChildren(block.id);
  const tableRows = children
    .filter((child) => child.type === "table_row")
    .map((row) => row.table_row.cells.map(tableCellToPlainText));

  if (tableRows.length === 0) return null;

  const hasColumnHeader = Boolean(block.table?.has_column_header);
  const headers = hasColumnHeader ? tableRows[0] : [];
  const rows = hasColumnHeader ? tableRows.slice(1) : tableRows;

  return {
    type: "table",
    headers,
    rows,
    markdown: tableToMarkdown(headers, rows),
  };
}

async function queryPublishedPages() {
  const pages = [];
  let cursor;
  // Publish Date 가 미래인 글은 그날 아침 배포 때 자동으로 공개됩니다(예약 발행).
  // 워크플로는 07:00 KST(= 전날 22:00 UTC)에 돌기 때문에 UTC 로 날짜를 계산하면
  // 하루 밀립니다. Notion 에 적는 날짜와 같은 기준이 되도록 KST 로 맞춥니다.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());

  do {
    const body = {
      page_size: 100,
      filter: {
        and: [
          {
            property: "Status",
            select: { equals: "Published" },
          },
          {
            property: "Publish Date",
            date: { on_or_before: today },
          },
        ],
      },
      sorts: [
        {
          property: "Publish Date",
          direction: "descending",
        },
      ],
      ...(cursor ? { start_cursor: cursor } : {}),
    };

    const data = await notionFetch(`/databases/${databaseId}/query`, {
      method: "POST",
      body: JSON.stringify(body),
    });

    pages.push(...data.results);
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);

  return pages;
}

async function fetchBlockChildren(blockId) {
  const blocks = [];
  let cursor;

  do {
    const data = await notionFetch(
      `/blocks/${blockId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`,
    );
    blocks.push(...data.results);
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);

  return blocks;
}

async function fetchContentBlocks(blockId) {
  const directChildren = await fetchBlockChildren(blockId);
  const contentBlocks = [];
  const nonContentContainers = new Set(["table", "child_page", "child_database"]);

  for (const block of directChildren) {
    contentBlocks.push(block);

    if (block.has_children && !nonContentContainers.has(block.type)) {
      contentBlocks.push(...(await fetchContentBlocks(block.id)));
    }
  }

  return contentBlocks;
}

function imageExtension(url, contentType) {
  const pathname = new URL(url).pathname;
  const ext = path.extname(pathname).toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg"].includes(ext)) {
    return ext;
  }
  if (contentType?.includes("png")) return ".png";
  if (contentType?.includes("webp")) return ".webp";
  if (contentType?.includes("gif")) return ".gif";
  if (contentType?.includes("svg")) return ".svg";
  return ".jpg";
}

async function downloadImage(url, slug, index) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download image ${url}: ${response.status}`);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const ext = imageExtension(url, contentType);
  const imageDir = path.join(blogImageRoot, slug);
  const fileName = `image-${String(index).padStart(2, "0")}${ext}`;
  const filePath = path.join(imageDir, fileName);

  await mkdir(imageDir, { recursive: true });
  const arrayBuffer = await response.arrayBuffer();
  await writeFile(filePath, Buffer.from(arrayBuffer));

  return `/images/blog/${slug}/${fileName}`;
}

async function flushList(blocks, listState) {
  if (!listState.type || listState.items.length === 0) return;
  blocks.push({ type: listState.type, sourceId: listState.sourceId, items: [...listState.items] });
  listState.type = null;
  listState.items = [];
  listState.sourceId = null;
}

export async function convertBlocksToContent(blocks, slug) {
  const content = [];
  const toc = [];
  const listState = { type: null, items: [], sourceId: null };
  let imageIndex = 1;

  for (const block of blocks) {
    const type = block.type;

    if (type !== "bulleted_list_item" && type !== "numbered_list_item") {
      await flushList(content, listState);
    }

    if (type === "paragraph") {
      const { text: rawText, spans } = richTextToInlineSegments(block.paragraph.rich_text);
      const text = rawText.trim();
      // Tags are already sourced from the Notion database property, so skip inline keyword metadata.
      if (text && !isKeywordParagraph(text)) {
        content.push(spans ? { type: "paragraph", sourceId: block.id, text, spans } : { type: "paragraph", sourceId: block.id, text });
      }
    }

    if (["heading_1", "heading_2", "heading_3"].includes(type)) {
      const text = richTextToPlainText(block[type].rich_text).trim();
      if (text) {
        const level = Number(type.replace("heading_", ""));
        const id = headingId(text);
        toc.push(text);
        content.push({ type: "heading", sourceId: block.id, level, text, id });
      }
    }

    if (type === "quote") {
      const text = richTextToPlainText(block.quote.rich_text).trim();
      if (text) content.push({ type: "quote", sourceId: block.id, text });
    }

    if (type === "callout") {
      const text = richTextToPlainText(block.callout.rich_text).trim();
      if (text) content.push({ type: "quote", sourceId: block.id, text });
    }

    if (type === "code") {
      const code = richTextToPlainText(block.code.rich_text);
      content.push({ type: "code", sourceId: block.id, code, language: block.code.language });
    }

    if (type === "divider") {
      content.push({ type: "divider", sourceId: block.id });
    }

    if (type === "table") {
      // Notion tables expose their rows as table_row children, so fetch and preserve them as markdown-style table data.
      const tableBlock = await notionTableToContentBlock(block);
      if (tableBlock) content.push({ ...tableBlock, sourceId: block.id });
    }

    if (type === "bulleted_list_item") {
      if (listState.type !== "bulletedList") {
        await flushList(content, listState);
        listState.type = "bulletedList";
        listState.sourceId = block.id;
      }
      listState.items.push(richTextToPlainText(block.bulleted_list_item.rich_text).trim());
    }

    if (type === "numbered_list_item") {
      if (listState.type !== "numberedList") {
        await flushList(content, listState);
        listState.type = "numberedList";
        listState.sourceId = block.id;
      }
      listState.items.push(richTextToPlainText(block.numbered_list_item.rich_text).trim());
    }

    if (type === "image") {
      const image = block.image;
      const url = image.type === "external" ? image.external.url : image.file.url;
      const alt = richTextToPlainText(image.caption).trim();
      const src = await downloadImage(url, slug, imageIndex);
      imageIndex += 1;
      content.push({ type: "image", sourceId: block.id, src, alt });
    }
  }

  await flushList(content, listState);

  return { content, toc };
}

async function pageToPost(page) {
  const { properties } = page;
  const title = titleProperty(properties);
  const slug = textProperty(properties, "Slug") || slugify(title);
  const summary = textProperty(properties, "Summary");
  const category = selectProperty(properties, "Category");
  const subcategory = selectProperty(properties, "Subcategory");
  const tags = multiSelectProperty(properties, "Tags");
  const date = dateProperty(properties, "Publish Date", page.created_time.slice(0, 10));

  if (!title || !slug || !category) {
    throw new Error(`Missing required Notion properties for page ${page.id}`);
  }

  assertSafeSlug(slug);
  const blocks = await fetchContentBlocks(page.id);
  console.log(
    `[Notion blocks] ${slug}: ${blocks.length} content block(s), ${blocks.filter((block) => block.type === "code").length} code block(s)`,
  );
  const { content, toc } = await convertBlocksToContent(blocks, slug);

  return {
    slug,
    title,
    excerpt: summary,
    date,
    category,
    subcategory,
    tags,
    toc,
    content,
  };
}

/**
 * 블로그 사이드바에 쓸 카테고리 목록을 글에서 직접 만들어냅니다.
 * Notion 에서 소분류를 추가/삭제하면 별도 작업 없이 사이트에 반영됩니다.
 * 대분류·소분류 모두 가나다순으로 정렬합니다.
 */
function buildCategoryGroups(posts) {
  const collator = new Intl.Collator("ko");
  const grouped = new Map();

  for (const post of posts) {
    if (!post.category) continue;
    if (!grouped.has(post.category)) grouped.set(post.category, new Set());
    if (post.subcategory) grouped.get(post.category).add(post.subcategory);
  }

  return [...grouped.entries()]
    .sort(([a], [b]) => collator.compare(a, b))
    .map(([label, items]) => ({
      label,
      items: [...items].sort((a, b) => collator.compare(a, b)),
    }));
}

async function main() {
  if (!notionToken || !databaseId) {
    console.log("Skipping Notion sync: NOTION_TOKEN or NOTION_DATABASE_ID is missing.");
    return;
  }
  const pages = await queryPublishedPages();
  const posts = [];

  // Notion에서 삭제되거나 다이어그램이 제거된 글의 이전 산출물이 배포에 남지 않도록
  // 동기화 시작 시 생성 이미지 루트를 비우고 현재 콘텐츠만 다시 만듭니다.
  await resetGeneratedBlogImages(blogImageRoot);

  for (const page of pages) {
    posts.push(await pageToPost(page));
  }

  const categoryGroups = buildCategoryGroups(posts);

  const source = `import type { BlogCategoryGroup, BlogPost } from "./site";

export const notionPosts: BlogPost[] = ${JSON.stringify(posts, null, 2)};

export const notionCategoryGroups: BlogCategoryGroup[] = ${JSON.stringify(categoryGroups, null, 2)};
`;

  await writeFile(generatedFile, source);
  console.log(
    `Synced ${posts.length} Notion blog post(s) across ${categoryGroups.length} categor(ies).`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
