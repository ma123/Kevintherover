import type { Metadata } from "next";
import Link from "@/shared/navigation/Link";
import { LegalPage, LegalSection } from "@/components/LegalPage";
import { legalContact, operatorLabel } from "@/lib/legal";
import { siteName } from "@/lib/site";

const description =
  "What Kevin the Rover collects, why, who helps process it, how long it is kept, and how to use your rights under the GDPR.";

export const metadata: Metadata = {
  title: "Privacy",
  description,
  alternates: { canonical: "/privacy" },
  openGraph: { title: "Privacy", description, url: "/privacy", siteName },
};

const mail = <a href={`mailto:${legalContact}`}>{legalContact}</a>;

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="The small print"
      title="Privacy"
      intro={
        <p>
          Kevin is a camera on wheels, so privacy is not an afterthought here. This note
          explains what personal data this site and the Kevin app handle, why, and what you
          can ask for. It follows the EU General Data Protection Regulation (GDPR) and the
          Slovak Act No. 18/2018 Coll. on personal data protection.
        </p>
      }
    >
      <LegalSection id="who" title="Who is responsible">
        <p>
          The controller is {operatorLabel()} (&quot;I&quot;, &quot;me&quot;). Kevin the
          Rover is a personal project. There is no data protection officer, because the law
          does not require one for a project this size.
        </p>
        <p>For anything in this note, write to {mail}. I answer within one month, usually much sooner.</p>
      </LegalSection>

      <LegalSection id="what" title="What I collect, and why">
        <h3 className="pt-2 font-display text-lg font-semibold">1. The mission email list</h3>
        <ul>
          <li>
            <strong>Data:</strong> your email address, the time you signed up and confirmed,
            and the technical record of that confirmation (time and IP address) that the
            email service keeps as proof of consent.
          </li>
          <li>
            <strong>Why:</strong> to send mission news: the crossing date, big milestones,
            and an occasional note. No ads, no selling, no sharing with anyone for their own
            use.
          </li>
          <li>
            <strong>Legal basis:</strong> your consent (GDPR Art. 6(1)(a)). You give it by
            signing up and confirming the link in the first email (double opt-in).
          </li>
          <li>
            <strong>How long:</strong> until you unsubscribe or ask me to delete it. Every
            email has an unsubscribe link. After that, the address is kept only on a
            suppression list so you are not emailed again by mistake.
          </li>
        </ul>

        <h3 className="pt-4 font-display text-lg font-semibold">2. Keeping the form safe</h3>
        <ul>
          <li>
            <strong>Data:</strong> your IP address, briefly, to limit how many sign-ups one
            connection can send, and a hidden field that catches bots.
          </li>
          <li>
            <strong>Legal basis:</strong> legitimate interest in keeping the site and the
            list free of abuse (Art. 6(1)(f)). The IP is held in server memory for about ten
            minutes and is never written to my database. Like any web host, Vercel also
            keeps short-lived request logs.
          </li>
        </ul>

        <h3 className="pt-4 font-display text-lg font-semibold">3. Visitor statistics</h3>
        <ul>
          <li>
            The site uses Vercel Web Analytics to count page views. It works without cookies
            and without following you across other sites. I see totals, such as page views,
            countries, and referring sites, not individual people.
          </li>
          <li>
            <strong>Legal basis:</strong> legitimate interest in knowing whether anyone reads
            this (Art. 6(1)(f)).
          </li>
        </ul>

        <h3 className="pt-4 font-display text-lg font-semibold">4. Operator accounts</h3>
        <p>Only people who drive or watch their own robot need an account. Most visitors never do.</p>
        <ul>
          <li>
            <strong>Data:</strong> your email address (for a magic link) or, if you choose
            Google sign-in, the email and basic profile Google shares; the robots you paired;
            sign-in times.
          </li>
          <li>
            <strong>Why and legal basis:</strong> to let you sign in and control only your
            own robots. This is needed to provide the service you asked for (Art. 6(1)(b)).
          </li>
          <li>
            <strong>How long:</strong> until you ask me to delete the account. Removing a
            robot from your account drops it from your list.
          </li>
        </ul>

        <h3 className="pt-4 font-display text-lg font-semibold">5. Live video, sound, and position from a robot</h3>
        <ul>
          <li>
            When you connect to your robot, its camera picture, microphone sound, your
            push-to-talk voice, GPS position, and sensor readings travel as a direct,
            encrypted call between the phone and your browser (WebRTC). When a network blocks
            a direct path, an encrypted relay carries the call.
          </li>
          <li>
            I do not record or store the video or the sound. The database knows which robot
            is online and who owns it, and keeps trip logs (below).
          </li>
          <li>
            <strong>Trip logs:</strong> during a drive, the Kevin app on the phone saves one
            sample a second: GPS position and accuracy, speed, the wheel commands, motor
            battery voltage, phone battery and temperature, and connection quality. When the
            drive ends, the phone uploads the log to the database, so the owner can see the
            route and charts. Trips are private to the robot&apos;s owner unless the owner
            makes one public.
          </li>
          <li>
            <strong>Logs on the phone:</strong> the Kevin app also keeps its own logs, only in
            its private storage on the phone: what it did, errors and crashes, and during a
            drive the GPS position, tilt, and wheel commands up to 10 times a second. The
            oldest are deleted once they reach about 200 MB. They leave the phone only when
            someone taps Share logs on it, or when the owner downloads them in Mission
            Control; that download goes through the encrypted call and is not stored on the
            server. Uninstalling the app deletes them.
          </li>
          <li>
            <strong>Why and legal basis:</strong> to show you where your robot went and how
            it behaved. This is part of the service you asked for (Art. 6(1)(b)).
          </li>
          <li>
            <strong>How long:</strong> until you remove the robot from your account (that
            deletes its trips) or ask me to delete your account. See{" "}
            <a href="#delete">Delete your account</a>.
          </li>
          <li>
            Whoever runs a robot is responsible for where they point it. See the{" "}
            <Link href="/terms#robots">terms</Link>: no hidden cameras, no filming people who
            did not agree.
          </li>
        </ul>

        <h3 className="pt-4 font-display text-lg font-semibold">6. People who appear in Kevin&apos;s videos</h3>
        <ul>
          <li>
            Kevin films fields and village paths, and the videos are published on YouTube,
            TikTok, and Instagram. I try to keep people out of frame, or ask them first.
          </li>
          <li>
            <strong>Legal basis:</strong> legitimate interest in documenting the project
            (Art. 6(1)(f)), or consent where I ask someone on camera.
          </li>
          <li>
            If you recognise yourself, your house, or your car and want it blurred or cut,
            write to {mail}. I will do it.
          </li>
        </ul>

        <h3 className="pt-4 font-display text-lg font-semibold">7. Emails you send me</h3>
        <p>
          If you write to me, I keep the conversation as long as it is needed to answer and
          follow up, then delete it. Legal basis: legitimate interest in replying (Art.
          6(1)(f)).
        </p>
      </LegalSection>

      <LegalSection id="cookies" title="Cookies">
        <p>
          The public pages set no tracking or advertising cookies, so there is no cookie
          banner. Signing in as an operator sets strictly necessary cookies that keep your
          session. They are deleted when you sign out or the session expires.
        </p>
        <p>
          If you send a guess in the &ldquo;Where will Kevin break down?&rdquo; game, the site
          sets one cookie with a random number, so you can change your guess instead of
          adding a second one. It holds nothing about you, is read only by that game, and
          expires after a year. The guess is stored with that random number, not with your
          address or IP.
        </p>
        <p>
          Videos in the timeline are embedded from YouTube in privacy-enhanced mode and load
          only when you press Play. From that moment YouTube (Google) handles the playback
          under its own privacy policy. Links to YouTube, TikTok, and Instagram take you to
          those services and their rules.
        </p>
      </LegalSection>

      <LegalSection id="processors" title="Who helps process the data">
        <p>These services process data on my behalf, under data processing agreements:</p>
        <ul>
          <li><strong>Vercel</strong>: hosting and visitor statistics.</li>
          <li><strong>Supabase</strong>: database, sign-in, and the presence channel that says a robot is online.</li>
          <li><strong>Brevo</strong> (France, EU): sending the mission emails and the double opt-in.</li>
          <li><strong>Cloudflare</strong>: the encrypted relay for robot calls when a direct path is blocked.</li>
          <li><strong>Google</strong>: Google sign-in if you choose it, and the inbox behind {legalContact}.</li>
        </ul>
        <p>
          Some of them are based in the United States or use servers there. Transfers rely on
          the EU–US Data Privacy Framework or on the European Commission&apos;s standard
          contractual clauses.
        </p>
        <p>
          I do not sell personal data, I do not use it for advertising, and I make no
          automated decisions about anyone.
        </p>
      </LegalSection>

      <LegalSection id="delete" title="Delete your account">
        <p>
          This covers the Kevin the Rover website, Mission Control, and the Kevin app for
          Android (published on Google Play by Kevin the Rover).
        </p>
        <ul>
          <li>
            <strong>Delete one robot and its trips yourself:</strong> sign in to Mission
            Control, find the robot in your garage, and choose Remove, then Confirm remove. The robot, its pairing,
            and all of its trip logs and route points are deleted at once.
          </li>
          <li>
            <strong>Delete your whole account:</strong> write to {mail} from the address you
            sign in with, subject &quot;Delete my account&quot;. I delete it within 30 days
            and confirm by email.
          </li>
          <li>
            <strong>What is deleted:</strong> your email address and sign-in records, every
            robot you paired, and all their trip logs (GPS positions, speeds, voltages).
          </li>
          <li>
            <strong>What is kept:</strong> nothing tied to you, except the email conversation
            about the deletion, kept only as long as needed to answer (see section 7).
            Copies in the hosting provider&apos;s backups disappear when those backups expire.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="rights" title="Your rights">
        <p>Under the GDPR you can ask me to:</p>
        <ul>
          <li>tell you what I hold about you and give you a copy (access);</li>
          <li>correct it (rectification);</li>
          <li>delete it (erasure);</li>
          <li>pause its use (restriction);</li>
          <li>send it to you in a machine-readable form (portability);</li>
          <li>stop a use based on legitimate interest (objection).</li>
        </ul>
        <p>
          You can withdraw consent at any time, for example by unsubscribing. That does not
          make earlier processing unlawful. Write to {mail}. It is free.
        </p>
        <p>
          If you think I handled your data unlawfully, you can complain to the Slovak
          supervisory authority, the Úrad na ochranu osobných údajov Slovenskej republiky (
          <a href="https://dataprotection.gov.sk" target="_blank" rel="noreferrer noopener">
            dataprotection.gov.sk
          </a>
          ), or to the authority where you live or work. I would rather hear from you first.
        </p>
      </LegalSection>

      <LegalSection id="children" title="Children">
        <p>
          The email list and operator accounts are not meant for anyone under 16. If a child
          signed up, write to me and I will delete the address.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Changes">
        <p>
          When this note changes, the date at the top changes too. If a change matters for
          the email list, subscribers hear about it by email.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
