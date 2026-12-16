import {
  BookOpen,
  Boxes,
  Cloud,
  Code2,
  Cpu,
  Database,
  GitBranch,
  Home,
  Info,
  Layers3,
  Network,
  Server,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { notionCategoryGroups, notionPosts } from "./notion-posts";
import { publicPath } from "@/lib/paths";

export const navItems = [
  { title: "Home", href: "/", icon: Home },
  { title: "About", href: "/about", icon: Info },
  { title: "Projects", href: "/projects", icon: Boxes },
  { title: "Blog", href: "/blog", icon: BookOpen },
  { title: "Architecture", href: "/architecture", icon: Layers3 },
];

export type BlogCategoryGroup = {
  label: string;
  items: string[];
};

// 카테고리 목록은 Notion 글에서 자동으로 생성됩니다(scripts/sync-notion-blog.mjs).
// 여기에 손으로 추가하지 마세요. Notion 에서 분류를 바꾸면 다음 배포 때 반영됩니다.
export const blogCategoryGroups: BlogCategoryGroup[] = notionCategoryGroups;

export const categories: string[] = ["All", ...notionCategoryGroups.map((group) => group.label)];

export const techStacks = [
  { label: "Cloud", items: ["AWS", "NCP", "Azure", "VPC", "ECS", "RDS", "ALB"], icon: Cloud },
  { label: "Container", items: ["Docker", "ECR", "Fargate"], icon: Boxes },
  { label: "IaC", items: ["Terraform", "State 관리", "Module 설계"], icon: Layers3 },
  { label: "CI/CD", items: ["GitHub Actions", "Jenkins", "CodePipeline"], icon: GitBranch },
  { label: "Backend", items: ["Java", "Spring Boot", "Python", "Shell Script"], icon: Code2 },
  { label: "Database", items: ["MySQL", "MS-SQL", "Aiven"], icon: Database },
  { label: "Monitoring", items: ["CloudWatch", "Prometheus", "Grafana"], icon: Cpu },
  { label: "Network", items: ["Subnet", "Security Group", "NAT Gateway", "Transit Gateway"], icon: Network },
];

export type ProjectImage = {
  src?: string;
  alt: string;
  caption?: string;
  placeholder?: boolean;
};

export type ProjectTroubleshooting = {
  problem: string;
  rootCause: string;
  action: string;
};

// 사이드바에 로고 + 명칭으로 노출되는 기술 스택 항목 (핸드오프 5번 규칙)
export type ProjectStackItem = {
  name: string;
  logo: string; // /images/tech/*.svg
  sub?: string; // 묶음 표기용 (예: AWS ECS·ECR·ALB·RDS·VPC)
};

export type ProjectResult = {
  label: string;
  value: string;
};

// 레포가 여러 개(프론트/백엔드/인프라)일 때 역할 라벨 + 링크. url 없으면 확인 대기 칩.
export type ProjectRepo = {
  label: string; // 역할 (Frontend / Backend / Infra 등)
  url?: string;
};

// 아직 사실 확인이 안 된 필드 키. 페이지에서 "확인 필요" 플레이스홀더로 렌더됩니다.
export type ProjectPendingKey = "problem" | "team" | "security" | "results";

export type Project = {
  slug: string;
  title: string;
  date: string;
  period: string;
  meta: string;
  summary: string;
  coverImage: string;
  github: string;
  tech: string[];
  role: string[];
  architecture: string[];
  images: ProjectImage[];
  keyWork: string[];
  troubleshooting: ProjectTroubleshooting[];
  learnings: string[];
  nextSteps?: string[];
  // --- 상세 페이지 리팩터링(핸드오프 2·3번)용 필드 ---
  teamTag?: string; // 상위 태그 (과정명 · 개인/팀)
  lead?: string; // 한 줄 설명
  personalPeriod?: string; // 팀 프로젝트 이후 개인 재작업 기간
  problem?: string; // 문제 정의 한 줄
  team?: string; // 팀 구성/인원 (Overview)
  stack?: ProjectStackItem[]; // 로고 + 명칭 스택
  repos?: ProjectRepo[]; // 프론트/백엔드/인프라 등 다중 레포
  security?: string[]; // Architecture > Security 서브섹션
  results?: ProjectResult[]; // 결과·성과 지표
  pending?: ProjectPendingKey[]; // 확인 대기 중인 필드
  architectureImage?: { src: string; alt: string; caption: string; width: number; height: number }; // Architecture 본문 폭 구성도
  figures?: ProjectFigure[]; // 본문 그림 (공용 포트폴리오 PDF에 있는 그림과 맞춤)
};

export type ProjectFigure = {
  section: "architecture" | "key-work" | "results";
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
};

export const projects: Project[] = [
  {
    slug: "k8s-lab",
    title: "Kubernetes 운영 환경 구축과 모니터링",
    date: "2026-12",
    period: "2026.12",
    meta: "개인 프로젝트",
    summary:
      "집 Windows 데스크톱의 VM 2대에 kubeadm으로 클러스터를 직접 만들고, FastAPI·PostgreSQL 앱을 올려 로그·지표·알림으로 장애를 추적하고 k6로 부하를 측정했습니다.",
    coverImage: publicPath("/images/projects/k8s-lab-cover.png"),
    github: "",
    repos: [],
    teamTag: "개인 프로젝트",
    lead: "VM 2대 kubeadm 클러스터 · 관측 · 장애 대응 · 부하 측정",
    problem:
      "관리형 서비스 없이 노드 네트워크부터 앱 배포, 로그·지표·알림까지 직접 구성하고, DB 장애와 디스크 장애를 실제로 추적해 보려고 했습니다.",
    tech: ["Kubernetes", "kubeadm", "containerd", "Flannel", "Helm", "Prometheus", "Grafana", "Loki", "Alloy", "PostgreSQL", "k6", "Tailscale"],
    stack: [
      {
        name: "Kubernetes",
        logo: publicPath("/images/tech/kubernetes.svg"),
        sub: "v1.36.8 · kubeadm · containerd 2.2.1 · Flannel VXLAN",
      },
      {
        name: "Observability",
        logo: publicPath("/images/tech/grafana.svg"),
        sub: "Helm · Alloy · Loki · Grafana · Prometheus · Alertmanager",
      },
      {
        name: "Database",
        logo: publicPath("/images/tech/postgresql.svg"),
        sub: "PostgreSQL 18 · PVC → 로컬 PV",
      },
      {
        name: "App · Load",
        logo: publicPath("/images/tech/python.svg"),
        sub: "FastAPI + React (full-stack-fastapi-template) · k6",
      },
    ],
    role: [
      "Windows 데스크톱의 VMware Workstation Pro에 Ubuntu 24.04 VM 2대(각 2 vCPU · 3 GiB)를 만들고, kubeadm으로 control plane 1대와 worker 1대 클러스터를 구성했습니다.",
      "swap 해제, containerd의 systemd cgroup, IPv4 포워딩, br_netfilter를 노드마다 설정하고 재부팅 후에도 유지되는지 확인했습니다.",
      "FastAPI·React 앱과 PostgreSQL을 배포했습니다. DB는 PVC로 워커의 로컬 PV에 저장하고, 마이그레이션은 초기화 Job으로 실행했습니다.",
      "Helm으로 Alloy·Loki·Grafana·Prometheus·Alertmanager를 설치하고, DB 장애를 지표·로그·알림으로 추적했습니다.",
      "데이터 100,001건 상태에서 k6로 요청률을 높여 가며 응답 시간과 실패를 측정했습니다.",
    ],
    architecture: [
      "VMware 브리지: VM이 집 LAN의 장치처럼 공유기에서 주소를 받습니다. 같은 LAN의 Mac에서 VM에 바로 SSH로 접속할 수 있습니다.",
      "공유기 DHCP 예약: control plane 주소는 kubeadm이 API 서버 접속 주소와 인증서에 넣습니다. 주소가 바뀌면 워커와 kubectl이 API 서버에 닿지 못할 수 있어, VM의 MAC 기준으로 주소를 고정했습니다. 워커는 SSH와 Ansible 인벤토리 주소를 유지하려고 예약했습니다.",
      "Tailscale: 공유기에 SSH 포트포워딩을 열지 않고, Mac과 각 VM을 Tailnet에 연결해 집 밖에서 접속했습니다. Mac을 휴대폰 핫스팟에 연결한 상태에서 두 VM에 접속되는 것을 확인했습니다.",
      "주소 대역 분리: Pod 10.244.0.0/16, Service 10.96.0.0/12를 집 LAN 대역과 겹치지 않게 정했습니다. 노드 간 Pod 통신은 Flannel VXLAN으로 확인했습니다.",
      "내부 서비스 접속: 앱과 Grafana는 외부에 공개하지 않고, Mac의 SSH 터널과 control plane의 kubectl port-forward로 접속했습니다.",
      "관측 스택: Alloy·Loki·Grafana·Prometheus를 Helm release 4개로 설치하고 차트 버전을 고정했습니다. 앱과 DB는 직접 작성한 매니페스트로 배포했습니다. 실습용이라 Loki·Prometheus·Grafana에는 영구 저장소를 두지 않았습니다.",
    ],
    images: [],
    architectureImage: {
      src: publicPath("/images/projects/k8s-lab-infra.png"),
      alt: "관리용 Mac에서 공유기 LAN과 Tailnet으로 접속하는 Windows 호스트 위 control plane 1대, worker 1대 구성도",
      caption: "인프라 구성 · 관리 접근 경로(LAN · Tailnet · 원격 데스크톱)와 노드 구성",
      width: 2640,
      height: 1224,
    },
    figures: [
      {
        section: "key-work",
        src: publicPath("/images/projects/k8s-lab-apps.png"),
        alt: "fastapi-lab의 FastAPI·PostgreSQL·초기화 Job과 observability의 Helm release 4개(alloy·loki·grafana·prometheus), 로그·지표·알림 흐름",
        caption: "앱·관측 구성 · 직접 작성한 매니페스트와 Helm release 4개, 로그·지표·알림 흐름",
        width: 2640,
        height: 1200,
      },
      {
        section: "key-work",
        src: publicPath("/images/projects/k8s-lab-ready-replicas.png"),
        alt: "Grafana에서 PostgreSQL Ready 복제본 수가 12시 무렵 1에서 0으로 떨어졌다가 1로 돌아오고, FastAPI는 1을 유지하는 그래프",
        caption: "DB 중단 중 Ready 복제본 수 · PostgreSQL 1 → 0 → 1, FastAPI는 1 유지",
        width: 2510,
        height: 1178,
      },
      {
        section: "key-work",
        src: publicPath("/images/projects/k8s-lab-loki-http-status.png"),
        alt: "Loki에서 조회한 FastAPI 아이템 조회 로그. 11:59~12:00은 500, 12:04 이후는 200",
        caption: "같은 시간대 FastAPI 접근 로그 · 장애 중 500, 복구 후 200",
        width: 1628,
        height: 1222,
      },
    ],
    keyWork: [
      "DB 중단·복구: PostgreSQL 복제본을 0으로 줄이자 Ready 복제본 수가 1 → 0 → 1로 바뀌었고, FastAPI는 계속 Ready였습니다. 같은 시간대 아이템 조회는 500, 복구 후에는 200이었습니다.",
      "알림: Prometheus 규칙(Ready 복제본 0이 30초 유지)에 따라 Alertmanager가 웹훅으로 11:59:27에 firing, 12:01:57에 resolved를 보냈습니다.",
      "원인 확인: FastAPI 로그에서 PostgreSQL Service 5432 연결 거부(psycopg.OperationalError)를 찾아, 요청이 앱까지 도달한 뒤 DB 연결에서 실패한 것을 확인했습니다.",
      "데이터 유지: Compose에서는 DB 컨테이너를, Kubernetes에서는 PostgreSQL Pod를 교체한 뒤 기존 아이템이 그대로 조회되는 것을 확인했습니다.",
      "부하 측정: 데이터 100,001건 상태에서 초당 20건은 1분 동안 p95 628.14ms, 실패·누락 0건이었습니다. 초당 25건은 실행마다 통과와 실패가 갈렸고, 초당 30건은 p95 3.05초, 누락 102건이었습니다. 30건 측정 중 워커의 CPU 경합(vmstat 실행 대기 최대 40)을 확인했습니다.",
    ],
    troubleshooting: [
      {
        problem: "FastAPI Pod가 ErrImageNeverPull로 뜨지 않고, FastAPI와 Loki Pod가 퇴출됐습니다.",
        rootCause:
          "워커 디스크가 부족해 kubelet이 공간을 확보하려고 사용하지 않는 이미지를 지웠습니다. 앱 이미지는 레지스트리 없이 tar로 워커에 넣고 imagePullPolicy: Never로 쓰고 있어서 다시 받을 곳이 없었습니다.",
        action:
          "kubelet과 containerd 로그에서 같은 이미지 ID의 삭제 기록을 찾았습니다. LVM 미할당 공간으로 루트 파일시스템을 14G에서 24G로 늘리고(사용률 49%) 이미지를 다시 넣어 앱과 Loki를 복구했습니다.",
      },
      {
        problem: "로그인 요청이 HTTP 500으로 실패했는데, 헬스 체크는 200이었습니다.",
        rootCause:
          "따옴표 없는 heredoc으로 YAML을 넘기면서 Bash가 $(POSTGRES_PASSWORD)를 명령으로 실행해, DB 비밀번호가 빈 값으로 들어갔습니다. 헬스 체크는 DB 연결을 확인하지 않아 잡지 못했습니다.",
        action:
          "FastAPI 로그의 no password supplied로 원인을 찾고, Deployment를 파일로 저장해 Secret 참조가 그대로 들어가도록 다시 적용했습니다.",
      },
      {
        problem: "control plane VM에 IPv4 주소가 없어 SSH로 접속할 수 없었습니다.",
        rootCause: "VMware 브리지 연결은 정상이었지만, Ubuntu의 Netplan에 ens33의 DHCP 설정이 없어 인터페이스가 DOWN이었습니다.",
        action: "가상 NIC → 브리지 대상 → 링크 상태 → DHCP 설정 순서로 확인하고, netplan으로 dhcp4를 켜서 주소를 받았습니다.",
      },
      {
        problem: "nginx 테스트 Service로 요청하면 연결이 거부됐습니다.",
        rootCause: "Service의 targetPort가 8080이었고, nginx는 80에서 듣고 있었습니다.",
        action: "Pod IP로 직접 요청은 200인 것을 확인한 뒤 targetPort를 80으로 맞췄습니다.",
      },
    ],
    results: [
      { label: "클러스터", value: "control plane 1대 · worker 1대 Ready (v1.36.8)" },
      { label: "DB 중단 알림", value: "firing 11:59:27 → resolved 12:01:57" },
      { label: "부하 (100,001건)", value: "초당 20건 · p95 628.14ms · 실패·누락 0건" },
      { label: "디스크 장애 복구", value: "루트 파일시스템 14G → 24G · 사용률 49%" },
    ],
    learnings: [
      "FastAPI가 Ready인데도 DB를 쓰는 요청은 실패했습니다. Ready 상태만으로는 서비스가 정상인지 알 수 없어, 지표·로그·요청 결과를 같은 시간대로 맞춰 봐야 했습니다.",
      "레지스트리 없이 노드에 넣은 이미지는 디스크가 부족해지면 지워지고 다시 받을 곳이 없었습니다. 이미지를 노드 밖에 두는 이유를 장애로 확인했습니다.",
      "부하 측정은 같은 조건에서도 실행마다 결과가 달랐습니다. 한 번의 수치보다 조건과 반복 결과를 함께 기록해야 했습니다.",
    ],
  },
  {
    slug: "k8s-ha",
    title: "Kubernetes HA 클러스터와 DB 장애 조치 검증",
    date: "2026-12",
    period: "2026.12",
    meta: "개인 프로젝트",
    summary:
      "고객사 서버 장애를 가정해 Kubernetes HA 클러스터를 직접 구성하고, 장애를 내서 멈춘 시간과 데이터 유실을 측정했습니다.",
    coverImage: publicPath("/images/projects/k8s-ha-cover.png"),
    github: "https://github.com/imjwoo/k8s-ha",
    teamTag: "개인 프로젝트",
    lead: "서버·DB 이중화 구성과 장애 테스트",
    problem:
      "고객사 서버 장애를 가정해 Kubernetes HA 클러스터를 직접 구성하고, 장애를 내서 멈춘 시간과 데이터 유실을 측정했습니다.",
    repos: [{ label: "GitHub", url: "https://github.com/imjwoo/k8s-ha" }],
    tech: ["Kubernetes", "kubeadm", "keepalived", "HAProxy", "CloudNativePG", "PostgreSQL", "Spring Boot", "Python"],
    stack: [
      {
        name: "Kubernetes",
        logo: publicPath("/images/tech/kubernetes.svg"),
        sub: "v1.36 · kubeadm · stacked etcd 3대 · Calico",
      },
      {
        name: "HA · LB",
        logo: publicPath("/images/tech/shell.svg"),
        sub: "keepalived(VIP) · HAProxy",
      },
      {
        name: "Database",
        logo: publicPath("/images/tech/postgresql.svg"),
        sub: "CloudNativePG 1.30 · PostgreSQL 18 · 동기 복제",
      },
      {
        name: "App",
        logo: publicPath("/images/tech/python.svg"),
        sub: "Spring Boot 작업 이력 API · Python 부하 스크립트",
      },
    ],
    role: [
      "Mac 1대 위 VM 5대(Ubuntu 24.04)에 kubeadm으로 control plane 3대, worker 2대 클러스터를 직접 구성했습니다.",
      "노드 준비(커널 설정, containerd, kubeadm)와 HAProxy·keepalived 설치를 셸 스크립트로 작성했습니다.",
      "CloudNativePG로 PostgreSQL Primary 1대와 Standby 1대를 동기 복제로 구성하고, 작업 이력 API(Spring Boot)를 Pod 2개로 배포했습니다.",
      "초당 5건 저장 요청을 보내는 Python 스크립트로 장애 중 저장이 멈춘 시간과 유실을 측정했습니다. 장애 테스트는 모두 10회입니다.",
    ],
    architecture: [
      "keepalived + HAProxy: 접속 주소를 VIP 하나로 고정하고, HAProxy가 /readyz 검사로 죽은 apiserver를 2초 간격으로 제외합니다. 온프레미스에는 NLB가 없어 직접 구성했습니다.",
      "stacked etcd 3대: 3대 중 2대(과반)만 살아 있으면 클러스터 쓰기가 유지됩니다. 2대로 구성하면 1대만 죽어도 과반을 잃어 이중화 효과가 없습니다.",
      "CloudNativePG: Primary 장애 감지, Standby 승격, 서비스 주소 전환을 operator가 자동으로 처리합니다. 앱은 항상 Primary를 가리키는 mes-db-rw로 연결합니다.",
      "동기 복제: \"저장됨\" 응답 전에 Standby에도 기록해 응답 후 유실 0건을 목표로 했습니다. Standby가 없으면 비동기로 바꿔 쓰기를 계속 받습니다.",
      "Pod 분산(anti-affinity): DB 2대와 앱 2개를 반드시 다른 노드에 배치해, 노드 1대 장애로 둘 다 잃지 않게 했습니다.",
      "requestId 멱등키: 실패 응답을 받고 다시 보내도 같은 요청은 한 번만 저장되도록 했습니다. 장애 중에는 \"실패했지만 실제로는 저장된\" 요청이 생기며, 장애 테스트에서 3건을 확인했습니다.",
    ],
    images: [],
    architectureImage: {
      src: publicPath("/images/projects/k8s-ha-architecture.png"),
      alt: "MacBook 1대 위 VM 5대로 만든 Kubernetes HA 클러스터 구성도",
      caption: "Kubernetes HA 클러스터 구성 (VIP · control plane 3대 · worker 2대 · PostgreSQL 동기 복제)",
      width: 2272,
      height: 904,
    },
    figures: [
      {
        section: "key-work",
        src: publicPath("/images/projects/k8s-ha-db-failover.png"),
        alt: "DB Primary 장애 6회의 저장 중단 시간 막대 그래프. Pod 삭제 21.9~26.7초, 노드 전원 차단 71.8~79.0초",
        caption: "DB Primary 장애 6회, 저장이 멈춘 시간 (저장 성공 응답 사이의 가장 긴 간격)",
        width: 1416,
        height: 756,
      },
      {
        section: "key-work",
        src: publicPath("/images/projects/k8s-ha-backup-restore.png"),
        alt: "pg_dump 백업부터 DELETE, 저장 재개까지의 시간 축. 백업 이후 1,227건 손실, 실제 복구 시간 2분 7초",
        caption: "잘못된 DELETE와 pg_dump 백업 복구 (16:14:59 백업 → 16:21:24 DELETE → 16:23:31 저장 재개)",
        width: 2368,
        height: 396,
      },
    ],
    keyWork: [
      "HAProxy 중단: VIP가 다른 control plane으로 옮겨 약 5초 안에 복구됐습니다.",
      "apiserver 중단: VIP는 그대로 두고 HAProxy가 다른 apiserver로 전달해, 조회 실패는 1회였습니다.",
      "control plane 전원 차단: 약 10초 뒤 안정됐고, etcd 2대로 쓰기에 성공했습니다. 재부팅 후 데이터 동기화도 확인했습니다.",
      "DB Primary Pod 삭제 3회: 저장이 22~27초 멈췄습니다. 대부분은 Primary가 두 대가 되는 split-brain을 막으려고 옛 Primary의 lease(15초)가 끝나길 기다린 시간(약 18초)이었습니다.",
      "DB Primary 노드 전원 차단 3회: 저장이 72~79초 멈췄습니다. NotReady 판정까지 43~51초를 기다린 뒤 승격이 시작됐고, 그동안 요청의 절반은 죽은 노드의 앱으로 가서 타임아웃이 났습니다.",
      "WHERE 없는 DELETE: Standby도 같은 시각에 0건이 되어 이중화로는 막을 수 없었습니다. pg_dump 백업에서 복구해 저장 재개까지 2분 7초가 걸렸고, 백업 이후 저장된 1,227건은 복구하지 못했습니다.",
    ],
    troubleshooting: [
      {
        problem: "장애 테스트 중 약 3분간 kubectl 조회가 실패하고 apiserver 3대가 모두 재시작됐습니다.",
        rootCause:
          "호스트 메모리 부족(스왑 5.8GB)으로 etcd 응답 지연 경고가 1,000건 이상 쌓였고, keepalived 타이머도 밀렸습니다.",
        action:
          "etcd·keepalived 로그로 원인을 확인하고 이 시간대를 장애 테스트 결과와 분리해 기록했습니다. 같은 3분 동안 앱 저장은 계속 동작해, 데이터 경로가 apiserver를 거치지 않는다는 것도 확인했습니다.",
      },
      {
        problem: "노드가 복귀하고 3분 뒤, 이미 정상인데도 503 응답이 5건 나왔습니다.",
        rootCause: "앱이 첫 요청 때 DB 커넥션 풀을 만들고, 첫 연결이 3초 제한을 넘겼습니다.",
        action:
          "커넥션 풀 상태(total=0)로 원인을 확인했습니다. readiness에 DB 확인을 넣으면 DB failover 때 앱 2개가 모두 빠지기 때문에 채택하지 않았습니다. 풀을 기동 시 미리 만드는 수정은 아직 적용하지 않았습니다.",
      },
      {
        problem: "DB가 복구된 뒤에도 장애 중 실패한 요청은 저장되지 않고 남지 않았습니다.",
        rootCause: "대기열이 없어 각 요청이 커넥션을 3초 기다리다 503으로 끝났습니다. 503 응답 시간 중앙값은 3.0초였습니다.",
        action: "같은 requestId로 재시도해 모두 저장했고, 중복 저장은 0건이었습니다.",
      },
    ],
    results: [
      { label: "장애 테스트", value: "10회 (control plane 3회 · DB 6회 · 백업 복구 1회)" },
      { label: "DB 데이터 유실", value: "\"저장됨\" 응답 후 유실 0건 · 재시도 중복 0건 (6회)" },
      { label: "control plane 장애", value: "전원 차단 후 약 10초 뒤 안정" },
      { label: "DB Pod 삭제", value: "저장 중단 22~27초" },
      { label: "DB 노드 전원 차단", value: "저장 중단 72~79초" },
      { label: "백업 복구", value: "2분 7초 · 백업 이후 1,227건 손실" },
    ],
    learnings: [
      "이중화는 서버가 멈추는 장애는 버텼지만, 잘못된 DELETE처럼 데이터를 지우는 사고는 Standby에도 그대로 복제됐습니다. 이중화와 백업은 막는 장애가 다릅니다.",
      "같은 DB 장애라도 Pod 삭제는 22~27초, 노드 전원 차단은 72~79초 멈췄습니다. 장애를 알아차리는 데 걸리는 시간이 전체 중단 시간을 크게 좌우했습니다.",
      "결과를 응답 로그와 DB 양쪽으로 대조해야 \"실패했지만 실제로는 저장된\" 요청까지 찾을 수 있었습니다.",
    ],
    nextSteps: [
      "노드 준비 스크립트를 Ansible playbook으로 전환",
      "WAL 아카이빙 기반 PITR로 사고 직전 시점까지 복구",
      "etcd 스냅샷 백업과 복구",
      "control plane 2대 동시 장애",
    ],
  },
  {
    slug: "kickytime",
    title: "Kickytime",
    date: "2025-08",
    period: "2025.08 · 2주",
    meta: "경기도 일자리재단 클라우드 운영자 과정 팀 프로젝트",
    summary:
      "풋살 매칭 플랫폼을 AWS 3-tier 아키텍처 위에 배포하고, ECS Fargate와 GitHub Actions 기반 CI/CD를 구성한 팀 프로젝트입니다.",
    coverImage: publicPath("/images/projects/kickytime-cover.png"),
    github: "https://github.com/imjwoo/next-kickytime-server",
    teamTag: "경기도 일자리재단 클라우드 운영자 과정 · 팀 프로젝트",
    lead: "풋살 매칭 플랫폼 · Kickytime",
    team: "5명",
    personalPeriod: "2026.07.30 ~ 2026.08.13",
    repos: [
      { label: "Frontend", url: "https://github.com/imjwoo/next-kickytime-front" },
      { label: "Backend", url: "https://github.com/imjwoo/next-kickytime-server" },
    ],
    tech: [
      "AWS ECS Fargate",
      "ECR",
      "ALB",
      "RDS",
      "S3",
      "CloudFront",
      "Cognito",
      "VPC",
      "NAT Gateway",
      "Systems Manager",
      "CloudWatch",
      "SNS",
      "GitHub Actions",
      "Docker",
      "Spring Boot",
      "PostgreSQL",
    ],
    stack: [
      {
        name: "Application",
        logo: publicPath("/images/tech/spring-boot.svg"),
        sub: "Java · Spring Boot · Security · JPA · React · TypeScript · Vite",
      },
      {
        name: "AWS Infrastructure",
        logo: publicPath("/images/tech/aws.svg"),
        sub: "VPC · ALB · RDS · S3 · CloudFront · Route 53 · Cognito · IAM · SSM",
      },
      {
        name: "Container",
        logo: publicPath("/images/tech/docker.svg"),
        sub: "Docker · ECR · ECS Fargate · EC2 Auto Scaling · Blue/Green · Circuit Breaker",
      },
      {
        name: "CI/CD",
        logo: publicPath("/images/tech/github-actions.svg"),
        sub: "GitHub Actions · OIDC · Buildx(ARM64) · semantic-release · GitLab Flow · PR",
      },
      {
        name: "Monitoring & Operations",
        logo: publicPath("/images/tech/cloudwatch.svg"),
        sub: "CloudWatch · Health Check · Budgets · SNS · Slack · Cost Explorer",
      },
    ],
    role: [
      "[팀 프로젝트] ECR·ECS를 만들고 GitHub Actions 빌드·배포 워크플로를 작성했습니다. Cognito를 만들어 프론트 로그인·로그아웃을 연동했고, 참여 매칭 조회 API와 JUnit 테스트를 맡았습니다.",
      "[팀 협업] GitLab Flow(feature → develop → main)로 main·develop 직접 push를 막고 1명 이상 리뷰 승인 후 병합해, 2주 동안 PR 74개(백엔드 42, 프론트 32)를 병합했습니다.",
      "[개인 재배포] 남아 있던 아키텍처 문서와 소스 코드를 기준으로 VPC부터 서비스 계층까지 AWS 리소스의 생성 순서와 의존성을 직접 복원했습니다.",
      "[개인 운영 검증] ECS Fargate Blue/Green 배포, 의도적 실패 배포, Circuit Breaker 자동 롤백 및 실제 서비스 태스크 정의 검증을 수행했습니다.",
      "[개인 비용 관리] AWS Budgets와 SNS를 Email·SMS·Slack에 연결하고 Cost Explorer로 비용을 확인한 뒤, 의존성 역순으로 유료 리소스를 정리했습니다.",
    ],
    architecture: [
      "[팀 설계·개인 복원] 2개 가용 영역에 Public, Private App, Private DB 서브넷을 분리했습니다. 인터넷 진입점인 ALB만 Public Subnet에 두고 ECS 태스크와 RDS는 Private Subnet에 배치했습니다.",
      "프론트엔드는 S3 정적 파일과 CloudFront로 제공하고, /api/* 요청은 CloudFront의 ALB 오리진을 통해 백엔드로 전달했습니다.",
      "Private App Subnet의 ECS 태스크는 NAT Gateway를 통해 ECR 이미지와 외부 의존성에 접근하며, 외부에서 태스크로 직접 들어오는 경로는 두지 않았습니다.",
      "ALB는 Blue/Green 대상 그룹 두 개를 사용합니다. 현재 프로덕션 트래픽을 받는 그룹과 새 태스크를 검증하는 그룹의 역할은 배포할 때마다 교대합니다.",
      "GitHub Actions가 이미지를 ECR에 푸시하고 새 태스크 정의를 등록한 뒤 ECS 서비스를 배포합니다. 배포 후에는 기대한 태스크 정의 ARN과 실제 서비스 ARN을 비교합니다.",
      "Cognito Hosted UI와 Authorization Code + PKCE로 SPA 로그인 콜백을 처리하고, 백엔드는 JWT를 검증한 뒤 사용자 정보를 PostgreSQL에 동기화합니다.",
    ],
    architectureImage: {
      src: publicPath("/images/projects/kickytime-architecture.png"),
      alt: "Kickytime AWS 3-tier 아키텍처 구성도",
      caption: "AWS 3-tier architecture",
      width: 1600,
      height: 865,
    },
    figures: [
      {
        section: "architecture",
        src: publicPath("/images/projects/kickytime-cicd.png"),
        alt: "GitHub Actions 파이프라인: 검사, 백엔드 배포(이미지 빌드 → ECR 푸시 → 배포 호출 → ECS·EC2), 프론트 배포(Vite 빌드 → S3 업로드 → CloudFront 무효화)",
        caption: "GitHub Actions CI/CD 파이프라인 (진한 테두리: 직접 작성한 워크플로)",
        width: 2368,
        height: 600,
      },
    ],
    // 이미지 첨부 예정 — EKS로 재배포할 때 실제 캡처로 채운다.
    // images: [
    //   {
    //     alt: "Kickytime AWS 아키텍처 이미지 첨부 예정",
    //     caption: "AWS 아키텍처 구성도",
    //     placeholder: true,
    //   },
    //   {
    //     alt: "ECS Blue/Green 배포 상태 이미지 첨부 예정",
    //     caption: "ECS Fargate Blue/Green 정상 배포와 대상 그룹 전환",
    //     placeholder: true,
    //   },
    //   {
    //     alt: "GitHub Actions 배포 파이프라인 이미지 첨부 예정",
    //     caption: "GitHub Actions → ECR → ECS 배포 파이프라인",
    //     placeholder: true,
    //   },
    //   {
    //     alt: "Cost Explorer 비용 결과 이미지 첨부 예정",
    //     caption: "재배포 기간 Cost Explorer 비용 결과",
    //     placeholder: true,
    //   },
    // ],
    images: [],
    security: [
      "[팀 설계·개인 복원] ALB SG → App SG → RDS SG로 허용 주체를 연결해 인터넷에서 애플리케이션과 데이터베이스로 직접 접근할 수 없도록 구성했습니다.",
      "EC2 운영 단계에서는 SSH 포트를 열지 않고 Systems Manager를 사용했으며, Private RDS 점검도 SSM 포트 포워딩으로 수행했습니다.",
      "GitHub Actions의 AWS 접근은 장기 액세스 키 의존도를 줄이기 위해 IAM OIDC 공급자와 배포 역할을 구성했습니다.",
      "DB 접속 정보는 Systems Manager Parameter Store의 SecureString으로 관리하고 ECS Task Execution Role이 실행 시점에 읽도록 분리했습니다.",
      "Cognito 앱 클라이언트는 Client Secret을 두지 않는 SPA 방식과 Authorization Code + PKCE를 사용했습니다.",
    ],
    keyWork: [
      "기존 문서와 코드를 대조해 VPC, 6개 서브넷, IGW, NAT Gateway, 라우팅 테이블, 보안 그룹, RDS Subnet Group을 의존 순서대로 재구성했습니다.",
      "RDS PostgreSQL과 Cognito User Pool·App Client·Hosted UI를 다시 만들고 로컬 로그인부터 CloudFront 배포 환경의 종단 테스트까지 확인했습니다.",
      "EC2 Auto Scaling Group 2개와 SSM Run Command 배포를 먼저 재현한 뒤, 동일 이미지를 ECS Fargate 서비스로 전환했습니다.",
      "ECS 서비스에 Blue/Green 대상 그룹, 상태 확인, 5분 Bake time, 120초 Health grace period, Desired task 2개를 적용했습니다.",
      "오류가 있는 태스크 정의를 의도적으로 배포해 Circuit Breaker가 새 환경을 중단하고 기존 환경으로 자동 롤백하는 흐름을 검증했습니다.",
      "GitHub Actions 배포 후 서비스가 실제로 실행 중인 태스크 정의 ARN을 재확인하도록 워크플로를 보완했습니다.",
      "AWS Budgets → SNS Topic → Email·SMS·Amazon Q Developer Slack 알림 경로를 구성하고 테스트 메시지 수신을 검증했습니다.",
      "Cost Explorer로 실습 기간 비용을 서비스별로 확인하고 ECS, ALB, NAT Gateway, RDS, EIP 등 유료 리소스를 의존성 역순으로 삭제했습니다.",
    ],
    troubleshooting: [
      {
        problem: "[팀 프로젝트] main에 병합하기 전에 develop에서 배포를 미리 확인할 수 없었습니다.",
        rootCause: "workflow_run은 기본 브랜치(main)에 있는 워크플로만 실행하는데, 당시 main에는 워크플로 파일이 없었습니다.",
        action: "개인 저장소를 만들어 배포 워크플로를 따로 테스트했습니다. 팀 저장소는 main push로 빌드하고, 끝나면 repository_dispatch로 같은 커밋을 배포하도록 나눴습니다.",
      },
      {
        problem: "[팀 프로젝트] ECS 태스크가 exec format error로 뜨지 않았습니다.",
        rootCause: "태스크는 ARM64에서 실행되는데, GitHub Actions 러너가 이미지를 기본값인 amd64로 빌드했습니다.",
        action: "Buildx로 linux/arm64 이미지를 빌드하고 태스크 정의에 runtimePlatform: ARM64를 명시했습니다. 푸시 직후 이미지 아키텍처를 검사해 다르면 배포 전에 멈추도록 했습니다.",
      },
      {
        problem: "CloudFront로 접속하면 프론트 화면은 열렸지만 /api 요청이 502로 실패했습니다.",
        rootCause: "ALB에는 HTTP:80 리스너만 있었는데 CloudFront의 ALB 오리진 프로토콜이 HTTPS로 설정되어 연결 방식이 일치하지 않았습니다.",
        action: "CloudFront의 Origin Protocol을 ALB 리스너와 같은 HTTP로 맞춰 복구했습니다. ALB에 인증서와 HTTPS 리스너를 붙여 이 구간까지 암호화하는 작업은 Terraform으로 다시 구성할 때 진행할 예정입니다.",
      },
      {
        problem: "ECS 서비스 생성 시 Deployment Circuit Breaker가 동작했고 CloudWatch에는 애플리케이션 로그가 남지 않았습니다.",
        rootCause: "컨테이너가 로그를 출력할 단계까지 기동하지 못했고, 태스크 정의의 DB 이름이 실제 RDS 데이터베이스 postgres와 달라 시작 직후 종료되었습니다.",
        action: "중지된 태스크의 종료 사유와 서비스 이벤트를 먼저 확인해 설정 불일치를 찾았고, Parameter Store의 DB URL을 수정한 새 태스크 정의로 정상 배포했습니다.",
      },
      {
        problem: "실패 테스트 후 서비스는 정상 롤백됐지만 CI가 이를 성공으로 판단하거나 잘못된 태스크 정의를 다음 배포 기준으로 선택할 위험이 있었습니다.",
        rootCause: "서비스 안정화만 확인하면 롤백된 이전 버전도 stable이며, 태스크 정의 family의 latest revision은 실제 서비스 중인 revision과 다를 수 있습니다.",
        action: "배포 기준을 latest revision이 아닌 현재 서비스의 태스크 정의로 변경하고, 배포 후 기대 ARN과 실제 서비스 ARN이 다르면 실패하도록 검증 단계를 추가했습니다.",
      },
      {
        problem: "ECS 배포는 성공했지만 GitHub Actions deploy-ecs 작업이 약 10분에 실패로 표시되었습니다.",
        rootCause: "태스크 상태 확인, 120초 유예 기간, ALB 헬스 체크, 5분 Bake time이 누적되어 워크플로 timeout 10분을 넘었습니다.",
        action: "ECS 배포 이벤트와 대상 그룹 상태로 허위 실패임을 확인하고, 워크플로 제한 시간과 상태 출력 기준을 실제 배포 소요 시간에 맞게 조정했습니다.",
      },
      {
        problem: "Private RDS는 인터넷에서 직접 접근할 수 없어 DBeaver 연결이 타임아웃됐습니다.",
        rootCause: "RDS가 Private DB Subnet에 있고 보안 그룹도 App SG에서 오는 5432 트래픽만 허용해 로컬 PC에서 직접 도달할 경로가 없었습니다.",
        action: "SSM 관리형 EC2를 경유한 로컬 포트 포워딩으로 DB를 점검하고, RDS를 Public으로 변경하거나 0.0.0.0/0에 개방하지 않았습니다.",
      },
      {
        problem: "semantic-release가 main에 CHANGELOG와 버전 커밋을 직접 푸시하면서 보호 브랜치 규칙과 충돌했습니다.",
        rootCause: "릴리스 자동화의 직접 push 방식과 PR을 강제하는 저장소 정책이 서로 다른 변경 경로를 요구했습니다.",
        action: "Git 태그와 GitHub Release는 유지하되 저장소 파일을 직접 커밋하는 플러그인을 제거해 보호 브랜치 정책을 지키도록 정리했습니다.",
      },
    ],
    results: [
      { label: "재배포 범위", value: "프론트 → 인증 → ALB → ECS → RDS 종단 테스트 완료" },
      { label: "가용성 검증", value: "2 AZ · Desired task 2 · Blue/Green 전환" },
      { label: "장애 복구", value: "의도적 실패 후 Circuit Breaker 자동 롤백 확인" },
      { label: "정상 배포 시간", value: "약 8분 44초 (Bake time 5분 포함)" },
      { label: "비용", value: "2026.08.07 ~ 08.13 재배포 구간 US$10.31" },
      { label: "알림", value: "Budget → SNS → Email·SMS·Slack 전달 검증" },
    ],
    learnings: [
      "리소스 생성보다 현재 트래픽이 어느 대상 그룹과 태스크 정의를 가리키는지 증명하는 검증 단계가 운영 자동화에서 더 중요했습니다.",
      "Blue와 Green은 고정된 대상 그룹 이름이 아니라 배포 시점의 역할이며, 안정 버전과 새 후보 버전이 배포마다 두 그룹을 교대로 사용합니다.",
      "AWS 콘솔의 성공 상태와 CI 결과가 항상 같지 않으므로 ECS 이벤트, 실행 태스크 ARN, ALB 대상 상태를 함께 확인해야 합니다.",
      "팀에서 만든 구조와 개인이 재배포하며 개선한 범위를 분리해 기록해야 협업 경험과 개인 운영 역량을 모두 정확하게 설명할 수 있습니다.",
    ],
    nextSteps: [
      "Terraform으로 전체 인프라를 코드로 다시 구성 (ALB HTTPS 리스너, ECR 이미지 스캔 결과에 따른 배포 차단 포함)",
      "EKS로 옮겨 배포하고 모니터링 구성",
    ],
  },
];

export const getProjectBySlug = (slug: string) => projects.find((project) => project.slug === slug);

// 문단 안의 인라인 조각. code 가 true 면 인라인 코드로 렌더된다.
export type BlogInlineSegment = { text: string; code?: boolean };

export type BlogContentBlock =
  | { type: "heading"; level: 1 | 2 | 3; text: string; id: string }
  | { type: "paragraph"; text: string; spans?: BlogInlineSegment[] }
  | { type: "quote"; text: string }
  | { type: "code"; code: string; language?: string }
  | { type: "bulletedList"; items: string[] }
  | { type: "numberedList"; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][]; markdown?: string }
  | { type: "image"; src: string; alt?: string }
  | { type: "diagram"; src: string; alt: string; caption?: string }
  | { type: "divider" };

