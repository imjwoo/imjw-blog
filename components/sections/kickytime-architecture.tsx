import { publicPath } from "@/lib/paths";

/**
 * Kickytime AWS 아키텍처 다이어그램.
 * 사용자가 draw.io로 그린 구성을 공식 AWS 서비스 아이콘으로 재현한 인라인 SVG.
 * 아이콘은 /public/images/aws/*.svg (IcePanel 공식 세트 + 네트워크 리소스 아이콘 자작).
 * 인라인 SVG라 <image href>로 동일 출처 아이콘을 바로 로드합니다.
 */

const ICON = 46;

type Node = { id: string; icon: string; label: string; x: number; y: number; sub?: string };

const icon = (name: string) => publicPath(`/images/aws/${name}.svg`);

const nodes: Node[] = [
  // 좌측 엣지 / CDN
  { id: "users", icon: "users", label: "Users", x: 40, y: 494 },
  { id: "route53", icon: "route53", label: "Route 53", x: 150, y: 600 },
  { id: "cloudfront", icon: "cloudfront", label: "CloudFront", x: 288, y: 600 },
  { id: "s3", icon: "s3", label: "S3", x: 420, y: 494 },
  // 좌측 상단 피어링 클러스터
  { id: "ssm", icon: "ssm", label: "Systems Manager", x: 250, y: 70 },
  { id: "tgw", icon: "transit-gateway", label: "Transit Gateway", x: 250, y: 210 },
  { id: "vpc1", icon: "vpc", label: "VPC 1", x: 60, y: 60 },
  { id: "vpc2", icon: "vpc", label: "VPC 2", x: 60, y: 150 },
  { id: "vpc3", icon: "vpc", label: "VPC 3", x: 60, y: 240 },
  // VPC 경계 / 라우팅
  { id: "igw", icon: "internet-gateway", label: "Internet Gateway", x: 560, y: 400 },
  // AZ1 (상단)
  { id: "nat1", icon: "nat-gateway", label: "NAT Gateway", x: 690, y: 210 },
  { id: "ecs1", icon: "ecs", label: "ECS (App)", x: 838, y: 210 },
  { id: "ec2_1", icon: "ec2", label: "EC2 (App)", x: 986, y: 210 },
  { id: "rds", icon: "rds", label: "RDS", x: 1134, y: 210 },
  // AZ2 (하단)
  { id: "nat2", icon: "nat-gateway", label: "NAT Gateway", x: 690, y: 560 },
  { id: "ecs2", icon: "ecs", label: "ECS (App)", x: 838, y: 560 },
  { id: "ec2_2", icon: "ec2", label: "EC2 (App)", x: 986, y: 560 },
];

const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
const cx = (id: string) => byId[id].x + ICON / 2;
const cy = (id: string) => byId[id].y + ICON / 2;

type Edge = { from: string; to: string };
const edges: Edge[] = [
  { from: "users", to: "route53" },
  { from: "route53", to: "cloudfront" },
  { from: "cloudfront", to: "s3" },
  { from: "cloudfront", to: "igw" },
  { from: "igw", to: "nat1" },
  { from: "igw", to: "nat2" },
  { from: "nat1", to: "ecs1" },
  { from: "ecs1", to: "ec2_1" },
  { from: "ec2_1", to: "rds" },
  { from: "nat2", to: "ecs2" },
  { from: "ecs2", to: "ec2_2" },
  { from: "tgw", to: "vpc1" },
  { from: "tgw", to: "vpc2" },
  { from: "tgw", to: "vpc3" },
  { from: "ssm", to: "tgw" },
];

function IconNode({ n }: { n: Node }) {
  return (
    <g>
      <image href={icon(n.icon)} x={n.x} y={n.y} width={ICON} height={ICON} />
      <text
        x={n.x + ICON / 2}
        y={n.y + ICON + 15}
        textAnchor="middle"
        fontSize="12.5"
        fontWeight="500"
        fill="#1f2933"
      >
        {n.label}
      </text>
    </g>
  );
}

export function KickytimeArchitecture() {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-white">
      <svg viewBox="0 0 1280 780" className="h-auto w-full min-w-[680px]" role="img" aria-label="Kickytime AWS 아키텍처 다이어그램">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill="#8b98a5" />
          </marker>
        </defs>

        {/* VPC 경계 */}
        <rect x={520} y={40} width={730} height={700} rx={14} fill="none" stroke="#7C3AED" strokeWidth={1.5} />
        <text x={540} y={66} fontSize="14" fontWeight="600" fill="#7C3AED">VPC</text>

        {/* Availability Zone 1 */}
        <rect x={560} y={150} width={660} height={170} rx={10} fill="none" stroke="#00A4A6" strokeWidth={1.2} strokeDasharray="5 4" />
        <text x={576} y={172} fontSize="12" fontWeight="600" fill="#00838a">Availability Zone A</text>
        {/* Availability Zone 2 */}
        <rect x={560} y={500} width={512} height={170} rx={10} fill="none" stroke="#00A4A6" strokeWidth={1.2} strokeDasharray="5 4" />
        <text x={576} y={522} fontSize="12" fontWeight="600" fill="#00838a">Availability Zone B</text>

        {/* Public / Private subnet 배경 */}
        <rect x={672} y={182} width={94} height={128} rx={8} fill="#7AA116" opacity={0.1} />
        <rect x={820} y={182} width={94} height={128} rx={8} fill="#2074D5" opacity={0.1} />
        <rect x={968} y={182} width={94} height={128} rx={8} fill="#2074D5" opacity={0.1} />
        <rect x={1116} y={182} width={94} height={128} rx={8} fill="#2074D5" opacity={0.1} />
        <rect x={672} y={532} width={94} height={128} rx={8} fill="#7AA116" opacity={0.1} />
        <rect x={820} y={532} width={94} height={128} rx={8} fill="#2074D5" opacity={0.1} />
        <rect x={968} y={532} width={94} height={128} rx={8} fill="#2074D5" opacity={0.1} />

        {/* Auto Scaling group (ECS·EC2 컬럼 세로 스팬) */}
        <rect x={812} y={168} width={110} height={508} rx={10} fill="none" stroke="#ED7100" strokeWidth={1.2} strokeDasharray="4 4" />
        <rect x={960} y={168} width={110} height={508} rx={10} fill="none" stroke="#ED7100" strokeWidth={1.2} strokeDasharray="4 4" />
        <text x={867} y={162} fontSize="11" fontWeight="600" fill="#c25e00" textAnchor="middle">Auto Scaling</text>
        <text x={1015} y={162} fontSize="11" fontWeight="600" fill="#c25e00" textAnchor="middle">Auto Scaling</text>

        {/* VPC ↔ Transit Gateway 피어링 (VPC 경계에서 깔끔한 수평선) */}
        <line x1={520} y1={233} x2={300} y2={233} stroke="#8b98a5" strokeWidth={1.4} markerEnd="url(#arrow)" />

        {/* 엣지 */}
        {edges.map((e) => (
          <line
            key={`${e.from}-${e.to}`}
            x1={cx(e.from)}
            y1={cy(e.from)}
            x2={cx(e.to)}
            y2={cy(e.to)}
            stroke="#8b98a5"
            strokeWidth={1.4}
            markerEnd="url(#arrow)"
          />
        ))}

        {/* 노드 */}
        {nodes.map((n) => (
          <IconNode key={n.id} n={n} />
        ))}
      </svg>
    </div>
  );
}
