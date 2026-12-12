import Image from "next/image";
import Link from "next/link";
import { Download } from "lucide-react";
import { publicPath } from "@/lib/paths";

type TimelineItem = {
  title: string;
  description: string;
  period: string;
  logo: string;
  logoAlt: string;
  logoClassName?: string;
  activities?: string[];
};

type CertificationItem = {
  title: string;
  issuer: string;
  date: string;
  logo: string;
  logoAlt: string;
  logoClassName?: string;
};

const education: TimelineItem[] = [
  {
    title: "INHA University",
    description: "Department of Economics",
    period: "",
    logo: publicPath("/images/about/inha_emblem.svg"),
    logoAlt: "INHA University logo",
  },
];

const experience: TimelineItem[] = [
  {
    title: "AI Champion Advanced Course",
    description: "AI Education Assistant Instructor (Part-time)",
    period: "2026.05 ~ 2026.11",
    logo: publicPath("/images/about/ai-champion.png"),
    logoAlt: "AI Champion logo",
    activities: [
      "공무원·공공기관 종사자 대상 AI 실습 지원 (MCP, AI 에이전트)",
      "바이브 코딩 실습 지원: 웹 서비스 제작부터 Vercel·Render·Supabase 배포까지",
      "운영체제·설치 버전마다 다른 오류를 환경부터 확인해 해결",
    ],
  },
  {
    title: "TOBE System",
    description: "Web Development Team, Assistant Manager",
    period: "2022.04 ~ 2024.09",
    logo: publicPath("/images/about/tobe-system.png"),
    logoAlt: "TOBE System logo",
    activities: [
      "제조 MES 개발: 자재·재고, 생산·출하, 사용자·권한, 리포팅",
      "Cafe24 원격 서버에 서비스 배포·관리, HTTPS 구성",
      "원격 접속이 안 되는 고객사 현장 방문 설치 (Windows Server, JDK, DB 스크립트 적용)",
      "고객 문의 대응: 로그로 원인을 좁혀 해결",
      "방화문 MES 패키지 기획·설계·개발 주도, 4개사 계약·교육·커스터마이징",
      "패키지 DB를 MS-SQL에서 MariaDB로 전환",
      "현장 네트워크와 장비 구축: Cisco 무선 AP, PDA, 바코드 프린터",
    ],
  },
];

const certifications: CertificationItem[] = [
  {
    title: "CKA",
    issuer: "The Linux Foundation",
    date: "2026.12",
    logo: publicPath("/images/about/cka.svg"),
    logoAlt: "CKA certification logo",
    logoClassName: "object-contain p-1",
  },
  {
    title: "정보처리기사",
    issuer: "HRDK",
    date: "2026.06",
    logo: publicPath("/images/about/information-processing-engineer.png"),
    logoAlt: "Information Processing Engineer logo",
  },
  {
    title: "Linux Master Level 2",
    issuer: "KAIT",
    date: "2026.04",
    logo: publicPath("/images/about/linux-master.jpg"),
    logoAlt: "Linux Master badge",
  },
  {
    title: "Network Administrator Level 2",
    issuer: "ICQA",
    date: "2026.03",
    logo: publicPath("/images/about/network-manager.png"),
    logoAlt: "Network Administrator badge",
    logoClassName: "object-contain p-1 scale-125",
  },
];

const training: TimelineItem[] = [
  {
    title: "Gyeonggi Job Foundation",
    description: "Cloud Operator Course",
    period: "2025.07 ~ 2025.08",
    logo: publicPath("/images/about/gyeonggi-job-foundation.png"),
    logoAlt: "Gyeonggi Job Foundation logo",
    activities: ["AWS 중심 인프라 설계 및 운영, ECS·RDS·ALB·VPC 실습"],
  },
  {
    title: "Programmers",
    description: "Generative AI Backend Developer Course",
    period: "2025.01 ~ 2025.06",
    logo: publicPath("/images/about/programmers.png"),
    logoAlt: "Programmers logo",
    activities: ["Spring Boot·React 풀스택, AI API 연동, CI/CD 자동화, AWS 인프라 구축"],
  },
  {
    title: "Green Computer Academy",
    description: "Java-based Developer Course",
    period: "2021.09 ~ 2022.04",
    logo: publicPath("/images/about/green-computer.png"),
    logoAlt: "Green Computer Academy logo",
    activities: ["Java, Spring 기반 백엔드 개발 기초"],
  },
];

