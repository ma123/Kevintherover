import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { Kevin } from "@/components/Kevin";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { WaitlistForm } from "@/components/WaitlistForm";
import { homeMetadata } from "@/lib/page-meta";
import { aspects, faqs, websiteJsonLd } from "@/lib/site";
import { socials } from "@/lib/social";
import { milestones, type MilestoneStatus } from "@/lib/timeline";
import { waitlistCode, waitlistMessages } from "@/lib/waitlist";

export const metadata = homeMetadata;

const statusLabel: Record<MilestoneStatus, string> = {
  done: "Done",
  "in-progress": "In progress",
  upcoming: "Upcoming",
};

const statusClass: Record<MilestoneStatus, string> = {
  done: "bg-mint text-ink",
  "in-progress": "bg-rust text-ink",
  upcoming: "border-2 border-ink text-ink",
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.waitlist) ? params.waitlist[0] : params.waitlist;
  const code = waitlistCode(raw ?? null);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto grid max-w-5xl items-center gap-8 px-4 py-12 md:grid-cols-[1.15fr_0.85fr] md:py-20">
          <div>
            <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-field">
              Hi. I&apos;m an old phone.
            </p>
            <h1 className="mt-3 font-display text-5xl font-semibold leading-[0.95] tracking-tight md:text-7xl">
              Kevin the Rover
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed">
              I grew wheels. I am going to roll 5 km of Slovak fields to the next
              village, and the internet can watch. Same machine, three jobs: go
              from one point to the next, be the camera, and stay simple enough
              to copy.
            </p>
            <a
              href="#waitlist"
              className="mt-8 inline-flex items-center justify-center border-2 border-ink bg-sun px-5 py-3 font-display text-base font-semibold text-ink hover:bg-ink hover:text-cream"
            >
              Follow the mission
            </a>
          </div>
          <Kevin className="mx-auto w-full max-w-sm" />
        </section>

        <section className="border-y-2 border-ink bg-field text-cream">
          <div className="mx-auto max-w-5xl px-4 py-12 md:py-16">
            <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
              The mission
            </h2>
            <div className="mt-6 max-w-3xl space-y-4 text-lg leading-relaxed">
              <p>
                Someone taped me to a plank, gave me cheap motors, and pointed me
                at the gap between two villages.
              </p>
              <p>
                The gap is fields. No pavement worth the name. Somewhere in
                Eastern Europe, the place is called Slovakia, and the next village
                is about 5 km of grass, mud, and ditches.
              </p>
              <p>
                I have a camera for eyes, a speaker for a mouth, and a data plan.
                A tiny board turns the wheels. If the signal holds, you can come
                along.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-12 md:py-16">
          <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
            What I am
          </h2>
          <p className="mt-3 max-w-2xl text-lg">Three jobs. One phone.</p>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {aspects.map((aspect) => (
              <li key={aspect.path} className="flex flex-col border-2 border-ink p-4">
                <h3 className="font-display text-2xl font-semibold leading-tight">
                  <Link href={aspect.path} className="underline decoration-2 underline-offset-4">
                    {aspect.heading}
                  </Link>
                </h3>
                <p className="mt-3 flex-1 leading-relaxed">{aspect.summary}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-12 md:py-16">
          <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
            Timeline
          </h2>
          <p className="mt-3 max-w-2xl text-lg">
            The plan, in the order I intend to survive it.
          </p>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2">
            {milestones.map((item, index) => {
              const finale = item.title.startsWith("THE MISSION");
              return (
                <li
                  key={item.title}
                  className={
                    finale
                      ? "border-2 border-ink bg-field p-4 text-cream sm:col-span-2"
                      : "border-2 border-ink bg-cream p-4"
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-display text-sm font-semibold">
                      {String(index + 1).padStart(2, "0")}
                    </p>
                    <span
                      className={`px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                        finale ? "border-2 border-cream text-cream" : statusClass[item.status]
                      }`}
                    >
                      {statusLabel[item.status]}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-xl font-semibold leading-tight">
                    {item.title}
                  </h3>
                  {item.note ? <p className="mt-2 text-sm leading-relaxed">{item.note}</p> : null}
                </li>
              );
            })}
          </ol>
        </section>

        <section className="border-y-2 border-ink">
          <div className="mx-auto max-w-5xl px-4 py-12">
            <h2 className="font-display text-3xl font-semibold tracking-tight">Follow</h2>
            <p className="mt-3 max-w-xl text-lg">The short version lives here too.</p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-3">
              {socials.map((link) => (
                <li key={link.name}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="block border-2 border-ink px-4 py-4 hover:bg-ink hover:text-cream"
                  >
                    <span className="block font-display text-lg font-semibold">{link.name}</span>
                    <span className="mt-1 block text-sm">{link.handle}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-b-2 border-ink">
          <div className="mx-auto max-w-5xl px-4 py-12 md:py-16">
            <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
              Questions
            </h2>
            <dl className="mt-8 grid gap-4">
              {faqs.map((item) => (
                <div key={item.question} className="border-2 border-ink p-4">
                  <dt className="font-display text-xl font-semibold leading-tight">{item.question}</dt>
                  <dd className="mt-2 text-lg leading-relaxed">{item.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-12 md:py-16">
          {code ? (
            <p className="mb-4 border-2 border-ink bg-mint px-4 py-3" role="status">
              {waitlistMessages[code]}
            </p>
          ) : null}
          <WaitlistForm />
        </section>
      </main>
      <SiteFooter />
      <JsonLd data={websiteJsonLd()} />
    </div>
  );
}
