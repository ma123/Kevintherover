import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { Kevin } from "@/components/Kevin";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Timeline } from "@/components/Timeline";
import { PublicTrips } from "@/components/trips/PublicTrips";
import { WaitlistForm } from "@/components/WaitlistForm";
import { articlesInCluster, clusterCopy, clusterOrder } from "@/lib/articles";
import { formatKm, mission, routePercent } from "@/lib/mission";
import { homeDescription, homeTitle, siteName, websiteJsonLd } from "@/lib/site";
import { buildGuide, socials } from "@/lib/social";
import { latestTape, nextEpisode } from "@/lib/timeline";
import { toolPath, tools } from "@/lib/tools";
import { waitlistCode, waitlistMessages } from "@/lib/waitlist";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: homeTitle,
    description: homeDescription,
    url: "/",
    siteName,
  },
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.waitlist) ? params.waitlist[0] : params.waitlist;
  const code = waitlistCode(raw ?? null);

  const latest = latestTape();
  const next = nextEpisode();
  const driven = routePercent(mission.drivenKm, mission.totalKm);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        {code ? (
          <div className="border-b-2 border-ink bg-mint">
            <p className="mx-auto max-w-5xl px-4 py-3 font-semibold" role="status">
              {waitlistMessages[code]}
            </p>
          </div>
        ) : null}

        <section className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-12 md:grid-cols-[1.2fr_0.8fr] md:py-16">
          <div>
            <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-field">
              Hi. I&apos;m an old phone.
            </p>
            <h1 className="mt-3 font-display text-5xl font-semibold leading-[0.95] tracking-tight md:text-7xl">
              Kevin the Rover
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed">
              I grew wheels. I&apos;m going to roll <strong>{mission.totalKm} km</strong> of
              Slovak fields to the next village. The internet can watch, and on the last day,
              help drive.
            </p>

            <div className="mt-8 max-w-xl border-2 border-ink bg-white/60 p-4">
              <div className="flex flex-wrap items-end justify-between gap-2 text-sm">
                <p>
                  <span className="font-display text-3xl font-semibold tabular-nums">
                    {formatKm(mission.drivenKm)}
                  </span>{" "}
                  / {mission.totalKm} km driven
                </p>
                <p>
                  Crossing: <strong>{mission.target}</strong>
                </p>
              </div>
              <div
                className="relative mt-4 h-4"
                role="progressbar"
                aria-label="Route driven"
                aria-valuemin={0}
                aria-valuemax={mission.totalKm}
                aria-valuenow={mission.drivenKm}
                aria-valuetext={`${formatKm(mission.drivenKm)} of ${mission.totalKm} km`}
              >
                <div className="absolute inset-x-2 top-1/2 border-t-2 border-dashed border-ink" />
                <div
                  className="absolute left-2 top-1/2 border-t-4 border-field"
                  style={{ width: `calc((100% - 1rem) * ${driven / 100})` }}
                />
                <span className="absolute left-0 top-0 h-4 w-4 rounded-full border-2 border-ink bg-field" />
                <span
                  className="absolute top-0 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-ink bg-sun"
                  style={{ left: `calc(0.5rem + (100% - 1rem) * ${driven / 100})` }}
                  aria-hidden="true"
                />
                <span className="absolute right-0 top-0 h-4 w-4 rounded-full border-2 border-ink bg-cream" />
              </div>
              <div className="mt-2 flex justify-between text-xs text-ink/75">
                <span>{mission.from} · start</span>
                <span>{mission.to} · finish</span>
              </div>
            </div>

            <div className="mt-6">
              <WaitlistForm compact />
            </div>
          </div>
          <Kevin className="mx-auto w-full max-w-xs md:max-w-sm" />
        </section>

        {latest ? (
          <section className="mx-auto max-w-5xl px-4 pb-12 md:pb-16" aria-labelledby="latest-tape">
            <div className="flex flex-col border-2 border-ink bg-white/60 sm:flex-row">
              <a
                href={latest.watch}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={`Watch ${latest.item.title} on YouTube`}
                className="flex min-h-40 items-center justify-center border-b-2 border-ink bg-field sm:w-48 sm:border-b-0 sm:border-r-2"
              >
                <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
                  <circle cx="32" cy="32" r="29" fill="#f2c14e" stroke="#141414" strokeWidth="3" />
                  <path d="M26 20 L46 32 L26 44 Z" fill="#141414" />
                </svg>
              </a>
              <div className="flex-1 p-5 sm:p-7">
                <span className="inline-block border-2 border-ink bg-mint px-2 py-0.5 text-xs font-semibold uppercase tracking-wide">
                  Out now · Episode {String(latest.episode).padStart(2, "0")}
                </span>
                <h2 id="latest-tape" className="mt-3 font-display text-2xl font-semibold leading-tight md:text-3xl">
                  {latest.item.title}
                </h2>
                <p className="mt-2 max-w-xl text-ink/80">{latest.item.note}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a
                    href={latest.watch}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="border-2 border-ink bg-ink px-4 py-2.5 font-display font-semibold text-cream hover:bg-sun hover:text-ink"
                  >
                    Watch on YouTube
                  </a>
                  {next ? (
                    <a
                      href="#timeline"
                      className="border-2 border-ink px-4 py-2.5 font-display font-semibold hover:bg-ink hover:text-cream"
                    >
                      Next: {next.item.title.split(":")[0]} →
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <section className="border-y-2 border-ink bg-field text-cream">
          <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 md:grid-cols-[1.4fr_1fr] md:py-16">
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
                The mission
              </h2>
              <div className="mt-6 max-w-2xl space-y-4 text-lg leading-relaxed">
                <p>
                  Someone 3D-printed me a wobbly body, gave me toy car wheels and cheap
                  motors, and pointed me at the gap between two villages. I can drive
                  forward now. Slowly. Turning is next.
                </p>
                <p>
                  The gap is fields. No pavement worth the name. This is Slovakia, in
                  the middle of Europe, and the next village is {mission.totalKm} km of
                  grass, mud, and ditches away.
                </p>
                <p>
                  If the signal holds, you can come along. On the last day, you get a
                  turn at the wheel.
                </p>
              </div>
            </div>
            <dl className="grid content-start gap-3 sm:grid-cols-2">
              {[
                ["Eyes", "Two phone cameras"],
                ["Mouth", "The phone speaker"],
                ["Body", "3D-printed, a bit wobbly"],
                ["Brain", "Arduino Nano + Bluetooth"],
                ["Legs", "Two gearmotors, toy car wheels"],
                ["Lifeline", "A SIM card"],
              ].map(([label, value]) => (
                <div key={label} className="border-2 border-cream p-4">
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-cream/75">
                    {label}
                  </dt>
                  <dd className="mt-1 font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="timeline" className="mx-auto max-w-5xl scroll-mt-16 px-4 py-12 md:py-16">
          <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
            Timeline
          </h2>
          <p className="mt-3 max-w-2xl text-lg">
            Eighteen episodes, five chapters, one crossing. The plan, in the order I intend
            to survive it.
          </p>
          <Timeline />
          <PublicTrips />
        </section>

        <section className="mx-auto max-w-5xl px-4 py-12 md:py-16">
          <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
            Under the hood
          </h2>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed">
            The crossing is the story. Underneath is a platform: the same old Android phone
            can sit on a shelf as a camera, or grow wheels.
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {clusterOrder.map((cluster) => (
              <li key={cluster}>
                <Link
                  href={`/articles#cluster-${cluster}`}
                  className="flex h-full flex-col border-2 border-ink bg-white/60 p-5 hover:bg-ink hover:text-cream"
                >
                  <span className="font-display text-xl font-semibold">
                    {clusterCopy[cluster].label}
                  </span>
                  <span className="mt-2 text-sm leading-relaxed">{clusterCopy[cluster].dek}</span>
                  <span className="mt-4 pt-1 text-sm font-semibold">
                    {articlesInCluster(cluster).length} guides →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <a
            href={buildGuide.href}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-3 flex flex-col gap-3 border-2 border-ink bg-mint p-5 hover:bg-ink hover:text-cream sm:flex-row sm:items-center sm:justify-between"
          >
            <span>
              <span className="block text-xs font-semibold uppercase tracking-[0.14em]">
                Build your own · {buildGuide.name}
              </span>
              <span className="mt-1 block font-display text-xl font-semibold">{buildGuide.title}</span>
              <span className="mt-2 block text-sm leading-relaxed">
                The whole build, step by step: parts list, wiring, the Nano, and pairing with
                mission control. A new step lands with each episode.
              </span>
            </span>
            <span className="shrink-0 text-sm font-semibold">Read the guide →</span>
          </a>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-12 md:pb-16" aria-labelledby="tools-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="tools-heading" className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
                Tools
              </h2>
              <p className="mt-3 max-w-2xl text-lg leading-relaxed">
                Guess where I break down, or work out how far your own robot would get.
              </p>
            </div>
            <Link href="/tools" className="border-2 border-ink px-4 py-2.5 font-display font-semibold hover:bg-ink hover:text-cream">
              All {tools.length} tools →
            </Link>
          </div>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "where-will-kevin-break-down",
              "when-will-kevin-arrive",
              "build-your-own-kevin",
              "robot-battery-runtime-calculator",
            ].map((slug) => {
              const tool = tools.find((item) => item.slug === slug);
              if (!tool) return null;
              return (
                <li key={tool.slug}>
                  <Link
                    href={toolPath(tool)}
                    className={`flex h-full flex-col border-2 border-ink p-5 hover:bg-ink hover:text-cream ${tool.group === "mission" ? "bg-mint" : "bg-white/60"}`}
                  >
                    <span className="font-display text-xl font-semibold">{tool.name}</span>
                    <span className="mt-2 text-sm leading-relaxed">{tool.intro}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-16 md:pb-20">
          <div className="grid gap-10 border-2 border-ink bg-sun p-6 sm:p-8 md:grid-cols-[1.4fr_1fr]">
            <WaitlistForm />
            <div>
              <p className="text-sm font-semibold">The short version, in videos and posts:</p>
              <ul className="mt-3 grid gap-3">
                {socials.map((link) => (
                  <li key={link.name}>
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="flex min-h-12 items-center justify-between gap-3 border-2 border-ink bg-cream px-4 py-3 hover:bg-ink hover:text-cream"
                    >
                      <span className="font-display text-lg font-semibold">{link.name}</span>
                      <span className="text-sm">{link.handle}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
      <JsonLd data={websiteJsonLd()} />
    </div>
  );
}
