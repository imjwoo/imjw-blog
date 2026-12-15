import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Github } from "lucide-react";
import {
  getProjectBySlug,
  projects,
  type ProjectFigure,
  type ProjectPendingKey,
} from "@/data/site";
import {
  OnThisPageNav,
  type OnThisPageItem,
} from "@/components/sections/on-this-page-nav";
import { KickytimeArchitecture } from "@/components/sections/kickytime-architecture";
import { ProjectImageCarousel } from "@/components/sections/project-image-carousel";

type ProjectDetailPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: ProjectDetailPageProps) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);

  if (!project) {
    return {};
  }

  return {
    title: `${project.title} | Projects`,
    description: project.summary,
  };
}

export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);

  if (!project) {
    notFound();
  }

  const isPending = (key: ProjectPendingKey) =>
    project.pending?.includes(key) ?? false;
  const teamTag = project.teamTag ?? project.meta;
  const lead = project.lead ?? project.summary;
  const stack = project.stack;

  const figuresFor = (section: ProjectFigure["section"]) =>
    project.figures?.filter((figure) => figure.section === section) ?? [];

  const showResults = Boolean(project.results?.length) || isPending("results");

  const navItems: OnThisPageItem[] = [
    { id: "overview", label: "Overview" },
    { id: "architecture", label: "Architecture" },
    { id: "key-work", label: "Key Work" },
    { id: "troubleshooting", label: "Troubleshooting" },
    ...(showResults ? [{ id: "results", label: "Results" }] : []),
    { id: "learning", label: "Learning" },
  ];

  return (
    <article>
      <Link
        href="/projects"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Projects
      </Link>

      {/* 헤더 밴드 — 상단 앵커 + 메타 + 가로 스택 */}
      <header className="mt-8 border-b border-border pb-8">
        <p className="section-label">{teamTag}</p>
        <p className="mt-3 max-w-2xl text-2xl font-semibold leading-snug tracking-tight text-foreground">
          {lead}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          <span>{project.period}</span>
          {project.team || isPending("team") ? (
            <>
              <span aria-hidden="true" className="h-3 w-px bg-border" />
              <span className="inline-flex items-center gap-1.5">
                <span>Team</span>
                {isPending("team") ? (
                  <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                    확인 필요
                  </span>
                ) : (
                  <span className="font-medium text-foreground">
                    {project.team}
                  </span>
                )}
              </span>
            </>
          ) : null}
        </div>
        {project.personalPeriod ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>{project.personalPeriod}</span>
            <span aria-hidden="true" className="h-3 w-px bg-border" />
            <span className="font-medium text-foreground">개인 재배포</span>
          </div>
        ) : null}

        {/* 레포 링크 — 역할 라벨 칩 (프론트/백엔드/인프라) */}
        <ul className="mt-3 flex flex-wrap gap-2">
          {(project.repos ?? [{ label: "GitHub", url: project.github }]).map(
            (repo) => (
              <li key={repo.label}>
                <RepoChip repo={repo} />
              </li>
            ),
          )}
        </ul>

        {/* Stack — 로고 + 명칭, 가로 배치 (핸드오프 5번) */}
        {stack?.length ? (
          <ul className="mt-6 flex flex-wrap gap-2">
            {stack.map((item) => (
              <li
                key={item.name}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-card py-1.5 pl-1.5 pr-3"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white ring-1 ring-border">
                  <Image
                    src={item.logo}
                    alt=""
                    width={18}
                    height={18}
                    className="h-[18px] w-[18px] object-contain"
                  />
                </span>
                <span className="shrink-0 whitespace-nowrap text-sm font-medium text-foreground">
                  {item.name}
                </span>
                {item.sub ? (
                  <span className="break-keep text-xs text-muted-foreground">
                    {item.sub}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </header>

      <div className="mt-10 grid grid-cols-1 gap-x-12 gap-y-8 lg:grid-cols-[170px_minmax(0,1fr)] lg:items-start">
        {/* 사이드바 — ON THIS PAGE 네비만, sticky 고정 */}
        <aside className="hidden lg:sticky lg:top-6 lg:block">
          <OnThisPageNav items={navItems} />
        </aside>

        {/* 본문 */}
        <div className="min-w-0">
          {/* 문제 정의 한 줄 */}
          {isPending("problem") ? (
            <PendingBlock
              label="문제 정의 한 줄"
              note="실제 문장 확인 필요 (핸드오프 7번)"
            />
          ) : project.problem ? (
            <p className="border-l-2 border-primary/60 pl-4 text-base leading-8 text-foreground">
              {project.problem}
            </p>
          ) : null}

          <div className="mt-4">
            {/* Overview. — 담당 역할 + 팀 구성 */}
            <Section id="overview" title="Overview.">
              <SimpleList items={project.role} />
            </Section>

            {/* Architecture. — 구성도 + 선택 이유 + Security 서브섹션 */}
            <Section id="architecture" title="Architecture.">
              <SimpleList items={project.architecture} />

              {project.slug === "kickytime" ? (
                <div className="mt-8">
                  <KickytimeArchitecture />
                  <p className="mt-2.5 text-xs text-muted-foreground">
                    AWS 3-tier architecture (공식 AWS 아이콘)
                  </p>
                </div>
              ) : null}

              {project.architectureImage ? (
                <div className="mt-8">
                  <div className="overflow-x-auto rounded-lg border border-border bg-white p-4 sm:p-6">
                    <Image
                      src={project.architectureImage.src}
                      alt={project.architectureImage.alt}
                      width={project.architectureImage.width}
                      height={project.architectureImage.height}
                      sizes="(min-width: 1024px) 720px, 680px"
                      className="h-auto w-full min-w-[680px]"
                    />
                  </div>
                  <p className="mt-2.5 text-xs text-muted-foreground">
                    {project.architectureImage.caption}
                  </p>
                </div>
              ) : null}

              <Figures figures={figuresFor("architecture")} />

              {project.images?.length ? (
                <ProjectImageCarousel images={project.images} />
              ) : null}

              {/* Security. — 옅은 배경 카드 서브섹션 */}
              {project.security?.length || isPending("security") ? (
                <div className="mt-8 rounded-lg border border-border bg-muted/40 p-5">
                  <h3 className="text-[15px] font-medium text-foreground">
                    Security.
                  </h3>
                  <div className="mt-3">
                    {isPending("security") ? (
                      <PendingInline note="네트워크 격리 · IAM · Secrets · 암호화 중 실제 적용분만 확인 필요" />
                    ) : project.security?.length ? (
                      <SimpleList items={project.security} />
                    ) : null}
                  </div>
                </div>
              ) : null}
            </Section>

            {/* Key Work. — 구현 상세 */}
            <Section id="key-work" title="Key Work.">
              <SimpleList items={project.keyWork} />
              <Figures figures={figuresFor("key-work")} />
            </Section>

            {/* Troubleshooting. — Problem / Root Cause / Action */}
            <Section id="troubleshooting" title="Troubleshooting.">
              <div className="space-y-8">
                {project.troubleshooting.map((item) => (
                  <div
                    key={item.problem}
                    className="space-y-4 border-t border-border pt-6 first:border-t-0 first:pt-0"
                  >
                    <TroubleRow label="Problem" body={item.problem} />
                    <TroubleRow label="Root Cause" body={item.rootCause} />
                    <TroubleRow label="Action" body={item.action} />
                  </div>
                ))}
              </div>
            </Section>

            {/* Results. — 정량 지표 우선 */}
            {showResults ? (
              <Section id="results" title="Results.">
                {isPending("results") ? (
                  <PendingBlock
                    label="결과 · 성과 지표"
                    note="배포 방식(수동→자동) · 배포 시간 · 환경 재현 등 실제 수치 확인 필요"
                  />
                ) : project.results?.length ? (
                  <dl className="divide-y divide-border border-y border-border">
                    {project.results.map((metric) => (
                      <div
                        key={metric.label}
                        className="grid gap-2 py-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-6"
                      >
                        <dt className="text-xs font-medium tracking-wide text-muted-foreground">
                          {metric.label}
                        </dt>
                        <dd className="break-keep text-sm font-medium leading-6 text-foreground">
                          {metric.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </Section>
            ) : null}

            {/* Learning. — 회고 · 개선점 */}
            <Section id="learning" title="Learning.">
              <SimpleList items={project.learnings} />
              {project.nextSteps?.length ? (
                <div className="mt-5">
                  <SubLabel>Next</SubLabel>
                  <div className="mt-1">
                    <SimpleList items={project.nextSteps} />
                  </div>
                </div>
              ) : null}
            </Section>
          </div>
        </div>
      </div>
    </article>
  );
}

// 레포 칩 — GitHub 아이콘 + 역할 라벨. url 없으면 "확인 필요" 비활성 칩.
function RepoChip({ repo }: { repo: { label: string; url?: string } }) {
  const base =
    "inline-flex items-center gap-2 rounded-lg border border-border py-1.5 pl-3 pr-3 text-sm";

  if (!repo.url) {
    return (
      <span
        className={`${base} border-dashed bg-transparent text-muted-foreground`}
      >
        <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="font-medium">{repo.label}</span>
        <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
          확인 필요
        </span>
      </span>
    );
  }

  return (
    <Link
      href={repo.url}
      target="_blank"
      rel="noreferrer"
      className={`${base} bg-card font-medium text-foreground transition-colors hover:border-foreground/30 hover:bg-muted`}
    >
      <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{repo.label}</span>
      <ExternalLink
        className="h-3.5 w-3.5 text-muted-foreground"
        aria-hidden="true"
      />
    </Link>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 py-11 first:pt-2">
      <h2 className="text-[17px] font-medium tracking-tight text-foreground">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

// 본문 그림 — 공용 포트폴리오 PDF와 같은 이미지를 씁니다.
function Figures({ figures }: { figures: ProjectFigure[] }) {
  if (!figures.length) return null;
  return (
    <div className="mt-8 space-y-8">
      {figures.map((figure) => (
        <figure key={figure.src}>
          <div className="overflow-x-auto rounded-lg border border-border bg-white p-4 sm:p-6">
            <Image
              src={figure.src}
              alt={figure.alt}
              width={figure.width}
              height={figure.height}
              sizes="(min-width: 1024px) 720px, 680px"
              className="h-auto w-full min-w-[560px]"
            />
          </div>
          <figcaption className="mt-2.5 text-xs text-muted-foreground">
            {figure.caption}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function SubLabel({ children }: { children: ReactNode }) {
  return <p className="section-label">{children}</p>;
}

function SimpleList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3 text-sm leading-7 text-muted-foreground">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <span className="mt-[11px] h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
          <span className="break-keep">{item}</span>
        </li>
      ))}
    </ul>
  );
}

function TroubleRow({ label, body }: { label: string; body: string }) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:gap-4">
      <span className="inline-flex h-fit w-fit shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-border px-2.5 py-0.5 text-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground sm:mt-0.5 sm:w-[108px]">
        {label}
      </span>
      <p className="break-keep text-sm leading-7 text-muted-foreground">
        {body}
      </p>
    </div>
  );
}

// 사실 확인 전 필드용 플레이스홀더 — 임의로 채우지 않았음을 명시 (핸드오프 지시)
function PendingBlock({ label, note }: { label: string; note: string }) {
  return (
    <div className="rounded-lg border border-dashed border-primary/40 bg-primary/[0.03] p-4">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
          확인 필요
        </span>
        <span className="text-sm font-medium text-foreground">{label}</span>
      </div>
      <p className="mt-1.5 text-xs leading-6 text-muted-foreground">{note}</p>
    </div>
  );
}

function PendingInline({ note }: { note: string }) {
  return (
    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
        확인 필요
      </span>
      <span className="text-xs">{note}</span>
    </p>
  );
}
