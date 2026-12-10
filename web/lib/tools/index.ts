import { absoluteUrl, siteName } from "../site.ts";
import { toolGuides, type ToolGuide } from "./guides.ts";

export type { ToolGuide } from "./guides.ts";

/**
 * The /tools pages. Each one is a small calculator with its own URL, title,
 * and description, and links to the notes that explain the numbers.
 */

export type ToolGroup = "build" | "mission";

export type Tool = {
  slug: string;
  group: ToolGroup;
  /** Short name for cards and the nav. */
  name: string;
  /** Page title, written for search. */
  title: string;
  description: string;
  /** One line above the calculator. */
  intro: string;
  /** Article slugs that explain the maths. */
  related: readonly string[];
};

export const toolGroups: Record<ToolGroup, { label: string; dek: string }> = {
  build: {
    label: "For builders",
    dek: "Numbers to check before you buy parts or drive into a field.",
  },
  mission: {
    label: "For the crossing",
    dek: "Guess, estimate, and follow Kevin's 3.9 km.",
  },
};

export const tools: readonly Tool[] = [
  {
    slug: "robot-battery-runtime-calculator",
    group: "build",
    name: "Battery runtime",
    title: "Robot battery runtime and range calculator",
    description:
      "How long a motor pack lasts and how far a small robot gets on it. Enter capacity, motors, current, and speed, and see if it reaches 3.9 km.",
    intro: "Usable capacity divided by what the motors and the board pull. Then times the speed.",
    related: ["separate-battery-for-the-motors", "hallway-first-then-the-yard", "decide-the-abort-before-you-start"],
  },
  {
    slug: "robot-speed-from-wheel-size",
    group: "build",
    name: "Speed from wheel size",
    title: "Robot speed calculator: wheel diameter and motor rpm",
    description:
      "Turn wheel diameter and gearmotor rpm into km/h, and see how long a 3.9 km crossing would take. Compare toy car wheels with bigger ones.",
    intro: "One turn of the wheel moves the robot one circumference. The rest is rpm and load.",
    related: ["toy-car-wheels-on-a-robot", "phone-robot-troubleshooting", "teach-a-skid-steer-robot-to-turn"],
  },
  {
    slug: "video-delay-stopping-distance",
    group: "build",
    name: "Video delay distance",
    title: "Video delay calculator: how far a remote robot drives blind",
    description:
      "Speed times video delay, your reaction, and the stop's trip back. See how many centimetres a robot moves before you can see and stop it.",
    intro: "The picture is late. This is how late, in centimetres of floor.",
    related: ["drive-a-robot-from-a-browser", "wheels-stop-when-the-call-drops", "how-much-data-a-watch-uses"],
  },
  {
    slug: "arduino-battery-voltage-divider",
    group: "build",
    name: "Voltage divider",
    title: "Arduino voltage divider calculator for a battery reading",
    description:
      "Pick two resistors to read a motor battery on an Arduino analog pin. Checks the pin stays under 5 V and gives the factor for the sketch.",
    intro: "The same maths as Kevin's 30k / 10k divider on A0. Change the values for your pack.",
    related: ["phone-robot-troubleshooting", "separate-battery-for-the-motors", "arduino-nano-motor-board"],
  },
  {
    slug: "motor-driver-fuse-and-wire-picker",
    group: "build",
    name: "Driver, fuse, and wire",
    title: "Motor driver picker with fuse and wire size",
    description:
      "Which motor driver fits your gearmotors and pack: L9110S, DRV8833, TB6612, L298N, or BTS7960. Plus the fuse and the wire gauge to match.",
    intro: "Running current decides the driver. The fuse decides the wire.",
    related: ["separate-battery-for-the-motors", "arduino-nano-motor-board"],
  },
  {
    slug: "robot-mobile-data-calculator",
    group: "build",
    name: "Mobile data",
    title: "Mobile data calculator for a robot video stream over LTE",
    description:
      "How many megabytes a live robot or phone camera uses over a SIM. Pick the picture size and minutes, and get a data plan with a safe margin.",
    intro: "Bitrates from the project's own protocol: 150 kbps small, up to 1.5 Mbps sharp.",
    related: ["how-much-data-a-watch-uses", "point-to-point-for-a-robot"],
  },
  {
    slug: "is-my-old-phone-good-enough",
    group: "build",
    name: "Old phone check",
    title: "Is my old Android phone good enough for a camera or a robot?",
    description:
      "Five questions about Android version, camera, microphone, Bluetooth, and battery. Find out if the phone in the drawer can be a camera or a robot.",
    intro: "Honest answers only. A swollen battery is a no for everything.",
    related: ["which-old-phones-are-new-enough", "phone-camera-heat-cold-and-battery-safety", "set-up-an-old-phone-as-a-camera"],
  },
  {
    slug: "phone-robot-parts-list",
    group: "build",
    name: "Parts list and cost",
    title: "Phone robot parts list with a cost estimate (printable)",
    description:
      "A checklist of the parts for a phone-brained robot like Kevin. Tick, change quantities and prices, see the total, and save it as a PDF.",
    intro: "Prices are rough euro guesses. Put in what your shop really charges.",
    related: ["cheap-phone-robot-parts", "3d-printed-body-for-a-phone-robot"],
  },
  {
    slug: "build-your-own-kevin",
    group: "build",
    name: "Build your own Kevin",
    title: "Build your own Kevin: pick parts, see speed, range, and cost",
    description:
      "Choose motors, wheels, a battery, and a driver for a phone robot. See its speed, range, cost, and whether it could cross 3.9 km of fields.",
    intro: "The other calculators in one place, with parts you can actually buy.",
    related: ["mobile-robot-from-old-phone", "3d-printed-body-for-a-phone-robot", "toy-car-wheels-on-a-robot"],
  },
  {
    slug: "skid-steer-turn-radius-calculator",
    group: "build",
    name: "Turn radius",
    title: "Turn radius calculator for a differential or skid-steer robot",
    description:
      "Set left and right wheel power and see the circle your robot drives, how fast it spins on the spot, and why four wheels turn wider than two.",
    intro: "Two sides at two speeds make a circle. Drag the sliders and watch the path bend.",
    related: ["teach-a-skid-steer-robot-to-turn", "drive-a-robot-from-a-browser"],
  },
  {
    slug: "robot-slope-torque-calculator",
    group: "build",
    name: "Can it climb?",
    title: "Can my robot climb this slope? Motor torque and grip calculator",
    description:
      "Mass, slope, wheel size, and surface in; torque per motor out. See if the motors stall or the wheels spin first, on floor, grass, or mud.",
    intro: "The hill pulls back, the grass holds on. The motors have to beat both.",
    related: ["toy-car-wheels-on-a-robot", "hallway-first-then-the-yard", "walk-the-route-before-the-robot"],
  },
  {
    slug: "robot-gear-ratio-calculator",
    group: "build",
    name: "Gear ratio",
    title: "Gear ratio calculator for a small robot gearmotor",
    description:
      "Compare 1:20 to 1:298 gearboxes on your motor, wheel, and route. See the speed under load and the fastest ratio that keeps the motor cool.",
    intro: "Low ratios are fast until the first hill. High ratios climb anything, slowly.",
    related: ["cheap-phone-robot-parts", "toy-car-wheels-on-a-robot"],
  },
  {
    slug: "robot-tip-over-angle-calculator",
    group: "build",
    name: "Tip-over angle",
    title: "Robot tip-over calculator: centre of mass and stability angle",
    description:
      "Add the phone's height and weight to the body's and see at what slope the robot falls sideways, forwards, or backwards. Tilt it and watch.",
    intro: "A phone on top is a weight on a stick. Tilt the ground until it falls.",
    related: ["3d-printed-body-for-a-phone-robot", "mobile-robot-from-old-phone"],
  },
  {
    slug: "robot-obstacle-clearance-calculator",
    group: "build",
    name: "Obstacles and clearance",
    title: "Obstacle calculator: how high a step a small robot can climb",
    description:
      "Wheel size, ground clearance, and grip decide which kerb, threshold, or rut a robot gets over. Set a height and see it climb or get stuck.",
    intro: "Big wheels climb, low bellies scrape, little casters stop everything.",
    related: ["toy-car-wheels-on-a-robot", "walk-the-route-before-the-robot", "3d-printed-body-for-a-phone-robot"],
  },
  {
    slug: "wheel-encoder-odometry-calculator",
    group: "build",
    name: "Encoder and odometry",
    title: "Wheel encoder calculator: ticks per turn, resolution, and drift",
    description:
      "Encoder pulses, gear ratio, and wheel size give millimetres per tick, interrupts per second, and how far wheel counting drifts over a long drive.",
    intro: "Counting wheel turns is precise and still wrong. This is by how much.",
    related: ["arduino-nano-motor-board", "what-the-phone-reports-each-second"],
  },
  {
    slug: "robot-latency-budget-calculator",
    group: "build",
    name: "Latency budget",
    title: "Latency budget for a remote robot: camera to wheels, stage by stage",
    description:
      "Camera, encoding, Wi-Fi or LTE, your reaction, Bluetooth, and the Arduino loop, added up. See which stage costs most and how far the robot drives blind.",
    intro: "Every stage between the picture and the brake, laid end to end.",
    related: ["drive-a-robot-from-a-browser", "wheels-stop-when-the-call-drops", "point-to-point-for-a-robot"],
  },
  {
    slug: "linear-regulator-heat-calculator",
    group: "build",
    name: "Regulator heat",
    title: "Linear regulator vs step-down: heat calculator for an Arduino robot",
    description:
      "How hot the Nano's own 5 V regulator gets on a 2S or 3S pack, and how much current a step-down module would save. Watts, degrees, milliamps.",
    intro: "A linear regulator burns the extra volts as heat. Here is how much heat.",
    related: ["separate-battery-for-the-motors", "arduino-nano-motor-board"],
  },
  {
    slug: "robot-battery-pack-builder",
    group: "build",
    name: "Battery pack builder",
    title: "Battery pack builder: series, parallel, and voltage sag under stall",
    description:
      "Pick 18650, LiPo, or AA cells, put them in series and parallel, and see the voltage, capacity, and whether a motor stall resets the board.",
    intro: "Series adds volts, parallel adds amps. Stalls take volts away.",
    related: ["separate-battery-for-the-motors", "cheap-phone-robot-parts"],
  },
  {
    slug: "3d-print-weight-and-cost-calculator",
    group: "build",
    name: "3D print weight and cost",
    title: "3D print weight, cost, and time calculator for robot parts",
    description:
      "Part volume, infill, walls, and filament in; grams, euros, metres of filament, and print hours out. Because every gram on a robot costs range.",
    intro: "Walls are solid, infill is not. Weigh the part before you print it.",
    related: ["3d-printed-body-for-a-phone-robot", "cheap-phone-robot-parts"],
  },
  {
    slug: "solar-panel-robot-range-calculator",
    group: "build",
    name: "Solar top-up",
    title: "Solar panel calculator: how far a small panel lets a robot drive",
    description:
      "Panel watts and the month in Slovakia in, kilometres of driving per day out. Find out if a small solar panel could pay for a 3.9 km crossing.",
    intro: "Sun hours times watts, minus honest losses, divided by what a kilometre costs.",
    related: ["separate-battery-for-the-motors", "point-to-point-for-a-robot"],
  },
  {
    slug: "when-will-kevin-arrive",
    group: "mission",
    name: "When will Kevin arrive?",
    title: "When will Kevin arrive? A crossing date estimator",
    description:
      "Kevin has 3.9 km of Slovak fields to cross. Set a pace and driving days per week, and see when he would reach the next village.",
    intro: "Starts from the kilometres actually driven. Months are targets, robots slip.",
    related: ["point-to-point-for-a-robot", "decide-the-abort-before-you-start"],
  },
  {
    slug: "where-will-kevin-break-down",
    group: "mission",
    name: "Where will he break down?",
    title: "Guess where Kevin breaks down on his 3.9 km crossing",
    description:
      "Something will break on the way to the next village. Guess the kilometre, see what everyone else guessed, and watch the crossing to find out.",
    intro: "One guess per person. No email, no account. The guesses show up below.",
    related: ["decide-the-abort-before-you-start", "walk-the-route-before-the-robot"],
  },
];

const bySlug = new Map(tools.map((tool) => [tool.slug, tool]));

export function toolBySlug(slug: string): Tool | undefined {
  return bySlug.get(slug);
}

export function toolGuide(slug: string): ToolGuide | undefined {
  return toolGuides[slug];
}

export function toolPath(tool: Pick<Tool, "slug">): string {
  return `/tools/${tool.slug}`;
}

/** Tools that list this article as related, for a link from the note to the calculator. */
export function toolsForArticle(slug: string): Tool[] {
  return tools.filter((tool) => tool.related.includes(slug));
}

export function toolJsonLd(tool: Tool) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: tool.title,
        description: tool.description,
        url: absoluteUrl(toolPath(tool)),
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
        isPartOf: { "@type": "WebSite", name: siteName, url: absoluteUrl("/") },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: siteName, item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "Tools", item: absoluteUrl("/tools") },
          { "@type": "ListItem", position: 3, name: tool.name, item: absoluteUrl(toolPath(tool)) },
        ],
      },
    ],
  };
}
