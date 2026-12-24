import type { Metadata } from "next";
import Link from "@/shared/navigation/Link";
import { LegalPage, LegalSection } from "@/components/LegalPage";
import { legalContact, operatorLabel } from "@/lib/legal";
import { siteName } from "@/lib/site";

const description =
  "The rules for using kevintherover.com, the email list, operator accounts, the live mission, and the build notes.";

export const metadata: Metadata = {
  title: "Terms",
  description,
  alternates: { canonical: "/terms" },
  openGraph: { title: "Terms", description, url: "/terms", siteName },
};

const mail = <a href={`mailto:${legalContact}`}>{legalContact}</a>;

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="The small print"
      title="Terms of use"
      intro={
        <p>
          These terms cover kevintherover.com, the mission email list, operator accounts,
          the Kevin app, and the live mission. Using any of them means you accept these
          terms. They are short on purpose. If something is unclear, ask: {mail}.
        </p>
      }
    >
      <LegalSection id="who" title="1. Who runs this">
        <p>
          Kevin the Rover is run by {operatorLabel()}. It is a personal, non-commercial
          project for now. Nothing on the site is for sale, and using it is free.
        </p>
      </LegalSection>

      <LegalSection id="site" title="2. The site and the email list">
        <ul>
          <li>You may read, share, and link to anything here.</li>
          <li>
            The email list is free. You can leave at any time with the link in every email.
            How the address is handled is in the <Link href="/privacy">privacy note</Link>.
          </li>
          <li>
            Don&apos;t try to break the site, overload it, scrape it aggressively, or sign up
            other people without asking them.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="accounts" title="3. Operator accounts">
        <ul>
          <li>You need to be at least 16 to have an account.</li>
          <li>
            Keep your sign-in to yourself. Whoever is signed in can see through, and drive,
            your robots. Sign out on shared computers.
          </li>
          <li>
            I may pause or close an account that is used to break these terms or the law, or
            that puts people or the service at risk. Where I reasonably can, I will tell you
            why first.
          </li>
          <li>You can ask me to delete your account at any time.</li>
        </ul>
      </LegalSection>

      <LegalSection id="robots" title="4. Your robot, your responsibility">
        <p>
          The software lets an old phone act as a camera or drive a small robot. What you do
          with yours is up to you, and so is the responsibility for it. In particular:
        </p>
        <ul>
          <li>
            <strong>Visible, not hidden.</strong> Don&apos;t hide the phone or use it to watch
            people secretly. Don&apos;t film anyone in a private space without their consent.
          </li>
          <li>
            <strong>Follow the law where you are</strong>, including privacy, image rights,
            property, and traffic rules. Keep robots off public roads.
          </li>
          <li>
            <strong>Safety first.</strong> Keep robots away from children, animals, stairs,
            and crowds. Know how to stop it before it moves. The software stops the wheels
            when the connection drops, but no software is a guarantee.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="mission" title="5. The live mission">
        <ul>
          <li>
            During the live crossing, some viewers may get to drive Kevin for a stretch. A
            turn is a gift, not a right. Who drives, for how long, and when is my call.
          </li>
          <li>
            I can take control back, stop Kevin, or end the stream at any moment, for safety,
            weather, people on the route, or any other reason.
          </li>
          <li>
            Be decent in chat and at the wheel. Harassment, hate, or steering Kevin at people
            or property ends your turn and may end your access.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="diy" title="6. Build notes and DIY">
        <p>
          The articles describe how I build things. They are notes, not certified
          instructions. Batteries, motors, and chargers can overheat, catch fire, or hurt
          someone if handled badly. If you build anything from them, you do it at your own
          risk. Follow the manufacturers&apos; instructions, use fuses and switches, and stop
          if something gets hot.
        </p>
      </LegalSection>

      <LegalSection id="content" title="7. Kevin, the videos, and the code">
        <ul>
          <li>
            Kevin&apos;s name, face, and character, the texts, and the videos belong to me.
            You may share links and short excerpts with credit to &quot;Kevin the
            Rover&quot;. Ask before reusing more, or before using Kevin commercially.
          </li>
          <li>
            Kevin is open-core. When the code is published, it comes with its own license,
            and that license, not these terms, governs the code.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="third-party" title="8. Other services">
        <p>
          The site links to and embeds YouTube, TikTok, and Instagram, and sign-in can go
          through Google. Those services have their own terms, and I am not responsible for
          them.
        </p>
      </LegalSection>

      <LegalSection id="liability" title="9. No guarantees, and liability">
        <ul>
          <li>
            The site, the app, and the mission are a hobby project offered as they are. They
            may change, break, pause, or stop. Dates are targets, not promises.
          </li>
          <li>
            To the extent the law allows, I am not liable for indirect damage, lost data, or
            damage to hardware you built or connected yourself.
          </li>
          <li>
            Nothing here limits liability that cannot be limited by law, such as for damage
            caused intentionally or through gross negligence, or for harm to life and
            health. Nothing here takes away rights you have as a consumer.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="law" title="10. Law and disputes">
        <p>
          These terms are governed by Slovak law. If you are a consumer living in another EU
          country, you keep the protection of the mandatory rules of that country, and you
          can bring a claim in its courts. Before any of that, write to me. Most things are
          fixed faster by email.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="11. Changes">
        <p>
          I may update these terms as the project grows. The date at the top shows the
          latest version. Changes that matter to account holders or the email list are
          announced by email before they apply.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