export type BlogPost = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  category: string;
  subcategory?: string;
  tags: string[];
  readingTime?: string;
  toc: string[];
  content?: BlogContentBlock[];
};

export const posts: BlogPost[] = notionPosts;

// false면 블로그 목록·글 페이지와 홈 채팅의 글 목록을 숨기고 '준비 중'을 보여준다.
export const blogReady = true;

export const architectureSteps = [
  { title: "Notion Publish", description: "Notion에서 작성한 글을 발행 대상으로 표시합니다.", icon: BookOpen },
  { title: "GitHub Actions", description: "스케줄 또는 수동 실행으로 콘텐츠 동기화 워크플로를 시작합니다.", icon: GitBranch },
  { title: "Markdown 변환", description: "Notion 블록을 MDX/Markdown 형식으로 변환합니다.", icon: Code2 },
  { title: "Repo Commit", description: "변환된 콘텐츠를 GitHub 저장소의 content/blog 경로에 커밋합니다.", icon: Server },
  { title: "Next.js Deploy", description: "정적 빌드 결과물을 CDN 친화적인 형태로 배포합니다.", icon: Cloud },
  { title: "Cache Purge", description: "배포 후 Cloudflare 엣지 캐시를 비워 새 글이 바로 보이게 합니다.", icon: Wrench },
];

export const credentials = [
  { title: "정보처리기사", issuer: "한국산업인력공단", date: "2026.06" },
  { title: "리눅스마스터 2급", issuer: "한국정보통신진흥협회", date: "2026.04" },
  { title: "네트워크관리사 2급", issuer: "한국정보통신자격협회", date: "2026.03" },
  { title: "클라우드 운영자 과정", issuer: "경기도 일자리재단", date: "2025.07 - 2025.08" },
  { title: "생성형 AI 백엔드 개발자 과정", issuer: "프로그래머스", date: "2025.01 - 2025.06" },
];

export const principles = [
  { title: "Static First", description: "DB와 별도 서버 없이 MDX 콘텐츠를 정적 페이지로 빌드합니다.", icon: ShieldCheck },
  { title: "Readable UI", description: "과한 장식보다 긴 글과 프로젝트 설명을 읽기 좋은 구조를 우선합니다.", icon: BookOpen },
  { title: "Cloud Native Ready", description: "NCP Object Storage와 Global CDN에 올리기 쉬운 export 구조를 유지합니다.", icon: Cloud },
];
