import type { Block, Faq } from "../articles/types.ts";

/**
 * The explanation under each calculator: the maths, a worked example with the
 * calculator's own defaults, the assumptions, and a few questions. Numbers here are
 * checked against lib/tools/calc.ts in lib/tools.test.ts.
 */
export type ToolGuide = {
  sections: readonly { heading: string; body: readonly Block[] }[];
  faq: readonly Faq[];
};

export const toolGuides: Record<string, ToolGuide> = {
  "robot-battery-runtime-calculator": {
    sections: [
      {
        heading: "How the runtime is worked out",
        body: [
          "Runtime is the energy you can actually use divided by the current everything draws:",
          { list: ["**Total current** = motors × average current per motor + electronics (Nano, Bluetooth module, driver logic).", "**Runtime (hours)** = capacity (Ah) × usable share ÷ total current.", "**Range** = runtime × average driving speed."] },
          "The usable share defaults to 80 %, because a pack driven to empty sags, the board browns out, and Li-ion cells age faster when you run them flat.",
        ],
      },
      {
        heading: "Worked example: Kevin-sized robot",
        body: [
          { table: { head: ["Input", "Value"], rows: [["Pack", "2500 mAh"], ["Motors", "4 × 0.25 A"], ["Electronics", "60 mA"], ["Usable", "80 %"], ["Speed", "1.5 km/h"]] } },
          "Total current is 4 × 0.25 + 0.06 = 1.06 A. Usable capacity is 2.5 Ah × 0.8 = 2.0 Ah. Runtime is 2.0 ÷ 1.06 ≈ 1.9 hours, about 113 minutes. At 1.5 km/h that is about 2.8 km, roughly 73 % of Kevin's 3.9 km crossing. On that pack he would need a swap or a bigger pack.",
        ],
      },
      {
        heading: "What the number does not include",
        body: [
          { list: ["Grass, mud, and slopes. Motor current can double or triple off the pavement.", "Stalls, which pull several times the running current.", "Stops. The range assumes you are always driving at the average speed.", "The phone. It runs on its own battery and needs its own power bank for long drives."] },
          "Use the result as the best case. Then time a real 100 m on your surface, as described in [first drives](/articles/hallway-first-then-the-yard#how-far-you-can-actually-drive), and believe the worse number.",
        ],
      },
    ],
    faq: [
      { q: "How do I find my motors' current?", a: "Measure it with a multimeter in series while driving on the floor, or use the listing's no-load current plus 50–100 % for a loaded robot." },
      { q: "Should I count the phone's battery?", a: "No. The phone has its own battery and should never share the motor pack. See [powering it safely](/articles/separate-battery-for-the-motors)." },
    ],
  },

  "robot-speed-from-wheel-size": {
    sections: [
      {
        heading: "The formula",
        body: [
          "Each turn of a wheel moves the robot one circumference, π × diameter. Multiply by turns per minute and you have speed:",
          { list: ["**Circumference** = π × wheel diameter.", "**Loaded rpm** = rated no-load rpm × load factor (70 % by default).", "**Speed (m/s)** = circumference × loaded rpm ÷ 60, and × 3.6 for km/h.", "**Crossing time** = 3,900 m ÷ speed."] },
        ],
      },
      {
        heading: "Worked example: a TT gearmotor with 65 mm wheels",
        body: [
          "A 65 mm wheel has a circumference of about 0.204 m. A TT gearmotor rated 200 rpm runs at about 140 rpm under load (70 %). Speed is 0.204 × 140 ÷ 60 ≈ 0.48 m/s, or about 1.7 km/h. Kevin's 3.9 km would take about 2 hours 16 minutes of pure driving.",
          { table: { head: ["Wheel", "Speed at 140 rpm"], rows: [["45 mm toy wheel", "1.2 km/h"], ["65 mm", "1.7 km/h"], ["85 mm", "2.2 km/h"], ["130 mm", "3.4 km/h"]] } },
        ],
      },
      {
        heading: "Before you buy bigger wheels",
        body: [
          "A bigger wheel needs more torque at the same speed, so a small motor that was fine with toy wheels may stall in grass with big ones. Go up one size at a time. Speed is also limited by the video delay: faster than a walking pace is hard to steer on a late picture. More in [wheels and motors](/articles/toy-car-wheels-on-a-robot).",
        ],
      },
    ],
    faq: [
      { q: "What load factor should I use?", a: "70 % is a fair guess for small gearmotors on a floor. Use 50–60 % for grass or a heavy robot." },
      { q: "Does battery voltage change the speed?", a: "Yes. Rated rpm is at the rated voltage. A sagging pack or a driver that loses voltage (like an L298N) slows the motors." },
    ],
  },

  "video-delay-stopping-distance": {
    sections: [
      {
        heading: "Why the robot keeps moving after you see the obstacle",
        body: [
          "Three delays add up between an obstacle appearing and the wheels stopping:",
          { list: ["**Video delay**: the time from the camera to your screen. 100–200 ms on good Wi-Fi, 300–600 ms or more over LTE or a relay.", "**Your reaction**: about 250 ms for an alert driver.", "**The stop's trip back**: from your browser to the phone to the motor board, about 100 ms."] },
          "Distance = speed × (video + reaction + control).",
        ],
      },
      {
        heading: "Worked example",
        body: [
          "At 1.5 km/h (0.42 m/s) with 400 ms of video delay, 250 ms reaction, and 100 ms for the stop: 0.42 × 0.75 ≈ 0.31 m. The robot drives about 31 cm after the obstacle was already there. At 4 km/h the same delays make it 83 cm.",
          { figure: "video-delay", caption: "The three parts of the blind distance at 1.5 km/h." },
        ],
      },
      {
        heading: "How to use the result",
        body: [
          "Keep the blind distance shorter than the gap you can see clearly in the picture. Aim the camera so the bottom of the frame is about that far ahead, lower the speed limit, and use short moves. [Driving remotely](/articles/drive-a-robot-from-a-browser) covers the habits; the [failsafe guide](/articles/wheels-stop-when-the-call-drops) covers what happens when the link fails.",
        ],
      },
    ],
    faq: [
      { q: "How do I measure my video delay?", a: "Point the robot's camera at a stopwatch on your screen and photograph both; the difference is the glass-to-glass delay. Mission control's round-trip time is a lower bound." },
    ],
  },

  "arduino-battery-voltage-divider": {
    sections: [
      {
        heading: "How the divider works",
        body: [
          "An Arduino analog pin can only read up to its reference voltage, 5 V on a 5 V Nano. A motor pack is higher, so two resistors divide it down:",
          { list: ["**Ratio** = R bottom ÷ (R top + R bottom).", "**Pin voltage** = pack voltage × ratio. It must stay under the reference at full charge.", "**Pack mV** = ADC reading × (reference ÷ 1023) ÷ ratio. That last factor goes into the sketch."] },
        ],
      },
      {
        heading: "Worked example: Kevin's 30k / 10k divider",
        body: [
          "The ratio is 10 ÷ 40 = 0.25. A 2S pack at full charge (8.4 V) puts 2.1 V on A0, well under 5 V. The divider can read packs up to 20 V before the pin saturates, each ADC step is about 19.5 mV of pack voltage, and it draws about 0.21 mA from the pack continuously.",
          { callout: "Calculate with the pack at full charge, not nominal. A '12 V' lead-acid or 3S Li-ion pack is 12.6–14 V when full.", label: "Rule of thumb" },
        ],
      },
      {
        heading: "Wiring it in",
        body: [
          "Top resistor from the pack's positive (after the fuse and switch), bottom resistor to ground, midpoint to A0. The grounds of the pack and the Nano must be connected. In Kevin's sketch, set `BATTERY_DIVIDER_FITTED` to 1 only once the resistors are soldered; a floating A0 reports a made-up voltage. Wiring diagram: [the Nano motor board](/articles/arduino-nano-motor-board).",
        ],
      },
    ],
    faq: [
      { q: "Why not use smaller resistors?", a: "Smaller resistors read more accurately but drain the pack faster. Tens of kilohms are a good balance for a Nano." },
      { q: "My reading is a little off.", a: "Resistors are typically ±1–5 % and the 5 V reference varies with USB power. Calibrate against a multimeter and adjust the factor." },
    ],
  },

  "motor-driver-fuse-and-wire-picker": {
    sections: [
      {
        heading: "How the picker decides",
        body: [
          { list: ["A driver passes if your pack voltage is inside its range and each channel's running current is under its continuous rating.", "It warns when a stall would exceed the driver's short peak rating, and rejects it when a stall is more than twice the peak.", "The fuse is the smallest standard blade fuse at least 25 % above the total running current.", "The wire is the thinnest gauge rated for the fuse's current, because the wire must survive until the fuse opens."] },
        ],
      },
      {
        heading: "Worked example: four TT motors on a 2S pack",
        body: [
          "Four TT gearmotors at 0.25 A running and 1.5 A stall, one motor per channel, on 7.4 V. The L9110S (0.8 A continuous, 1.5 A peak per channel) passes with a stall warning; you need two boards. The total running current is 1 A, so the fuse is 2 A and the wire 24 AWG (0.2 mm²) or thicker.",
          { table: { head: ["Driver", "Per channel", "Voltage", "Notes"], rows: [["L9110S", "0.8 A (1.5 A peak)", "2.5–12 V", "Tiny, cheap; Kevin uses two"], ["DRV8833", "1.2 A (2 A peak)", "2.7–10.8 V", "Efficient, low voltage"], ["TB6612FNG", "1.2 A (3.2 A peak)", "4.5–13.5 V", "Cooler than an L298N"], ["L298N", "2 A (3 A peak)", "5–35 V", "Loses about 2 V as heat"], ["BTS7960", "15 A (43 A peak)", "5.5–27 V", "One channel, big motors"]] } },
        ],
      },
      {
        heading: "Where the fuse and wire go",
        body: ["Fuse close to the pack's positive terminal, then a switch you can reach, then the drivers. See [powering a phone robot safely](/articles/separate-battery-for-the-motors) for the full layout."],
      },
    ],
    faq: [
      { q: "Can I put two motors on one channel?", a: "Yes, if the channel can carry both currents. Set 'motors per channel' to 2 and the picker doubles the current per channel." },
    ],
  },

  "robot-mobile-data-calculator": {
    sections: [
      {
        heading: "Where the numbers come from",
        body: [
          "The phone aims at fixed bitrates set in the project's protocol: about 150 kbps for the small picture (320×240, 10 fps) and up to 1.5 Mbps for the sharp one (720p). The optional second camera adds 250 kbps, audio about 32 kbps, telemetry about 2 kbps. The calculator adds 10 % for packet overhead.",
          "MB per hour = kbps × 3600 ÷ 8 ÷ 1000 × 1.1.",
        ],
      },
      {
        heading: "Worked example",
        body: [
          { table: { head: ["Setting", "Per hour", "Two hours"], rows: [["Small picture + audio", "≈ 91 MB", "≈ 182 MB"], ["Small + second camera + audio", "≈ 215 MB", "≈ 430 MB"], ["Sharp picture + audio", "≈ 760 MB", "≈ 1.5 GB"]] } },
          "The suggested plan is the smallest common size with at least twice your estimate, because tests, retries, and the odd sharp picture always add up. Two hours on the small picture suggests a 1 GB plan.",
        ],
      },
      {
        heading: "Saving data",
        body: ["Start on the small picture and only switch up while you need detail. Close tiles of robots you are not driving. More in [how much data a watch uses](/articles/how-much-data-a-watch-uses)."],
      },
    ],
    faq: [
      { q: "Do both sides use this much?", a: "The phone uploads it and your browser downloads it. If both are on mobile data, both plans pay." },
    ],
  },

  "is-my-old-phone-good-enough": {
    sections: [
      {
        heading: "What the check looks at",
        body: [
          { table: { head: ["Question", "Camera", "Robot"], rows: [["Android 8 or newer?", "Required", "Required"], ["Camera lens clear?", "Required", "Required"], ["Battery not swollen?", "Required", "Required"], ["Battery lasts off the charger?", "Not needed", "Required"], ["Bluetooth?", "Not needed", "Required"], ["Microphone?", "Warning only", "Warning only"]] } },
          "A missing microphone is a warning, not a fail: the picture still works, you just will not hear the room. A swollen battery fails everything, because a damaged cell on a permanent charger is a fire risk.",
        ],
      },
      {
        heading: "How to find the answers",
        body: [
          { list: ["**Android version:** Settings → About phone → Software information (or Android version).", "**Lens:** look at the small glass over the back camera, not the screen. A crack across the screen is fine.", "**Battery:** lay the phone on a table. If it rocks, or the back lifts, it is swollen.", "**Bluetooth LE:** almost every phone since 2013 has it."] },
          "More detail on each requirement and every permission the app asks for: [which old phones work](/articles/which-old-phones-are-new-enough).",
        ],
      },
    ],
    faq: [{ q: "Can I use an iPhone?", a: "Only as the device you drive or watch from, in a browser. The camera or robot phone has to be Android." }],
  },

  "phone-robot-parts-list": {
    sections: [
      {
        heading: "What is on the list",
        body: [
          "The default list is Kevin's build: an Arduino Nano, an HM-10 Bluetooth LE module, two L9110S drivers, four TT gearmotors with wheels, a separate motor pack with a switch and a fuse, a chassis, a phone mount, and wire. Required parts total about €60 at typical online prices. Optional: resistors for the battery reading, a USB power bank for the phone, and a data SIM.",
          "Change quantities and prices to what your shop charges, untick what you already own, and print or save the list as a PDF from your browser.",
        ],
      },
      {
        heading: "Where to save money, and where not to",
        body: [
          { list: ["**Save:** wheels (toy car wheels are free), the chassis (a plank), the phone (the drawer).", "**Do not save:** the fuse, the switch, and motor wire. They are the cheapest parts and the ones you will wish you had.", "**Wait:** big motors and a 3D printer, until the first robot stops reliably."] },
          "Why each part is there: [parts for a cheap phone robot](/articles/cheap-phone-robot-parts).",
        ],
      },
    ],
    faq: [{ q: "Are the prices accurate?", a: "They are rough euro guesses for common online shops. Replace them with real ones; the total updates as you type." }],
  },

  "build-your-own-kevin": {
    sections: [
      {
        heading: "What it calculates",
        body: [
          "Pick motors, wheels, a battery pack, a driver, and two or four motors. The configurator combines the other calculators: speed from wheel size and motor rpm, runtime and range from the pack and the motors' current, whether the driver can handle the motors and the pack, and the parts cost. Then it checks whether the range covers Kevin's 3.9 km.",
        ],
      },
      {
        heading: "Kevin's own configuration",
        body: [
          "Four TT gearmotors, two L9110S drivers, and a 2S Li-ion pack. On 65 mm wheels that is about 1.7 km/h; with Kevin's real toy car wheels it is slower. Every number here is a best case on a hard floor; grass costs speed and range.",
          "How the parts fit together: [build a mobile robot from an old phone](/articles/mobile-robot-from-old-phone).",
        ],
      },
    ],
    faq: [{ q: "Two motors or four?", a: "Two plus a caster turns more easily and uses less power. Four grips better outdoors but skids to turn. See [how a skid-steer robot turns](/articles/teach-a-skid-steer-robot-to-turn)." }],
  },

  "when-will-kevin-arrive": {
    sections: [
      {
        heading: "How the estimate works",
        body: [
          { list: ["**Remaining** = 3.9 km − kilometres already driven (updated after real drives).", "**Driving days** = remaining ÷ kilometres per driving day, rounded up.", "**Weeks** = driving days ÷ driving days per week.", "**Arrival** = your start date + those weeks."] },
          "Defaults are 400 m per driving day, two days a week, from March 2027, when the plan has Kevin leaving home. That gives 10 driving days and an arrival in early April. The published target is May 2027; robots slip.",
        ],
      },
      {
        heading: "Why it is not one long drive",
        body: ["A single 3.9 km run needs everything to work for hours. The plan is shorter rehearsals first, then the crossing. Read [what a point-to-point trip takes](/articles/point-to-point-for-a-robot)."],
      },
    ],
    faq: [{ q: "Where does 'kilometres driven' come from?", a: "From the real drives so far, updated on the site after each one." }],
  },

  "where-will-kevin-break-down": {
    sections: [
      {
        heading: "How the guessing works",
        body: [
          "Pick the kilometre, in tenths from 0.0 to 3.9, where you think something on Kevin gives up first: a motor, the pack, the signal, a ditch. One guess per person, no email and no account. The chart shows everyone's guesses in half-kilometre buckets.",
        ],
      },
      {
        heading: "What usually breaks",
        body: [
          { list: ["**The surface:** wet grass and ditches stall small motors. See [planning the route](/articles/walk-the-route-before-the-robot).", "**Power:** a sagging motor pack drops the Bluetooth link and stops the wheels.", "**Signal:** a dead spot stops the wheels on purpose.", "**Heat:** a phone in the sun throttles, then shuts down."] },
          "How the team plans for each of those: [the crossing day checklist](/articles/decide-the-abort-before-you-start).",
        ],
      },
    ],
    faq: [{ q: "What if he does not break down?", a: "Then everyone who guessed 3.9 was right, and Kevin arrived." }],
  },
};
