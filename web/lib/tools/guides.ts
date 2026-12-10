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

  "skid-steer-turn-radius-calculator": {
    sections: [
      {
        heading: "How the circle is worked out",
        body: [
          "A robot that steers by running its two sides at different speeds turns around a point on the line through its axles. The maths is the same for two wheels and a caster as for four:",
          { list: ["**Forward speed** = (left speed + right speed) ÷ 2.", "**Turn rate** (radians per second) = (right speed − left speed) ÷ effective track.", "**Radius** of the centre's path = forward speed ÷ turn rate.", "**Full circle** = 360° ÷ turn rate in degrees per second."] },
          "Equal speeds give a straight line. Equal and opposite speeds give a spin on the spot. One side stopped pivots around that side's wheels.",
        ],
      },
      {
        heading: "Why four wheels turn wider",
        body: [
          "Two wheels and a caster turn cleanly. Four driven wheels must drag their tyres sideways to turn, so the robot behaves as if its track were wider: about 1.4 times on a floor and 1.8 times on grass in this calculator. The real factor depends on the tyres and the wheelbase; measure a spin on your surface and adjust the top speed until the full-circle time matches. [How a skid-steer robot turns](/articles/teach-a-skid-steer-robot-to-turn) covers the cost in current.",
        ],
      },
    ],
    faq: [
      { q: "What is the track?", a: "The distance between the middle of the left tyre and the middle of the right tyre, measured across the robot." },
      { q: "Why does my robot turn less than the calculator says?", a: "Skid steer on grip-y tyres often stalls the inside wheels. Raise the slip factor by choosing the grass chassis, or slow down." },
    ],
  },

  "robot-slope-torque-calculator": {
    sections: [
      {
        heading: "The forces on a hill",
        body: [
          "Driving up a slope, the wheels have to push against two things: the part of the weight that pulls down the slope, and rolling resistance, which grows on soft ground.",
          { list: ["**Push** = mass × 9.81 × (sin θ + rolling resistance × cos θ).", "**Torque per motor** = push × wheel radius ÷ driven motors.", "**Share of stall** = that torque ÷ the gearmotor's stall torque.", "**Grip limit**: the wheels hold while the slope (as a fraction) plus rolling resistance stays under the surface's grip."] },
          "Under a quarter of stall is easy, under half is fine. Above half the motor is slow, hot, and draws most of its current, which is also where small motor packs sag.",
        ],
      },
      {
        heading: "Worked example: Kevin on a grassy bank",
        body: [
          "0.8 kg on a 10 % dry grass slope needs about 1.7 N of push. With 65 mm wheels and four motors, each needs about 0.14 kg·cm, under a fifth of a TT motor's 0.8 kg·cm stall. On wet grass the wheels would slip from about 20 %, well before the motors give up. That is why [walking the route first](/articles/walk-the-route-before-the-robot) matters more than buying stronger motors.",
        ],
      },
    ],
    faq: [
      { q: "Where do the surface numbers come from?", a: "They are rough figures for small rubber or plastic wheels. Real grass varies a lot with length and dew, so treat them as a starting point." },
      { q: "kg·cm or N·m?", a: "Hobby listings use kg·cm. 1 kg·cm is about 0.098 N·m." },
    ],
  },

  "robot-gear-ratio-calculator": {
    sections: [
      {
        heading: "How a gearbox trades speed for force",
        body: [
          "A bare DC motor spins fast and weakly. Its speed falls in a straight line from the no-load speed to zero at stall torque. A gearbox of ratio N divides the speed by N and multiplies the torque by N, minus friction losses.",
          { list: ["**Wheel torque needed** = mass × 9.81 × (sin θ + rolling resistance × cos θ) × wheel radius ÷ motors.", "**Motor torque** = wheel torque ÷ (ratio × efficiency).", "**Motor speed under load** = no-load speed × (1 − motor torque ÷ stall torque).", "**Robot speed** = motor speed ÷ ratio × wheel circumference."] },
          "The calculator tries common ratios and picks the fastest one that keeps the motor under half of its stall torque on the hardest part of your route.",
        ],
      },
      {
        heading: "Reading the chart",
        body: [
          "Each dot is one gearbox on the motor's speed line. Dots on the left run light and near full speed; dots on the right are working hard. Anything in the red half wastes most of the battery as heat. A TT motor's usual 1:48 sits well inside the healthy zone on a floor and moves right on a slope.",
        ],
      },
    ],
    faq: [
      { q: "Where do I find the bare motor's numbers?", a: "The motor datasheet, before the gearbox. If you only know the geared values, multiply the geared rpm by the ratio, and divide the geared stall torque by ratio × efficiency." },
      { q: "Why not always take the highest ratio?", a: "It climbs anything at walking-pace-divided-by-ten. On 3.9 km that is hours of extra driving and battery." },
    ],
  },

  "robot-tip-over-angle-calculator": {
    sections: [
      {
        heading: "When a robot falls over",
        body: [
          "A robot stands as long as a plumb line from its centre of mass falls between its wheels. Tilt it, and the line moves toward the downhill wheels. It tips the moment the line passes them.",
          { list: ["**Centre of mass height** = (body mass × body height + phone mass × phone height) ÷ total mass.", "**Sideways tip angle** = arctan(half the track ÷ height).", "**Forwards** = arctan((half the wheelbase − forward offset) ÷ height), **backwards** with + instead of −."] },
        ],
      },
      {
        heading: "Worked example: Kevin",
        body: [
          "450 g of body, pack, and motors at 40 mm, and a 180 g phone centred at 110 mm, put the centre of mass at 60 mm. With a 130 mm track the robot tips sideways at about 47°, and with a 110 mm wheelbase forwards or backwards at about 43°. Raise the phone to 220 mm on a mast and they drop to about 35° sideways and 31° forwards. [The printed body guide](/articles/3d-printed-body-for-a-phone-robot) has the mounting trade-offs.",
        ],
      },
    ],
    faq: [
      { q: "The calculator says 40°, but it fell on a 25° bank. Why?", a: "These are static angles. A bump, a hard stop, or one wheel dropping into a hole tips it much sooner. Keep a third of the angle as margin." },
      { q: "How do I find the centre height?", a: "Balance the part on a pencil lying sideways, at a few heights, or weigh each part and estimate where its middle sits." },
    ],
  },

  "robot-obstacle-clearance-calculator": {
    sections: [
      {
        heading: "Three things that stop a robot",
        body: [
          { list: ["**Wheel size:** a driven wheel with good grip climbs a square step up to about 40 % of its diameter. On slippery ground it drops toward 15 %.", "**A caster:** an unpowered caster is pushed, not driven, and catches on anything taller than about a quarter of its diameter.", "**The belly:** if the body hangs lower than the step, it rests on the edge and the wheels lose their weight."] },
          "The crest angle is the steepest ridge the robot can roll over before the middle of the body scrapes: 2 × arctan(2 × clearance ÷ wheelbase).",
        ],
      },
      {
        heading: "What this does not model",
        body: [
          "These are rules of thumb from small hobby robots, not a simulation. Soft edges, approach speed, and tyre tread all change the result. Find the real obstacles first: [walk the route](/articles/walk-the-route-before-the-robot) with a tape measure, and compare them with [the wheels you have](/articles/toy-car-wheels-on-a-robot).",
        ],
      },
    ],
    faq: [
      { q: "Can it climb higher with speed?", a: "A little, but a run-up turns a stuck robot into a flipped one. Slow and square-on is safer." },
      { q: "What is a good clearance for a field?", a: "At least as much as the tallest clump you expect. 30–40 mm keeps a small robot out of most grass tussocks." },
    ],
  },

  "wheel-encoder-odometry-calculator": {
    sections: [
      {
        heading: "From pulses to millimetres",
        body: [
          { list: ["**Ticks per wheel turn** = pulses per motor turn × edges counted × gear ratio.", "**Millimetres per tick** = π × wheel diameter ÷ ticks per wheel turn.", "**Ticks per second** = ticks per metre × speed in m/s: the interrupt rate the board must keep up with.", "**Drift** = distance × (diameter error + slip)."] },
          "Counting more edges raises the resolution for free, until the board cannot keep up. An Arduino Nano handles a few thousand interrupts a second per wheel comfortably.",
        ],
      },
      {
        heading: "Worked example: JGA25 motor on a 3.9 km drive",
        body: [
          "11 pulses, both edges counted, and a 1:34 gearbox give 748 ticks per turn of a 65 mm wheel, about 0.27 mm per tick. Resolution is not the problem. A 2 % error in the wheel diameter and 5 % slip on grass add up to about 270 m of uncertainty by the end of the crossing. That is why long routes use GPS and wheel counting together; [what the phone reports](/articles/what-the-phone-reports-each-second) shows the GPS side.",
        ],
      },
    ],
    faq: [
      { q: "What are edges?", a: "A pulse has a rising and a falling edge. Counting both doubles the ticks; reading both channels of a quadrature encoder doubles them again and also tells you the direction." },
      { q: "How do I measure the wheel diameter well?", a: "Roll the robot ten wheel turns on the floor in a straight line, measure the distance, and divide by 10π." },
    ],
  },

  "robot-latency-budget-calculator": {
    sections: [
      {
        heading: "Where the time goes",
        body: [
          "The [video delay calculator](/tools/video-delay-stopping-distance) treats the delay as one number. This one breaks it into stages, so you can see which to fix:",
          { list: ["**Picture leg:** camera frame, encoding on the phone, the network plus the player's jitter buffer, decoding and the screen.", "**You:** the time to notice and press stop.", "**Command leg:** the network back, Bluetooth from the phone to the board, and one pass of the Arduino loop and the driver."] },
          "The blind distance is the whole loop times the speed: how far the robot moves between something happening and the wheels stopping.",
        ],
      },
      {
        heading: "What to fix first",
        body: [
          "On LTE the network and its buffer usually dominate, and you cannot shorten them much. You can drive slower, and let the robot stop itself when commands stop arriving, as in [wheels stop when the call drops](/articles/wheels-stop-when-the-call-drops). Network figures are typical values, not a measurement of your link.",
        ],
      },
    ],
    faq: [
      { q: "Why is the network counted twice?", a: "The picture travels to you and the stop command travels back. Only the picture direction has a jitter buffer." },
      { q: "How do I measure my real delay?", a: "Film a stopwatch with the robot's camera, put the remote screen next to it, and photograph both. The difference is the picture leg." },
    ],
  },

  "linear-regulator-heat-calculator": {
    sections: [
      {
        heading: "Why linear regulators get hot",
        body: [
          "A linear regulator, like the AMS1117 on an Arduino Nano or a 7805, makes 5 V by burning the extra voltage as heat. The current in equals the current out.",
          { list: ["**Heat** = (input voltage − output voltage) × current.", "**Temperature** = air temperature + heat × the package's thermal resistance (°C per watt).", "**Step-down module**: input power = output power ÷ efficiency, so the pack supplies less current at a higher voltage."] },
          "Keep the regulator under about 100 °C. Most shut down near 125 °C, which on a robot means a reset mid-drive.",
        ],
      },
      {
        heading: "Worked example: a Nano on a 2S pack",
        body: [
          "A full 2S Li-ion pack is 8.4 V. At 150 mA the Nano's regulator burns 3.4 V × 0.15 A ≈ 0.5 W and reaches about 70 °C in 25 °C air. Fine. On a 3S pack at 12.6 V it would burn over 1 W and pass 100 °C. A step-down module would also take about a third less current from the pack. [Powering the robot safely](/articles/separate-battery-for-the-motors) has the wiring.",
        ],
      },
    ],
    faq: [
      { q: "Is the thermal resistance right for my board?", a: "It is a typical value. More copper on the board cools better; a closed printed body in the sun cools worse." },
      { q: "Then why use a linear regulator at all?", a: "It is quiet, cheap, and already on the board. At low current and a small voltage drop it is perfectly fine." },
    ],
  },

  "robot-battery-pack-builder": {
    sections: [
      {
        heading: "Series, parallel, and sag",
        body: [
          { list: ["**Series (S)** adds voltages: 2 × 3.6 V is 7.2 V.", "**Parallel (P)** adds capacity and the current the pack can give.", "**Internal resistance** of the pack = cell resistance × S ÷ P.", "**Voltage under load** = pack voltage − current × resistance."] },
          "A motor stall pulls several times the running current, so the voltage dips hardest exactly then. On a nearly empty pack that dip can fall under what the board or the driver accepts, and the robot resets.",
        ],
      },
      {
        heading: "Worked example: 2S 18650 with four TT motors",
        body: [
          "Two 18650 cells in series give 7.2 V and 2500 mAh, about 18 Wh, with about 0.1 Ω of resistance. Four TT motors stalling together pull roughly 6 A, which takes 0.6 V away. On a nearly empty pack at 6 V that leaves 5.4 V, under a Nano's comfortable minimum on VIN. Powering the board from its own supply avoids it: see [a separate battery for the motors](/articles/separate-battery-for-the-motors).",
        ],
      },
    ],
    faq: [
      { q: "Can I mix old and new cells?", a: "No. In series the weakest cell empties first and gets driven below its safe voltage. Use matched cells and a BMS for Li-ion." },
      { q: "Why do alkaline AAs struggle?", a: "Their internal resistance is high, so the voltage collapses under motor current. Rechargeable NiMH cells hold up far better." },
    ],
  },

  "3d-print-weight-and-cost-calculator": {
    sections: [
      {
        heading: "How the weight is estimated",
        body: [
          "A printed part is solid at its walls and top and bottom skins, and a pattern inside. The calculator splits the volume into those two parts:",
          { list: ["**Filled share** = shell share + (1 − shell share) × infill.", "**Weight** = volume × filled share × material density.", "**Filament length** = weight ÷ density ÷ the 1.75 mm cross-section (0.024 cm²).", "**Time** = weight ÷ your printer's grams per hour."] },
        ],
      },
      {
        heading: "Worked example: Kevin's body",
        body: [
          "120 cm³ of PLA at 20 % infill, with walls and skins taking 30 % of the volume, is 44 % plastic: about 65 g, €1.30, 22 m of filament, and five and a half hours on a 12 g/h printer. The slicer's own estimate is better once you have the file; this one is for comparing options before you design. More in [the printed body guide](/articles/3d-printed-body-for-a-phone-robot).",
        ],
      },
    ],
    faq: [
      { q: "What shell share should I use?", a: "Thin parts like brackets are mostly shell, 50–80 %. Chunky parts with three walls are 20–35 %." },
      { q: "Is more infill stronger?", a: "Up to a point. For most robot parts an extra wall adds more strength per gram than going from 20 % to 50 % infill." },
    ],
  },

  "solar-panel-robot-range-calculator": {
    sections: [
      {
        heading: "Sun in, kilometres out",
        body: [
          { list: ["**Energy a day** = panel watts × peak sun hours × system efficiency.", "**Energy per kilometre** = pack voltage × driving current ÷ speed.", "**Kilometres a day** = energy a day ÷ energy per kilometre."] },
          "Peak sun hours are rough monthly averages for a flat panel in western Slovakia, from under one in December to over five in summer. System efficiency covers the charger, the angle, dust, and dirt; 60 % is a fair figure for a small panel lying on a robot.",
        ],
      },
      {
        heading: "Worked example: a 6 W panel in May",
        body: [
          "A 6 W panel in May gets about 4.7 sun hours, so roughly 17 Wh a day after losses. Kevin-sized driving costs about 5 Wh per kilometre (7.4 V × 1.06 A ÷ 1.5 km/h). That pays for a little over 3 km a day: most of the crossing, on paper, but only while parked in the sun. In December the same panel gives under 1 km. [Point-to-point planning](/articles/point-to-point-for-a-robot) has the rest of the energy budget.",
        ],
      },
    ],
    faq: [
      { q: "Can it charge while driving?", a: "A little, but the panel tilts and shades itself, and a small charger cannot keep up with motor current. Plan to charge while parked." },
      { q: "Does it charge the phone too?", a: "Not in this calculator. The phone runs on its own battery; a second small panel or a power bank is simpler." },
    ],
  },
};
