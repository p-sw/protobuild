import type { ComponentType } from "react";
import TutorialInstallation from "../content/tutorial-installation.mdx";
import TutorialProtoGrammarController from "../content/tutorial-proto-grammar-controller.mdx";
import TutorialProtoGrammarDocComment from "../content/tutorial-proto-grammar-doc-comment.mdx";
import TutorialProtoGrammarInterface from "../content/tutorial-proto-grammar-interface.mdx";
import TutorialProtoGrammarPath from "../content/tutorial-proto-grammar-path.mdx";
import TutorialProtoGrammarRoute from "../content/tutorial-proto-grammar-route.mdx";
import TutorialProtoGrammarThrows from "../content/tutorial-proto-grammar-throws.mdx";
import TutorialUsage from "../content/tutorial-usage.mdx";
import ReferenceCli from "../content/reference/cli.mdx";
import ReferenceConfig from "../content/reference/config.mdx";
import ReferenceErrors from "../content/reference/errors.mdx";
import ReferencePluginApi from "../content/reference/plugin-api.mdx";
import ReferenceProtoGrammar from "../content/reference/proto-grammar.mdx";
import ReferenceTypes from "../content/reference/types.mdx";

export type DocsSection = "tutorials" | "reference";

export interface DocsEntry {
  slug: string;
  route: string;
  title: string;
  description: string;
  section: DocsSection;
  category?: string;
  order: number;
  component: ComponentType<Record<string, unknown>>;
}

export const docsEntries: DocsEntry[] = [
  {
    slug: "tutorial-installation",
    route: "tutorials/installation",
    title: "설치 및 초기 설정",
    description: "패키지 설치부터 .protobuild.json 구성까지 빠르게 시작합니다.",
    section: "tutorials",
    order: 1,
    component: TutorialInstallation,
  },
  {
    slug: "tutorial-usage",
    route: "tutorials/usage",
    title: "사용 튜토리얼",
    description: "Proto 작성, 코드 생성, 클라이언트 사용 흐름을 다룹니다.",
    section: "tutorials",
    order: 2,
    component: TutorialUsage,
  },
  {
    slug: "tutorial-proto-grammar-controller",
    route: "tutorials/proto-grammar/controller",
    title: "controller 문법",
    description: "controller 선언과 경로 prefix 적용 규칙을 설명합니다.",
    section: "tutorials",
    category: "Proto 문법 튜토리얼",
    order: 3,
    component: TutorialProtoGrammarController,
  },
  {
    slug: "tutorial-proto-grammar-interface",
    route: "tutorials/proto-grammar/interface",
    title: "interface 문법",
    description: "재사용 타입 선언과 필드 작성 규칙을 다룹니다.",
    section: "tutorials",
    category: "Proto 문법 튜토리얼",
    order: 4,
    component: TutorialProtoGrammarInterface,
  },
  {
    slug: "tutorial-proto-grammar-route",
    route: "tutorials/proto-grammar/route",
    title: "route 문법",
    description: "route 선언 구조와 method/필수 필드를 정리합니다.",
    section: "tutorials",
    category: "Proto 문법 튜토리얼",
    order: 5,
    component: TutorialProtoGrammarRoute,
  },
  {
    slug: "tutorial-proto-grammar-path",
    route: "tutorials/proto-grammar/path",
    title: "path 문법",
    description: "route path, path 블록 중첩, path @ 동작을 설명합니다.",
    section: "tutorials",
    category: "Proto 문법 튜토리얼",
    order: 6,
    component: TutorialProtoGrammarPath,
  },
  {
    slug: "tutorial-proto-grammar-throws",
    route: "tutorials/proto-grammar/throws",
    title: "throws 문법",
    description: "에러 status/type 선언과 다중 throws 패턴을 다룹니다.",
    section: "tutorials",
    category: "Proto 문법 튜토리얼",
    order: 7,
    component: TutorialProtoGrammarThrows,
  },
  {
    slug: "tutorial-proto-grammar-doc-comment",
    route: "tutorials/proto-grammar/doc-comment",
    title: "문서 주석 문법",
    description: "doc comment 적용 위치와 병합 규칙을 설명합니다.",
    section: "tutorials",
    category: "Proto 문법 튜토리얼",
    order: 8,
    component: TutorialProtoGrammarDocComment,
  },
  {
    slug: "reference-cli",
    route: "reference/cli",
    title: "CLI 레퍼런스",
    description: "명령어와 옵션, 실행 동작을 정리합니다.",
    section: "reference",
    order: 1,
    component: ReferenceCli,
  },
  {
    slug: "reference-config",
    route: "reference/config",
    title: "설정 파일 레퍼런스",
    description: "protobuild.schema.json 기준 설정 키를 설명합니다.",
    section: "reference",
    order: 2,
    component: ReferenceConfig,
  },
  {
    slug: "reference-proto-grammar",
    route: "reference/proto-grammar",
    title: "Proto 문법 레퍼런스",
    description: "선언 구조와 route/interface 문법을 상세히 다룹니다.",
    section: "reference",
    order: 3,
    component: ReferenceProtoGrammar,
  },
  {
    slug: "reference-types",
    route: "reference/types",
    title: "타입 시스템 레퍼런스",
    description: "타입 표현식과 메타데이터 제약 문법을 정리합니다.",
    section: "reference",
    order: 4,
    component: ReferenceTypes,
  },
  {
    slug: "reference-plugin-api",
    route: "reference/plugin-api",
    title: "플러그인 API 레퍼런스",
    description: "서버 플러그인 확장 지점과 타입 계약을 다룹니다.",
    section: "reference",
    order: 5,
    component: ReferencePluginApi,
  },
  {
    slug: "reference-errors",
    route: "reference/errors",
    title: "에러/검증 레퍼런스",
    description: "설정, 파싱, 로딩 단계의 에러 동작을 정리합니다.",
    section: "reference",
    order: 6,
    component: ReferenceErrors,
  },
];

export function getDocsEntryBySlug(slug: string): DocsEntry | undefined {
  return docsEntries.find((entry) => entry.slug === slug);
}

export function getDocsEntryByRoute(route: string): DocsEntry | undefined {
  return docsEntries.find((entry) => entry.route === route);
}

export function getDocsBySection(section: DocsSection): DocsEntry[] {
  return docsEntries
    .filter((entry) => entry.section === section)
    .sort((a, b) => a.order - b.order);
}
