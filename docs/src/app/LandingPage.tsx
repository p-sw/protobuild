import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, BookOpenText, FileCode2, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { buttonVariants } from "../components/ui/button";
import { cn } from "../lib/utils";

const quickLinks = [
  {
    title: "설치 및 설정 시작",
    description: "Bun 설치부터 .protobuild.json 구성까지 10분 안에 시작",
    to: "/tutorials/installation",
    icon: BookOpenText,
  },
  {
    title: "실전 사용 튜토리얼",
    description: "Proto 작성 후 서버/클라이언트 코드를 생성하는 흐름",
    to: "/tutorials/usage",
    icon: Sparkles,
  },
  {
    title: "Proto 문법 튜토리얼",
    description: "controller, route, path, throws 등 문법을 항목별로 학습",
    to: "/tutorials/proto-grammar/controller",
    icon: FileCode2,
  },
  {
    title: "상세 레퍼런스",
    description: "CLI, 설정, 문법, 타입, 플러그인 API까지 전체 사양",
    to: "/reference/cli",
    icon: BookOpenText,
  },
];

function LandingPage() {
  const reducedMotion = useReducedMotion();

  return (
    <div className="mx-auto max-w-6xl space-y-12">
      <motion.section
        initial={reducedMotion ? undefined : { opacity: 0, y: 20 }}
        animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950/90 p-8 sm:p-12"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(circle_at_top,_rgba(251,146,60,0.3),_transparent_72%)]" />
        <p className="relative text-sm font-semibold tracking-[0.16em] text-orange-200 uppercase">
          ProtoBuild Documentation
        </p>
        <h1 className="relative mt-4 max-w-3xl text-4xl leading-tight font-semibold tracking-tight text-zinc-50 sm:text-5xl">
          `.pr` 스펙을 실무 코드로 연결하는 가장 빠른 문서
        </h1>
        <p className="relative mt-5 max-w-2xl text-lg leading-8 text-zinc-300">
          설치, 설정, 사용 튜토리얼과 함께 문법/타입/플러그인 API 레퍼런스를
          하나의 흐름으로 제공합니다.
        </p>
        <div className="relative mt-8 flex flex-wrap items-center gap-3">
          <Link to="/tutorials/installation" className={buttonVariants({ size: "lg" })}>
            바로 시작하기
            <ArrowRight className="ml-2 size-4" />
          </Link>
          <Link
            to="/reference/cli"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            레퍼런스 열기
          </Link>
        </div>
      </motion.section>

      <motion.section
        initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
        animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4, ease: "easeOut" }}
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
      >
        {quickLinks.map((item, index) => {
          const Icon = item.icon;

          return (
            <motion.div
              key={item.to}
              initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={{ delay: 0.12 + index * 0.07, duration: 0.35 }}
            >
              <Link to={item.to} className="group block">
                <Card className="h-full transition-colors group-hover:border-orange-300/30">
                  <CardHeader>
                    <div className="mb-3 inline-flex size-10 items-center justify-center rounded-xl bg-zinc-800 text-zinc-100 group-hover:bg-orange-400/15 group-hover:text-orange-200">
                      <Icon className="size-5" />
                    </div>
                    <CardTitle>{item.title}</CardTitle>
                    <CardDescription>{item.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <span
                      className={cn(
                        buttonVariants({ variant: "ghost", size: "sm" }),
                        "-ml-3 text-zinc-200 group-hover:text-orange-200",
                      )}
                    >
                      이동하기
                      <ArrowRight className="ml-1 size-4" />
                    </span>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </motion.section>
    </div>
  );
}

export { LandingPage };