function LogoBox({ src, alt, imageClassName }: { src: string; alt: string; imageClassName?: string }) {
  return (
    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-white">
      <Image src={src} alt={alt} fill sizes="64px" className={imageClassName ?? "object-contain p-2"} />
    </div>
  );
}

function TimelineCard({ item }: { item: TimelineItem }) {
  return (
    <div className="flex items-start gap-4">
      <LogoBox src={item.logo} alt={item.logoAlt} imageClassName={item.logoClassName} />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-foreground">{item.title}</div>
        <div className="mt-1 text-xs text-muted-foreground">{item.description}</div>
        {item.period ? <div className="mt-2 text-xs text-muted-foreground">{item.period}</div> : null}
        {item.activities ? (
          <ul className="mt-3 space-y-1">
            {item.activities.map((activity) => (
              <li key={activity} className="flex items-start text-xs leading-5 text-muted-foreground">
                <span className="mr-2 text-primary">•</span>
                <span className="break-keep">{activity}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

function Section({
  title,
  children,
  divider = true,
}: {
  title: string;
  children: React.ReactNode;
  divider?: boolean;
}) {
  return (
    <>
      <section>
        <h2 className="mb-4 text-xl font-semibold">{title}</h2>
        {children}
      </section>
      {divider ? <hr className="my-16 border-t border-border/60" /> : null}
    </>
  );
}

export default function AboutPage() {
  return (
    <section>
      <div className="mb-16 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-5">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-border bg-muted">
            <Image
              src={publicPath("/images/about/profile.jpg")}
              alt="Profile photo"
              fill
              sizes="80px"
              className="object-cover"
              priority
            />
          </div>
          <div className="min-w-0 pt-1">
            <h1 className="text-xl font-semibold">임정우</h1>
            <p className="mt-1 text-xs text-muted-foreground">Lim Jeong Woo</p>
            <p className="mt-1 text-sm font-medium text-primary">Operations Engineer</p>
          </div>
        </div>
        <Link
          href={publicPath("/files/imjeongwoo-portfolio.pdf")}
          download="임정우_포트폴리오.pdf"
          className="group inline-flex shrink-0 items-center gap-3 rounded-full border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:border-foreground sm:mt-5"
        >
          <span>Portfolio</span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-background transition-transform group-hover:translate-y-[-1px]">
            <Download className="h-3.5 w-3.5" />
          </span>
        </Link>
      </div>

      <Section title="Education.">
        <div className="space-y-6">
          {education.map((item) => (
            <TimelineCard key={item.title} item={item} />
          ))}
        </div>
      </Section>

      <Section title="Experience.">
        <div className="space-y-8">
          {experience.map((item) => (
            <TimelineCard key={item.title} item={item} />
          ))}
        </div>
      </Section>

      <Section title="Certifications.">
        <div className="grid gap-4 sm:grid-cols-2">
          {certifications.map((item) => (
            <div key={item.title} className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/10">
              <div className="flex items-center gap-3">
                <LogoBox src={item.logo} alt={item.logoAlt} imageClassName={item.logoClassName} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{item.title}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{item.issuer}</div>
                  <div className="mt-2 text-xs text-muted-foreground">{item.date}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Training.">
        <div className="space-y-8">
          {training.map((item) => (
            <TimelineCard key={item.title} item={item} />
          ))}
        </div>
      </Section>
    </section>
  );
}
