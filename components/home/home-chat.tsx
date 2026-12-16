"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowUp, ArrowUpRight, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

export type HomePost = { slug: string; title: string; date: string };

type Topic = "intro" | "projects" | "career" | "stack" | "posts" | "contact" | "unknown";

type Message = { id: number; role: "user" | "answer"; text: string; topic?: Topic };

const suggestions: Array<{ label: string; topic: Topic }> = [
  { label: "어떤 엔지니어인가요?", topic: "intro" },
  { label: "프로젝트 보여줘", topic: "projects" },
  { label: "경력이 궁금해요", topic: "career" },
  { label: "다룰 수 있는 기술", topic: "stack" },
  { label: "최근에 쓴 글", topic: "posts" },
  { label: "연락처", topic: "contact" },
];

// 입력한 문장에 들어 있는 단어로 주제를 고른다. 위에 있을수록 먼저 맞춘다.
const keywordMap: Array<{ topic: Topic; words: string[] }> = [
  { topic: "contact", words: ["연락", "메일", "이메일", "email", "contact", "github", "깃허브", "깃헙"] },
  { topic: "posts", words: ["글", "블로그", "포스트", "blog", "post", "공부"] },
  { topic: "projects", words: ["프로젝트", "project", "포트폴리오", "kickytime", "킥키", "이중화", "장애", "ha", "쿠버", "kubernetes", "k8s", "aws", "홈랩", "모니터링"] },
  { topic: "career", words: ["경력", "경험", "회사", "이력", "career", "mes", "투비", "부강사", "일했"] },
  { topic: "stack", words: ["기술", "스택", "stack", "스킬", "skill", "도구", "언어", "다룰"] },
  { topic: "intro", words: ["누구", "소개", "엔지니어", "어떤", "who", "about", "안녕", "hi", "hello"] },
];

function detectTopic(input: string): Topic {
  const text = input.toLowerCase();
  return keywordMap.find((entry) => entry.words.some((word) => text.includes(word)))?.topic ?? "unknown";
}

const projects = [
  {
    title: "홈랩에 구성한 Kubernetes와 모니터링",
    meta: "2026.12 · 개인",
    facts: [
      "VM 2대에 kubeadm으로 클러스터 구성, FastAPI·PostgreSQL을 Service·Deployment로 배포",
      "Helm으로 Prometheus·Grafana·Loki·Alloy 설치, DB Ready 0이 30초 이어지면 웹훅 알림",
      "DB 중단 때 앱 Ready 지표는 정상이라 Loki 로그로 DB 연결 실패 확인",
    ],
    href: "/projects/k8s-lab",
    external: false,
  },
  {
    title: "Kubernetes HA 클러스터와 DB 장애 측정",
    meta: "2026.12 · 개인",
    facts: [
      "kubeadm control plane 3대, PostgreSQL 2대 동기 복제",
      "DB 서버 전원 차단 3회: 저장 중단 72~79초, 응답한 데이터 유실 0건",
      "백업 복구 2분 7초, 백업 이후 저장된 1,227건 손실 확인",
    ],
    href: "/projects/k8s-ha",
    external: false,
  },
  {
    title: "AWS 3-tier로 배포한 풋살 매칭 서비스",
    meta: "2025.08 팀 5명 · 2026.08 개인 재배포",
    facts: [
      "ALB만 Public Subnet에 두고 ECS 태스크와 RDS는 Private Subnet에 배치",
      "GitHub Actions로 이미지 빌드부터 ECS 배포까지 자동화",
      "롤백된 배포가 성공으로 표시되던 문제를 찾아 실행 버전 검증 단계 추가",
    ],
    href: "/projects/kickytime",
    external: false,
  },
];

const stack = [
  { group: "Container", items: ["Kubernetes", "Helm", "CloudNativePG", "Docker"] },
  { group: "Monitoring", items: ["Prometheus", "Grafana", "Loki", "Alloy", "Alertmanager"] },
  { group: "HA·LB", items: ["keepalived", "HAProxy"] },
  { group: "Cloud·CI/CD", items: ["AWS ECS", "ECR", "ALB", "RDS", "VPC", "EC2", "GitHub Actions"] },
  { group: "OS", items: ["Linux (Ubuntu)", "Windows Server"] },
  { group: "Database", items: ["PostgreSQL", "MS-SQL", "MariaDB"] },
  { group: "Language", items: ["Java", "Spring Boot", "Python", "Shell Script"] },
];

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5 text-sm leading-6">
          <span aria-hidden="true" className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-primary" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function MoreLink({ href, children, external }: { href: string; children: ReactNode; external?: boolean }) {
  return (
    <Link
      href={href}
      target={external ? "_blank" : undefined}
      className="inline-flex items-center gap-1 text-sm font-medium underline-offset-4 transition-colors hover:text-primary hover:underline"
    >
      {children}
      <ArrowUpRight className="h-3.5 w-3.5" />
    </Link>
  );
}

function Answer({ topic, posts }: { topic: Topic; posts: HomePost[] }) {
  switch (topic) {
    case "intro":
      return (
        <div className="space-y-3 text-[15px] leading-7">
          <p>서비스가 멈추지 않고 안정적으로 돌아가도록 서버를 운영하는 엔지니어입니다.</p>
          <p>
            제조 MES를 2년 6개월 개발하면서 고객사 서버에 배포하고, 문제가 생기면 서버 로그를 보며 원인을
            찾아 해결했습니다. 개발한 서비스가 실제 서버에서 어떻게 운영되는지 그때부터 함께 다뤄 왔습니다.
          </p>
          <p>
            지금은 Kubernetes와 AWS로 서비스를 배포하고, 서버나 DB 한 대가 멈춰도 서비스가 이어지도록 이중화를
            구성합니다. 장애 테스트로 서비스가 몇 초 동안 멈추는지, 데이터가 남는지 측정해 확인합니다.
          </p>
        </div>
      );
    case "projects":
      return (
        <div className="space-y-4">
          <p className="text-[15px] leading-7">구성한 과정과 확인한 결과를 함께 기록한 프로젝트 세 개입니다.</p>
          {projects.map((project) => (
            <div key={project.title} className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">{project.meta}</p>
              <p className="mt-1.5 font-semibold">{project.title}</p>
              <div className="mt-4">
                <Bullets items={project.facts} />
              </div>
              <div className="mt-4">
                <MoreLink href={project.href} external={project.external}>
                  {project.external ? "GitHub에서 기록 보기" : "자세히 보기"}
                </MoreLink>
              </div>
            </div>
          ))}
        </div>
      );
    case "career":
      return (
        <div className="space-y-5">
          <div>
            <p className="font-semibold">㈜투비시스템 · 웹개발팀 주임</p>
            <p className="mt-0.5 text-xs text-muted-foreground">2022.04 ~ 2024.09 (2년 6개월)</p>
            <div className="mt-3">
              <Bullets
                items={[
                  "제조 MES 개발: 자재·재고, 생산·출하, 사용자·권한",
                  "Cafe24 원격 서버에 서비스 배포·관리, HTTPS 구성",
                  "원격 접속이 안 되는 고객사는 방문해 Windows Server에 설치",
                  "고객 문의는 로그로 원인을 좁혀 해결, 느린 조회를 반정규화로 5~8초 단축",
                  "방화문 MES 패키지 4개사 납품, DB를 MS-SQL에서 MariaDB로 전환",
                ]}
              />
            </div>
          </div>
          <div>
            <p className="font-semibold">AI 챔피언 고급 과정 · 부강사</p>
            <p className="mt-0.5 text-xs text-muted-foreground">2026.05 ~ 2026.11</p>
            <div className="mt-3">
              <Bullets items={["공무원·공공기관 종사자 대상 AI 실습 지원 (MCP, AI 에이전트)"]} />
            </div>
          </div>
          <div>
            <p className="font-semibold">자격증</p>
            <div className="mt-3">
              <Bullets items={["CKA (Certified Kubernetes Administrator) · 2026.12"]} />
            </div>
          </div>
          <MoreLink href="/about">About에서 더 보기</MoreLink>
        </div>
      );
    case "stack":
      return (
        <div className="space-y-4">
          <p className="text-[15px] leading-7">프로젝트나 업무에서 써 본 것만 적었습니다.</p>
          <dl className="space-y-3">
            {stack.map((row) => (
              <div key={row.group} className="grid gap-1.5 sm:grid-cols-[132px_1fr] sm:gap-4">
                <dt className="pt-1 text-xs text-muted-foreground">{row.group}</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {row.items.map((item) => (
                    <span key={item} className="rounded-md border border-border bg-card px-2 py-1 text-[13px] leading-none">
                      {item}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "posts":
      return posts.length > 0 ? (
        <div className="space-y-3">
          <p className="text-[15px] leading-7">최근에 정리한 글입니다.</p>
          <ul className="divide-y divide-border border-y border-border">
            {posts.map((post) => (
              <li key={post.slug}>
                <Link href={`/blog/${post.slug}`} className="group flex flex-col gap-0.5 py-3 sm:flex-row sm:gap-5">
                  <time dateTime={post.date} className="shrink-0 text-xs tabular-nums leading-6 text-muted-foreground sm:w-24">
                    {post.date.replaceAll("-", ".")}
                  </time>
                  <span className="text-sm leading-6 transition-colors group-hover:text-primary">{post.title}</span>
                </Link>
              </li>
            ))}
          </ul>
          <MoreLink href="/blog">전체 글 보기</MoreLink>
        </div>
      ) : (
        <p className="text-[15px] leading-7">아직 올라온 글이 없습니다.</p>
      );
    case "contact":
      return (
        <div className="space-y-3 text-[15px] leading-7">
          <p>편하게 연락 주세요.</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
            <MoreLink href="mailto:imjwoo15@gmail.com">imjwoo15@gmail.com</MoreLink>
            <MoreLink href="https://github.com/imjwoo" external>
              github.com/imjwoo
            </MoreLink>
          </div>
        </div>
      );
    default:
      return (
        <p className="text-[15px] leading-7">
          그 질문에는 준비한 답이 없습니다. 아래에서 궁금한 항목을 골라 주세요.
        </p>
      );
  }
}

function SuggestionChips({ onPick, compact }: { onPick: (label: string, topic: Topic) => void; compact?: boolean }) {
  return (
    <div className={cn("flex gap-2", compact ? "flex-nowrap sm:flex-wrap" : "flex-wrap justify-center")}>
      {suggestions.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => onPick(item.label, item.topic)}
          className="shrink-0 whitespace-nowrap rounded-full border border-border px-3 py-1.5 text-[13px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function HomeChat({ posts }: { posts: HomePost[] }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const nextId = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const started = messages.length > 0;

  useEffect(() => {
    if (started) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, started]);

  const ask = (text: string, topic: Topic) => {
    const userId = nextId.current++;
    const answerId = nextId.current++;
    setMessages((prev) => [...prev, { id: userId, role: "user", text }, { id: answerId, role: "answer", text, topic }]);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if (!text) return;
    ask(text, detectTopic(text));
    setInput("");
  };

  const reset = () => {
    setMessages([]);
    inputRef.current?.focus();
  };

  const form = (
    <form onSubmit={submit} className="relative">
      <label htmlFor="home-question" className="sr-only">
        궁금한 것을 입력하세요
      </label>
      <input
        id="home-question"
        ref={inputRef}
        value={input}
        onChange={(event) => setInput(event.target.value)}
        placeholder="궁금한 것을 입력하세요. 예: 프로젝트, 경력, 기술"
        autoComplete="off"
        className="h-14 w-full rounded-2xl border border-border bg-card pl-5 pr-14 text-[15px] shadow-[0_8px_24px_-12px_rgba(28,25,23,0.18)] outline-none transition-colors placeholder:text-muted-foreground/80 focus:border-foreground/30 dark:shadow-none"
      />
      <button
        type="submit"
        aria-label="보내기"
        disabled={!input.trim()}
        className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl bg-foreground text-background transition-opacity disabled:opacity-25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </form>
  );

  if (!started) {
    return (
      <section aria-label="소개" className="mx-auto flex min-h-[calc(100svh-15rem)] max-w-[680px] flex-col justify-center">
        <h1 className="break-keep text-center text-[28px] font-semibold leading-snug tracking-tight sm:text-[34px]">
          안녕하세요, 임정우입니다.
        </h1>
        <p className="mt-3 break-keep text-center text-[15px] leading-7 text-muted-foreground">
          <span className="block sm:inline">서버와 서비스를 운영하는 엔지니어입니다.</span>{" "}
          <span className="block sm:inline">무엇이 궁금하세요?</span>
        </p>
        <div className="mt-10">{form}</div>
        <div className="mt-5">
          <SuggestionChips onPick={ask} />
        </div>
      </section>
    );
  }

  return (
    <section aria-label="질문과 답변" className="mx-auto flex max-w-[680px] flex-col">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          처음으로
        </button>
      </div>

      <ol className="mt-6 space-y-8" aria-live="polite">
        {messages.map((message) =>
          message.role === "user" ? (
            <li key={message.id} className="flex justify-end">
              <p className="max-w-[80%] break-keep rounded-2xl rounded-br-md bg-muted px-4 py-2.5 text-[15px] leading-6">
                {message.text}
              </p>
            </li>
          ) : (
            <li key={message.id} className="break-keep">
              <p className="mb-3 text-xs font-semibold tracking-tight text-primary">IMJW</p>
              <Answer topic={message.topic ?? "unknown"} posts={posts} />
              {message.topic === "unknown" ? (
                <div className="mt-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <SuggestionChips onPick={ask} compact />
                </div>
              ) : null}
            </li>
          ),
        )}
      </ol>
      <div ref={endRef} />

      <div className="sticky bottom-0 -mx-2 mt-10 bg-gradient-to-t from-background from-70% to-transparent px-2 pb-6 pt-8">
        {form}
        <div className="mt-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <SuggestionChips onPick={ask} compact />
        </div>
      </div>
    </section>
  );
}
