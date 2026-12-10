import type { Article } from "./types.ts";

export const robotArticles: readonly Article[] = [
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "How much does it cost?",
        a: "With a phone you already own, the required parts (Nano, HM-10, two drivers, four gearmotors, wheels, pack, switch, fuse, chassis, mount, wires) come to roughly €60. The [parts list](/tools/phone-robot-parts-list) totals your own prices."
      },
      {
        q: "Do I need to know how to code?",
        a: "Not for the first robot. The Arduino sketch and the app exist; you upload one and install the other. Wiring and patience are the real skills."
      },
      {
        q: "How far can it go?",
        a: "As far as the mobile signal and the motor pack reach, at a walking pace. The [battery runtime calculator](/tools/robot-battery-runtime-calculator) estimates range for your parts."
      }
    ],
    replaces: [
      "what-is-a-mobile-robot",
      "it-does-not-drive-itself",
      "rc-car-vs-a-robot-you-can-see",
      "indoor-robot-and-outdoor-robot"
    ],
    slug: "mobile-robot-from-old-phone",
    cluster: "robot",
    title: "Build a mobile robot from an old Android phone: the complete overview",
    description: "How an old Android phone becomes a remote-controlled mobile robot: what it is, what the phone and the board each do, the build order, costs, and honest limits.",
    summary: [
      "The phone is the head: camera, microphone, speaker, GPS, LTE. A cheap board only drives motors.",
      "You drive from a browser anywhere; the robot is teleoperated, not self-driving.",
      "The required parts cost about €60 if the phone is free.",
      "Build order: air test, hallway, yard on Wi-Fi, driveway on a SIM, then a field."
    ],
    intro: [
      "You do not start with a single-board computer and a webcam and a USB sound card. The phone already settled those arguments. What it cannot do is push enough current to spin a gearmotor. That is the board's job.",
      "This is how Kevin the Rover is built, and the same recipe works for any old Android phone with Bluetooth. This overview explains the idea, the pieces, and the order to build in, then links to the detailed guide for each part.",
      {
        figure: "robot-architecture",
        caption: "Browser, phone, and motor board. The phone carries the call and the sensors; the Nano and two L9110S drivers turn four gearmotors."
      }
    ],
    sections: [
      {
        id: "what-a-mobile-robot-is",
        heading: "What a mobile robot is",
        body: [
          "Mobile means it changes rooms. A robot arm can be brilliant and still never leave the table. A mobile robot has a body that rolls, walks, or tracks, and a reason to be somewhere else in a minute.",
          "The small version is easy to picture. A camera that can be steered. Two motors. Something to tell those motors left, right, or stop. A person, or later a program, decides which. If a person decides, it is teleoperated. If the machine decides, it is autonomous. Most homemade ones are teleoperated for a long time, and that is not a failure.",
          "It is still a mobile robot if it cannot climb stairs and cannot mow a field cleanly. The category is about moving through space, not about being impressive. A vacuum is a mobile robot. A rover on a plank is one too."
        ]
      },
      {
        id: "why-an-old-phone-makes-a-good-robot-head",
        heading: "Why an old phone makes a good robot head",
        body: [
          "The phone runs the robot app. It signs in, shows a pairing code until you claim it, then waits for a call. When you connect from the browser, its camera and its microphone join the call. Your voice comes out of its speaker. Drive commands ride along in the same session.",
          "The board listens over Bluetooth. The first one in this project is an Arduino Nano and an HM-10 style module, talking plain text: drive, stop, and a battery reading. The phone does not trust the board to be clever. It sends stop if it has not heard a fresh drive command.",
          "The body can be a plank. Two driven wheels and a caster are enough to steer. Bolt the phone where it can see forward and where the camera will not point at the sky. Strap the battery for the motors somewhere the phone's cable cannot reach it.",
          "An old phone means Android 8 or newer for this app (see [which phones work](/articles/which-old-phones-are-new-enough)), a battery that still holds a charge, and a camera that is not shattered. It does not mean the newest model. Newer is not the point."
        ]
      },
      {
        id: "kevins-build-at-a-glance",
        heading: "Kevin's build at a glance",
        body: [
          {
            table: {
              head: [
                "Part",
                "Kevin",
                "Guide"
              ],
              rows: [
                [
                  "Head",
                  "Old Android phone, two cameras, SIM",
                  "[Which phones work](/articles/which-old-phones-are-new-enough)"
                ],
                [
                  "Motor board",
                  "Arduino Nano (ATmega328P) + HM-10 Bluetooth LE",
                  "[Nano motor board](/articles/arduino-nano-motor-board)"
                ],
                [
                  "Motor drivers",
                  "Two L9110S modules, four channels",
                  "[Nano motor board](/articles/arduino-nano-motor-board)"
                ],
                [
                  "Motors and wheels",
                  "Four small gearmotors, toy car wheels",
                  "[Wheels and motors](/articles/toy-car-wheels-on-a-robot)"
                ],
                [
                  "Body",
                  "3D-printed, a bit wobbly",
                  "[Robot body](/articles/3d-printed-body-for-a-phone-robot)"
                ],
                [
                  "Power",
                  "Separate motor pack; phone on its own battery",
                  "[Powering it safely](/articles/separate-battery-for-the-motors)"
                ],
                [
                  "Steering",
                  "Skid steer, like a tank",
                  "[How it turns](/articles/teach-a-skid-steer-robot-to-turn)"
                ]
              ]
            }
          }
        ]
      },
      {
        id: "teleoperated-not-self-driving",
        heading: "Teleoperated, not self-driving",
        body: [
          "Self-driving is the search. The honest product is a remote camera with wheels. You see the picture, you move the stick, the motors follow until the link or the watchdog says no. Nothing in the phone plots a path through a field and takes it.",
          "A bump may change the face. It will not reverse you around a chair. GPS may draw a dot. It will not steer. Those are the sensors people hope are an autopilot. They are instruments, and incomplete ones.",
          "Letting go is safe on purpose. A robot that continued the last command while you answered the door would be a different, worse machine. This one coasts. Coasting on a hill is a [known hazard](/articles/wheels-stop-when-the-call-drops), not a feature.",
          "If you want autonomy, you want a different project. Say so before you bolt on a camera and call it done."
        ]
      },
      {
        id: "a-remote-control-car-or-a-robot-you-see-from",
        heading: "A remote-control car, or a robot you see from",
        body: [
          "Hobby radios are wonderful inside a field you are standing in. They are line-of-sight, low delay, and they stop being a link when a hill sits between you and the car. They also do not carry a picture back unless you add a separate video sender.",
          "This robot puts the picture, the sound, and the commands on one call from the phone. You can be in another town. The cost is delay, and the cost of a bad link is a stop rather than a last-known throttle.",
          "You can still think of the body as a slow car. Two wheels, a pack, a plank. The difference is the head. A phone is a worse speed controller than a hobby receiver and a better set of eyes.",
          "Do not expect car speed. Geared motors and a phone strapped on top are a walking pace or a jogging pace, and jogging pace on a late picture is too fast. The trip is 3.9 km, not a lap time.",
          "If you only want to chase the car across a park while you watch it with your eyes, buy a radio car. If you want to see what it sees after the hedge, you want the phone."
        ]
      },
      {
        id: "indoor-body-or-outdoor-body",
        heading: "Indoor body or outdoor body",
        body: [
          "An indoor body can be light, with small wheels and no thought of rain. It will high-center on the first tuft outdoors. An outdoor body wants larger wheels, more ground clearance, and a deck that sheds a puddle instead of filling with one.",
          "The phone is unhappy in rain either way. It is not a sealed action camera. A plastic box with a clear front and a vent is a workshop project, not a promise. Heat inside that box is as dangerous as the rain outside it.",
          "Indoors, Wi-Fi and a short delay make driving feel fair. Outdoors, the SIM and the bumps make it feel late and physical. Practice indoors until stop and turn are boring. Then change the wheels, not the software, and try the path.",
          "Doorways teach width. If the plank plus the wheels does not fit through your door, you will discover that on the way out, which is the better time. Measure before the field."
        ]
      },
      {
        id: "the-build-order",
        heading: "The build order",
        body: [
          {
            list: [
              "Run the phone as a [parked camera](/articles/old-android-phone-security-camera) to learn pairing, the picture, and talk.",
              "Wire the [motor board](/articles/arduino-nano-motor-board) and [power](/articles/separate-battery-for-the-motors) with a fuse and a switch.",
              "Do the [air test](/articles/wheels-stop-when-the-call-drops): wheels off the ground, prove that every kind of stop stops.",
              "Drive a [hallway](/articles/hallway-first-then-the-yard) at a crawl, then a closed room. Learn to [steer through the delay](/articles/drive-a-robot-from-a-browser).",
              "Take it to the yard on Wi-Fi, then the driveway on the SIM.",
              "Then a field you can walk out of. Then, maybe, [the next village](/articles/point-to-point-for-a-robot)."
            ],
            ordered: true
          },
          "Want numbers first? [Build your own Kevin](/tools/build-your-own-kevin) picks motors, wheels, a pack, and a driver and shows speed, range, and cost.",
          {
            callout: "Kevin went phone → website → app with a camera → printed body → first metres. Episode 4 was the first drive: the upload went to the wrong port, then the motor pack was flat, then he moved, very slowly. Turning is next.",
            label: "From Kevin's build"
          }
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Can I use an ESP32 instead of a Nano and HM-10?",
        a: "The phone already understands the Nordic UART Bluetooth profile an ESP32 can offer, but the project's sketch is for the Nano. An ESP32 board would need its own firmware speaking the same D, S, and B lines."
      },
      {
        q: "Can I use an L298N driver?",
        a: "It works with changes to the sketch, but it wastes about 2 V as heat. Kevin's sketch is written for two L9110S modules."
      }
    ],
    replaces: [
      "smallest-phone-robot-body"
    ],
    slug: "cheap-phone-robot-parts",
    cluster: "robot",
    title: "Parts list for a cheap phone robot, with Kevin's actual parts and prices",
    description: "Every part a phone-brained robot needs, what Kevin uses, rough euro prices, and what to skip. Nano, HM-10, L9110S, gearmotors, wheels, pack, fuse, switch, chassis.",
    summary: [
      "The phone replaces the camera, computer, and modem a robot kit would sell you.",
      "You buy motion and power: gearmotors, drivers, wheels, a motor pack, a fuse, a switch.",
      "Required parts total about €60; a power bank and a data SIM are optional extras.",
      "A plank and zip ties are a valid first chassis."
    ],
    intro: [
      "Skip the kit that bundles a camera, a computer, and an app you do not control. The phone replaces that bundle. What you buy is motion: motors with gearboxes, a driver that can take a battery the phone must not touch, and wheels that fit the motors."
    ],
    sections: [
      {
        id: "the-full-list",
        heading: "The full list",
        body: [
          {
            table: {
              caption: "Prices are rough euro estimates for common online shops. Required parts total about €60.",
              head: [
                "Part",
                "Qty",
                "Rough price",
                "Notes"
              ],
              rows: [
                [
                  "Old Android phone (8+)",
                  "1",
                  "€0",
                  "The one in the drawer"
                ],
                [
                  "Arduino Nano (clone)",
                  "1",
                  "€6",
                  "CH340 clones need a USB driver"
                ],
                [
                  "HM-10 Bluetooth LE module",
                  "1",
                  "€5",
                  "Must be set to 9600 baud"
                ],
                [
                  "L9110S motor driver",
                  "2",
                  "€2 each",
                  "One board per side for four motors"
                ],
                [
                  "Gearmotor (TT 1:48)",
                  "4",
                  "€2.50 each",
                  "Two is enough with a caster"
                ],
                [
                  "Wheels",
                  "4",
                  "€1.50 each",
                  "Toy car wheels are free"
                ],
                [
                  "Motor battery pack",
                  "1",
                  "€12",
                  "Separate from the phone, e.g. 2S Li-ion"
                ],
                [
                  "Switch for the motor pack",
                  "1",
                  "€1",
                  "Somewhere you can reach"
                ],
                [
                  "Inline fuse and holder",
                  "1",
                  "€3",
                  "Close to the pack's positive terminal"
                ],
                [
                  "Chassis",
                  "1",
                  "€5",
                  "A plank works. Kevin's is printed"
                ],
                [
                  "Phone mount or strap",
                  "1",
                  "€4",
                  "Firm, with air around the phone"
                ],
                [
                  "Wires, zip ties, screws",
                  "1",
                  "€5",
                  "Motor wires thicker than jumpers"
                ],
                [
                  "Resistors 1k, 2k, 10k, 30k",
                  "—",
                  "€1",
                  "Logic divider and battery divider (optional)"
                ],
                [
                  "USB power bank for the phone",
                  "1",
                  "€15",
                  "For long drives (optional)"
                ],
                [
                  "Data SIM",
                  "1",
                  "€5",
                  "Only when you leave the Wi-Fi (optional)"
                ]
              ]
            }
          },
          "Tick, change quantities, and print your own version with the [parts list and cost tool](/tools/phone-robot-parts-list)."
        ]
      },
      {
        id: "why-each-part-is-there",
        heading: "Why each part is there",
        body: [
          "The brain of the motors, not of the robot, is an Arduino Nano and an HM-10 style Bluetooth module in the first build. The Nano reads two numbers and a stop, and it pulses the driver. The phone never wires straight to the motors.",
          "Two driven wheels and one caster, or two driven wheels and a skid, will steer. A plank, a plastic box, or a short chassis from a toy is the frame. Strap the phone so a bump cannot eject it. Strap the motor battery low, so the robot is not top heavy.",
          "Cables are parts. A charge cable for the phone that can flex, a switch for the motor battery, and a fuse if you are using a pack that can dump a lot of current. The fuse is the cheap part you will wish you had.",
          "Nothing in that list is a cloud subscription. The ongoing cost is the phone's SIM, if you leave Wi-Fi, and electricity."
        ]
      },
      {
        id: "the-smallest-body-that-works",
        heading: "The smallest body that works",
        body: [
          "A plank is not an aesthetic. It is a flat place to bolt things where you can see every wire. Paint it or do not. The phone straps to one end, the battery sits low, the motors clamp to the sides or the underside.",
          "Two driven wheels need a third point on the ground. A caster, a skid, or a furniture glide. Four driven wheels also work, as Kevin's do, but they have to skid sideways to turn, which costs power. Two plus a caster is the easier start.",
          "The phone must survive a curb. A strap and a bit of foam beat a 3D-printed cage you have not made yet. Kevin did get a printed body in episode 3. It wobbles, and [the body guide](/articles/3d-printed-body-for-a-phone-robot) says what that taught. Leave the camera clear. Leave the speaker and the mic uncovered. Leave air around a charging phone.",
          "The motor battery is not the phone battery. Different voltage, different connector, switched, and fused. The grounds of the Nano and the driver meet. The phone does not share that pack.",
          "If it rolls in a straight line across the garage, the body is done enough. Decorations after that are for you, not for the trip."
        ]
      },
      {
        id: "what-to-skip",
        heading: "What to skip",
        body: [
          {
            list: [
              "Robot kits that bundle a camera board, a computer, and their own app. The phone already does that.",
              "A separate GPS module. The phone has one.",
              "Wi-Fi camera modules. The phone's camera is better and already in the call.",
              "A 3D printer, at first. See [you do not need a printer](/articles/3d-printed-body-for-a-phone-robot#you-do-not-need-a-3d-printer).",
              "Big motors before you have a fuse, a switch, and a working stop."
            ]
          }
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "What filament should I print in?",
        a: "PLA is fine indoors. For summer outdoors, PETG or ASA keep their shape in the sun better."
      },
      {
        q: "How big should the body be?",
        a: "Narrow enough to fit through your doors with wheels on, wide enough that it does not tip when one wheel drops into a rut. Measure the doorway first."
      }
    ],
    replaces: [
      "you-do-not-need-a-printer",
      "a-heavy-robot-tips",
      "a-caster-keeps-the-third-corner-up",
      "keep-the-phone-antenna-clear",
      "the-charge-cable-will-snag"
    ],
    slug: "3d-printed-body-for-a-phone-robot",
    cluster: "robot",
    title: "A body for a phone robot: 3D-printed or plank, casters, tipping, and the phone mount",
    description: "How to build the body of a phone robot: printed or plank, where the caster goes, how to keep it from tipping, mounting the phone, and why metal kills the signal.",
    summary: [
      "A plank is a valid body. A printer is a convenience, not a requirement.",
      "Print load-bearing parts thick; PLA softens in summer sun.",
      "Battery low, phone only as high as the lens needs, wheels outside the deck.",
      "No metal over the phone's antenna; clip the charge cable so it never snags."
    ],
    intro: [
      "The body has three jobs: hold the phone still so the picture is usable, keep the robot upright on uneven ground, and leave room to change parts. Here is what Kevin's printed body taught, and how to get the same result with a plank."
    ],
    sections: [
      {
        id: "what-a-printed-body-taught",
        heading: "What a printed body taught",
        body: [
          "A plank is the cheapest honest body. A printed chassis is the next step, not a requirement. Kevin got one in episode 3, and the first thing it taught was that printed does not mean stiff. Thin walls flex. The phone nods on every bump, and the picture nods with it.",
          "Print the parts that carry load thicker than the slicer suggests. The motor mounts and the phone cradle take the shocks. Decorative panels can stay thin. If a part wobbles in your hand, it will wobble more on the floor.",
          "Leave room for change. The first wheels will not be the last, the motor board will move, and the battery will get bigger. Screw holes and slots beat glue. A body you cannot open is a body you will reprint.",
          "Keep the phone's camera clear, its speaker and microphone uncovered, and air around it while it charges. A neat printed box that seals the phone in will cook it.",
          "PLA softens in a hot car and in full summer sun. For the field, either print in a tougher material later or accept that the printed body is the indoor body. Kevin's is, for now."
        ]
      },
      {
        id: "you-do-not-need-a-3d-printer",
        heading: "You do not need a 3D printer",
        body: [
          "The smallest body is already a phone, a board, a plank, and two motors. A saw, a drill, and zip ties have built worse robots than this. A toy chassis from a discarded car is a valid frame if you remove its old radio so two drivers do not fight.",
          "Printed parts are nice for a camera mast and a caster fork. They are also brittle in the sun and slow to replace when they snap in a ditch. Wood and a bit of aluminum angle survive a stupid mistake better. Use what you can repair in the kitchen.",
          "Do not wait for a printer to start the air test. The air test is how you learn stop. A perfect bracket with an untested stop is the wrong order. Hallway first, prettier mounts after the wheels quit on command.",
          "If you already print, print the caster mount and the cable clips. Do not print a reason to delay the fuse, the switch, and the first slow drive."
        ]
      },
      {
        id: "a-heavy-top-tips-the-robot",
        heading: "A heavy top tips the robot",
        body: [
          {
            figure: "tipping",
            caption: "Keep the centre of mass low and inside a wide stance. A tall mast with the battery up high tips on the first rut; the same parts with the pack on the floor of the deck stay upright."
          },
          "The phone wants a view. The battery wants the floor. Those are different heights. If you stack both at the top to 'get a better picture,' the robot will roll onto its side the first time one wheel drops into a rut.",
          "Width helps. Wheels outside the deck, not under it, resist a tip. A narrow toy chassis with a phone strapped on top is a pendulum. Add a lower pack or a wider stance before you add speed.",
          "The camera can sit a bit above the deck on a short mast. Keep the mast short. You can lose a horizon and still be upright. You cannot drive a robot that is lying on its speaker.",
          "Test the tip on purpose, slowly, by lifting one wheel on a board while someone stands to catch it. If a small lift throws it, the field will throw it.",
          "After a tip, check the phone, the antenna, and whether a wheel now rubs. Then fix the weight before the next run. Do not call it bad luck."
        ]
      },
      {
        id: "a-caster-keeps-the-third-corner-up",
        heading: "A caster keeps the third corner up",
        body: [
          "Differential drive only powers two wheels. The rest of the plank has to touch the world somehow. A caster at the front or the back makes a triangle. The triangle is what keeps the phone level. A plank with two wheels and a dragging corner will turn whenever the corner grabs.",
          "A ball caster is fine on a hard floor and sticky on carpet and gravel. A small wheel caster rolls better outside and shimmies if the fork is loose. Tighten it. A shimmy looks like a software oscillation. It is a loose fork.",
          "Put the caster where a bump will not lever the driven wheels off the ground. If a curb lifts the caster and both motors are still down, you are fine. If a curb lifts a driven wheel, you have lost that side and you will spin. A doorsill is the indoor version.",
          "Height matters. A caster shorter than the driven wheels makes the deck plow. A caster taller makes the phone lean and the camera look at the sky or the floor. Match them on the surface you will actually use, not on the workbench only.",
          "Nothing in the sketch knows the caster exists. It will not correct for one. If the robot pulls to one side on a smooth floor, look at the caster before you look at the code.",
          "Kevin has no caster: four driven wheels, two per side. That trades easy turning for grip on all four corners; [how a skid-steer robot turns](/articles/teach-a-skid-steer-robot-to-turn) explains the cost."
        ]
      },
      {
        id: "mounting-the-phone",
        heading: "Mounting the phone",
        body: [
          {
            list: [
              "Clamp the phone by its edges. Do not cover the lens, the speaker, or the microphone hole.",
              "Leave air around it, especially if it charges while driving.",
              "Tilt the lens down so the bottom of the frame is ground a metre or two ahead (more in [driving remotely](/articles/drive-a-robot-from-a-browser#aim-the-camera-at-the-ground-ahead)).",
              "A thin foam pad cuts vibration. Too much foam lets the phone nod."
            ]
          }
        ]
      },
      {
        id: "keep-the-antenna-clear",
        heading: "Keep the antenna clear",
        body: [
          "The pretty idea is a phone flush inside a metal chassis. Radios hate that. The antenna is usually along the edge or the back, and a plate across it turns the robot into a mute box that still thinks it should drive.",
          "Plastic, wood, and a strap are fine. A millimeter of steel between the phone and the sky is not. If you add a cover for rain later, test signal inside it before you care about waterproofing. Many 'clear' plastics are fine. Metal mesh is not.",
          "Hold the finished body at the height it will actually ride, and check the network there. Your pocket, standing up, is a kinder radio than a deck in a ditch.",
          "If the call is worse after you 'finished' the mount, undo the metal before you chase settings."
        ]
      },
      {
        id: "the-charge-cable-will-snag",
        heading: "The charge cable will snag",
        body: [
          "The phone needs its own power if the trip is long. That cable is now a moving part. A loop that hangs below the deck becomes a tow rope around a weed, and then the phone unplugs, or the robot circles the weed.",
          "Clip the cable along the deck. Leave a small service loop at the phone so a bump does not yank the port. Strain on a USB socket is how ports die weeks later and look like a software fault.",
          "Do not run it near a wheel or a track. Do not let it rest on the motor driver, which gets hot. Do not share the motor pack by 'just this once' splicing into the phone. That once is how phones burn.",
          "A short, thick cable beats a long thin one that flops. If you need length, you need a better mount for the pack, closer to the phone.",
          "Before every run, look at the cable the way you look at shoelaces. It is that kind of check."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Why is my robot so slow?",
        a: "Usually a low speed limit, a tired pack, or small wheels, in that order. See [troubleshooting](/articles/phone-robot-troubleshooting#it-moves-very-slowly)."
      },
      {
        q: "Can I just use faster motors?",
        a: "Faster motors with less gearing look good on a table and stall in grass. Change wheel size in steps instead, and keep the gearing."
      }
    ],
    replaces: [
      "wheels-that-are-too-small",
      "use-geared-motors-on-purpose",
      "tracks-or-wheels"
    ],
    slug: "toy-car-wheels-on-a-robot",
    cluster: "robot",
    title: "Wheels and motors for a small robot: toy wheels, wheel size, gearmotors, or tracks",
    description: "Toy car wheels, bigger rubber wheels, or tracks? How wheel diameter sets speed and what it can climb, why geared motors matter, and when tracks are worth it.",
    summary: [
      "Speed = wheel circumference × wheel rpm. Bigger wheels go faster on the same motor.",
      "A wheel can roll over things up to roughly a third of its diameter; smaller wheels plow.",
      "Geared motors trade speed for push. Grass needs push.",
      "Tracks grip grass but scrub, eat power, and stall on stones. Bigger wheels first."
    ],
    intro: [
      "Most first robots are slow on the floor and stuck on the lawn, and both have the same cause: wheels and motors chosen because they came in the box. This page explains the two numbers that matter, diameter and gear reduction, using Kevin's toy car wheels as the starting point."
    ],
    sections: [
      {
        id: "speed-comes-from-wheel-size",
        heading: "Speed comes from wheel size",
        body: [
          "One turn of the wheel moves the robot one circumference: π × diameter. A 45 mm toy wheel moves 14 cm per turn; a 65 mm wheel moves 20 cm; a 130 mm off-road wheel moves 41 cm. At the same motor speed, the big wheel is almost three times faster.",
          {
            table: {
              caption: "A TT gearmotor is rated about 200 rpm without load; 140 rpm assumes 70 % of that on the ground. Pure driving time, no stops.",
              head: [
                "Wheel",
                "Distance per turn",
                "Speed at 140 rpm (TT motor under load)",
                "3.9 km takes"
              ],
              rows: [
                [
                  "45 mm toy car wheel",
                  "14 cm",
                  "1.2 km/h",
                  "about 3 h 20 min"
                ],
                [
                  "65 mm TT wheel",
                  "20 cm",
                  "1.7 km/h",
                  "about 2 h 15 min"
                ],
                [
                  "85 mm rubber wheel",
                  "27 cm",
                  "2.2 km/h",
                  "about 1 h 45 min"
                ],
                [
                  "130 mm off-road wheel",
                  "41 cm",
                  "3.4 km/h",
                  "about 1 h 10 min"
                ]
              ]
            }
          },
          "Try your own numbers in the [speed from wheel size calculator](/tools/robot-speed-from-wheel-size)."
        ]
      },
      {
        id: "toy-car-wheels-a-fine-indoor-start",
        heading: "Toy car wheels: a fine indoor start",
        body: [
          "Kevin's first wheels came off a toy car. That is a fine start. They are light, they are round, and you already own them. Indoors, on a flat floor, they roll well enough to prove the motors, the board, and stop.",
          "Small wheels mean slow travel at the same motor speed. Each turn of the gearbox moves the robot only as far as the wheel's circumference. If your robot feels painfully slow, the wheel diameter is part of the answer before you touch the code.",
          "Hard plastic tyres slip. On a smooth floor they spin on a quick start, and on a rug they bounce. A band of rubber or a strip of bicycle tube around each wheel gives grip for almost nothing.",
          "The fit to the motor shaft is the weak point. Toy hubs are made for a toy axle, not a D-shaft. A loose wheel wobbles, then walks off the shaft. Glue, a set screw, or a printed adapter keeps it on.",
          "Outdoors the next rule holds: a wheel smaller than the grass cannot roll over it. Toy wheels are the indoor chapter. Bigger ones come before the yard."
        ]
      },
      {
        id: "wheels-that-are-too-small-become-plows",
        heading: "Wheels that are too small become plows",
        body: [
          {
            figure: "wheel-size",
            caption: "A wheel climbs an obstacle up to roughly a third of its diameter. Below that size, it pushes into the tuft or the sill instead of rolling over it."
          },
          "People buy the motors and take whatever wheels were tied to the box. Those wheels are often fine on tile and useless in a lawn. If the blade of grass is taller than the radius, you are asking the motor to cut hay.",
          "Larger diameter raises the deck if you do not plan for it, and a higher deck tips more easily. Wider stance, battery low, phone only as high as the lens needs. See [keeping the body upright](/articles/3d-printed-body-for-a-phone-robot#a-heavy-top-tips-the-robot).",
          "Soft balloon tires help on gravel and puncture. Hard plastic helps on a floor and chatters outside. Match the tire to the place you will actually drive, then test a hundred metres, not a spin on the carpet.",
          "Measure the sill, the curb, and the tuft you care about. If the wheel cannot crest it at a crawl, the robot will not crest it at speed. It will hit it harder."
        ]
      },
      {
        id: "use-geared-motors-on-purpose",
        heading: "Use geared motors on purpose",
        body: [
          "Toy motors are wound for speed. On a tiny wheel they look lively on a table and die in grass, or they snap the phone's picture into a blur. The number 100 in a drive command is only 'as hard as this motor controller will go.' It does not add torque the gearbox forgot.",
          "Gear reduction trades speed for push. A walking pace you can stop is the goal. A jogging pace on a late picture is how the hallway practice becomes a dent. The speed limit in the browser can calm a hot motor. It cannot make a weak motor strong.",
          "Heat in the gearbox after a minute of stall means the stall is too long or the motor is too small. Let go. The watchdog coasts. A coasted stall is still a stall if you immediately hold the stick again. Back up, or pick a larger gearmotor, or a lighter plank.",
          "Match the two sides. One new motor and one tired motor is a robot that circles on every 'straight.' Feel them with the wheels in the air before you blame the mixer.",
          "You do not need a particular brand. You need two motors that still turn under the weight of your plank, at a speed you can watch without flinching."
        ]
      },
      {
        id: "tracks-or-wheels",
        heading: "Tracks or wheels",
        body: [
          "Two driven wheels and a caster are easy to wire, because each motor is one side and the sketch already speaks that language. Tracks are the same two motors if each track is one side. The protocol does not change. The hardware does.",
          "Tracks grip grass better and turn worse on hard ground. They scrub, they eat power, and a stone in the tread stops a side. Then the robot circles, which looks like a software bug and is a pebble.",
          "Weight goes up. The motor pack works harder. The phone sits higher unless you plan the deck. Higher means easier to tip on a camber. Wheels with a bit of diameter often beat tiny tracks for a first field.",
          "If you already own a tracked toy chassis, you can bolt the Nano and the phone to it, as long as each side is one motor and you can remove the toy's own radio so two drivers do not fight.",
          "Pick wheels for the hallway and the first kilometre. Change the running gear when the surface asks, not when a photo of tracks looks more serious."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Why SoftwareSerial instead of the hardware serial pins?",
        a: "D0 and D1 are the USB serial line used for uploads. A module on those pins fights the upload and makes a healthy board look dead."
      },
      {
        q: "Why is there no B line in mission control?",
        a: "The battery report is off until the divider is fitted. Set BATTERY_DIVIDER_FITTED to 1 in the sketch once the 30k/10k divider is soldered; a floating A0 reads nonsense."
      },
      {
        q: "Can the phone connect to an HM-10 clone?",
        a: "Yes: HM-10, AT-09, BT05, and other modules exposing the FFE0/FFE1 serial service, plus the Nordic UART profile."
      }
    ],
    replaces: [
      "bluetooth-from-phone-to-motors",
      "the-hm10-must-be-at-9600",
      "bluetooth-names-the-phone-looks-for",
      "the-nano-can-be-replaced",
      "remove-the-motor-driver-jumpers"
    ],
    slug: "arduino-nano-motor-board",
    cluster: "robot",
    title: "Arduino Nano + HM-10 + L9110S: wiring the motor board for a phone robot",
    description: "Kevin's motor board pin by pin: an Arduino Nano, an HM-10 Bluetooth LE module at 9600 baud, and two L9110S drivers for four motors. Protocol, wiring, and pitfalls.",
    summary: [
      "The phone sends `D left right` (each -100…100) and `S`; the board can answer `B millivolts`.",
      "HM-10 on D2/D4 via SoftwareSerial at 9600 baud; D0/D1 stay free for USB uploads.",
      "Two L9110S modules, four channels: left motors on D5/D6 and D3/D7, right on D9/D10 and D11/D8.",
      "No command for 400 ms and the motors coast."
    ],
    intro: [
      "The motor board is the only part of Kevin that touches the motors, and it is deliberately dumb: it applies the last valid command or lets the wheels coast. This page is the wiring and the protocol, matching the sketch in the project repository (`firmware/arduino-hm10`).",
      {
        figure: "motor-board-wiring",
        caption: "The Nano reads the HM-10 on D2 (from the module's TX) and writes to it on D4 through a 1k/2k divider. Each L9110S drives one side; the motor pack feeds the drivers directly."
      }
    ],
    sections: [
      {
        id: "the-protocol-in-three-lines",
        heading: "The protocol in three lines",
        body: [
          {
            table: {
              caption: "ASCII lines ending in a newline, at most 20 bytes. The phone writes about 20 times a second while you drive.",
              head: [
                "Line",
                "Direction",
                "Meaning",
                "Example"
              ],
              rows: [
                [
                  "D <l> <r>",
                  "Phone → board",
                  "Drive: left and right from -100 to 100",
                  "D 60 -60 (spin right)"
                ],
                [
                  "S",
                  "Phone → board",
                  "Stop: both sides to zero",
                  "S"
                ],
                [
                  "B <mV>",
                  "Board → phone, 1 Hz",
                  "Motor pack voltage in millivolts",
                  "B 7600"
                ]
              ]
            }
          },
          "The 400 millisecond watchdog is the Nano's own opinion. Even if the phone locks up mid-sentence, the wheels do not keep the last speed. They coast. Coast is not a brake on a hill. Do not point it down a slope and trust the watchdog."
        ]
      },
      {
        id: "pin-map",
        heading: "Pin map",
        body: [
          {
            table: {
              caption: "From the project's setup guide. Every motor's first pin is a PWM pin; the second only switches.",
              head: [
                "Nano pin",
                "Connects to",
                "Role"
              ],
              rows: [
                [
                  "D2",
                  "HM-10 TX",
                  "Bluetooth serial in (3.3 V logic is fine)"
                ],
                [
                  "D4",
                  "HM-10 RX via 1k / 2k divider",
                  "Bluetooth serial out, divided to 3.3 V"
                ],
                [
                  "D5, D6",
                  "L9110S #1 A-IA, A-IB",
                  "Left front motor"
                ],
                [
                  "D3, D7",
                  "L9110S #1 B-IA, B-IB",
                  "Left rear motor"
                ],
                [
                  "D9, D10",
                  "L9110S #2 A-IA, A-IB",
                  "Right front motor"
                ],
                [
                  "D11, D8",
                  "L9110S #2 B-IA, B-IB",
                  "Right rear motor"
                ],
                [
                  "A0",
                  "Pack divider midpoint (30k to pack, 10k to GND)",
                  "Motor pack voltage, safe to about 16 V"
                ],
                [
                  "GND",
                  "HM-10 GND and both L9110S GND",
                  "Common ground"
                ]
              ]
            }
          },
          "Forward is IA = PWM, IB = LOW. Reverse holds IB HIGH and inverts the PWM on IA, which is why the rear motors on plain digital pins D7 and D8 still reverse smoothly. Both motors on a side always get the same speed. If one wheel runs backward, swap its two motor wires at the driver.",
          "Power the L9110S modules from the motor pack (they accept 2.5–12 V), never from the Nano's 5 V pin. On a single 3.7 V cell, run the Nano from a 5 V USB converter."
        ]
      },
      {
        id: "the-hm-10-has-to-be-at-9600-baud",
        heading: "The HM-10 has to be at 9600 baud",
        body: [
          "Clones leave the factory at different baud rates. The Nano sketch assumes 9600 and a transparent serial link. It will not discover the module, and it will not switch it. If the phone connects and the motors never move, the baud is a prime suspect, ahead of a clever theory about the browser.",
          "Garbage in a serial monitor, or a module that pairs and then sits mute, is the symptom. Fix the module from a USB serial adapter, set it to 9600, and put it back on the Nano. Do not add an AT command sequence to the motor sketch. The sketch's job is D and S, and a half-entered AT mode is how those letters get eaten.",
          "The names the phone looks for are a different problem. A module at the wrong baud can still advertise a name and still fail to carry a sentence. Pairing is not proof of 9600.",
          "After you change it, wheels in the air, one gentle command, then stop. If the wheels twitch once and then ignore you, you are still on the wrong speed or the wrong wires. The module's TX goes straight to D2. The Nano's D4 goes to the module's RX through the 1k/2k divider, because the module's RX is not 5 volt tolerant.",
          "Write the baud on a sticker on the module. The next you, in a month, will not remember."
        ]
      },
      {
        id: "how-the-phone-finds-the-board",
        heading: "How the phone finds the board",
        body: [
          "A cable from the phone to the Nano would tether the head to the body and would also be a tempting path for motor noise into the phone. Bluetooth keeps that wire out. The phone scans, connects, and writes one command at a time, always the latest command, never a queue of stale ones.",
          "HM-10 clones ship under a lot of silkscreens and one habit: a serial link at 9600, advertised as a simple Bluetooth serial port. The phone filters scans by the service id those modules use, then falls back to names it has met in the wild: HMSoft, BT05, MLT-BT05, JDY, and Kevin.",
          "Transparent mode means bytes in one side come out the other. AT mode means the module eats the bytes as configuration. The motor sketch never sends AT. If you put the module in AT mode with a USB adaptor, put it back before you blame the Nano.",
          "After the first connection the phone remembers that board and only reconnects to it, so two robots side by side never take each other's board. Mission control can release a board or pick a different one. You do not re-pick the module every boot unless it disappeared.",
          "Range is a few rooms, not the distance to the next village. The phone is on the robot. The operator is on the internet. Bluetooth only has to cross the plank."
        ]
      },
      {
        id: "uploading-the-sketch",
        heading: "Uploading the sketch",
        body: [
          "Cheap Nano boards often need the old bootloader option in the IDE. If the upload fails, that is the first thing to switch, not the sketch.",
          "The sketch prints a hello line and every change in motor output on the USB serial monitor at 115200 baud. Use it while the wheels are in the air. Upload problems have their own section in [troubleshooting](/articles/phone-robot-troubleshooting#the-upload-went-to-the-wrong-port)."
        ]
      },
      {
        id: "using-a-different-driver-l298n-tb6612",
        heading: "Using a different driver (L298N, TB6612)",
        body: [
          "The sketch is written for L9110S modules, where each motor channel takes two pins and speed comes from PWM on the first. Other drivers work, but the sketch needs editing to match:",
          {
            list: [
              "**L298N:** pull the ENA and ENB jumpers and drive the enable pins with PWM; otherwise every non-zero command is full speed and a stop that only drops PWM never reaches the motors. Expect about 2 V lost as heat.",
              "**TB6612FNG:** cooler and more efficient, with a standby pin that must be held high to run.",
              "Whatever you choose, do the [air test](/articles/wheels-stop-when-the-call-drops#test-stop-with-the-wheels-in-the-air) again afterwards."
            ]
          },
          "The [driver, fuse, and wire picker](/tools/motor-driver-fuse-and-wire-picker) checks a driver against your motors and pack."
        ]
      },
      {
        id: "replacing-a-dead-nano",
        heading: "Replacing a dead Nano",
        body: [
          "The phone is the identity. The Nano does not sign in. If the board fries, the face on the phone will look scared because Bluetooth went quiet, and the wheels should already be stopped because nothing is sending them a fresh sentence. That is a safe failure. It is also a stopped robot.",
          "Move the wires to a new Nano one pin at a time, from the sketch's constants, not from memory. Flash the same sketch. If you had changed pins, change the constants to match. ",
          "Do not power the new board from the motor pack until the divider and the supply are the ones you meant. A replacement is how people 'just this once' touch 12 volts to a pin. Air test with wheels up, then a hallway, then anywhere else.",
          "The account does not need a new pairing code for a new Nano. It needs one if you wiped the phone. Replace the part that actually died."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Can I power the phone from the motor pack through a USB buck converter?",
        a: "Technically yes; practically it ties the phone to every motor stall and brownout. Use a separate USB power bank."
      },
      {
        q: "What pack should I use?",
        a: "A 2S Li-ion (two 18650 cells, 7.4 V nominal, 8.4 V full) suits TT motors and L9110S drivers. Use a protected pack and a proper charger."
      },
      {
        q: "How long will the pack last?",
        a: "Capacity × 0.8 ÷ total current. A 2500 mAh pack feeding about 1.06 A lasts close to two hours of driving. Try the [battery runtime calculator](/tools/robot-battery-runtime-calculator)."
      }
    ],
    replaces: [
      "a-fuse-on-the-motor-pack",
      "a-switch-you-can-reach",
      "wire-for-the-motors-not-for-a-breadcrumb",
      "a-high-pack-is-too-much-for-the-nano",
      "the-motor-driver-gets-hot"
    ],
    slug: "separate-battery-for-the-motors",
    cluster: "robot",
    title: "Powering a phone robot safely: two batteries, a fuse, a switch, and the right wire",
    description: "Why the motors and the phone need separate batteries, where the fuse and switch go, how thick the motor wires must be, and how to read the pack voltage on a Nano.",
    summary: [
      "Never power the phone from the motor pack. A stall sags the pack and resets everything on it.",
      "Fuse close to the pack's positive terminal, then a switch you can reach, then the drivers.",
      "Motor wires sized for stall current, not jumper wires.",
      "Read the pack through a 30k/10k divider on A0: safe up to about 16 V."
    ],
    intro: [
      "A gearmotor stall can pull more current than a phone charger will ever see. That sag resets a Nano, and it would reset or destroy a phone if you were unwise enough to power the phone from the motor pack. Do not.",
      {
        figure: "motor-power",
        caption: "Motor pack → fuse → switch → both drivers. A 30k/10k divider feeds A0. The Nano shares ground with the drivers; the phone has its own battery and a USB power bank, on a different circuit."
      }
    ],
    sections: [
      {
        id: "two-batteries-one-ground-for-the-logic",
        heading: "Two batteries, one ground for the logic",
        body: [
          "The motor pack goes to the driver board, through a switch and a fuse. The Nano can take a regulated 5 volts from a pin on many driver boards, or from its own clean supply, and its ground must meet the driver's ground. The phone plugs into a USB pack or its own charger cable, electrically elsewhere.",
          "The Nano reads the motor pack through a resistor divider on an analog pin and reports millivolts. That is the B line. It is the motors' fuel, not the phone's percentage. The phone reports its own battery on the telemetry, separately.",
          "When the motor pack sags, stop. A starving driver and a watchdog arguing is a miserable way to cross a field. Carry enough pack for the trip, or plan a swap. Swapping the motor pack does not require rebooting the phone."
        ]
      },
      {
        id: "put-a-fuse-on-the-motor-pack",
        heading: "Put a fuse on the motor pack",
        body: [
          "Gearmotors stall. Stalls pull current. A pinched wire pulls more. The pack will happily provide it. The Nano will not save you. The phone is on a different battery and will sit there while the motor wire cooks.",
          "Put the fuse close to the pack's positive terminal, before the switch if you can, so a short on the switch still opens. Size it above the normal running current and below what the wire can carry forever. If you do not know, use a wire gauge you can look up and a fuse that is not 'the biggest one in the drawer.'",
          "A resettable polyfuse is convenient and slow. A blade fuse is obvious when it opens. Either beats a bare lead.",
          "The phone's USB pack does not need this lecture. USB is a smaller fire. The motor pack is the one that started as a drill battery or a hobby brick.",
          "If a fuse opens, find the short before you replace it with a larger one. A larger fuse is how the wire becomes the fuse.",
          "As a starting point: four TT motors at about 0.25 A each run near 1 A, so a 2 A fuse leaves headroom for starts without letting a short run unchecked. The [driver, fuse, and wire picker](/tools/motor-driver-fuse-and-wire-picker) does the sum for other motors."
        ]
      },
      {
        id: "put-a-switch-where-you-can-reach-it",
        heading: "Put a switch where you can reach it",
        body: [
          "Stop in software is real and should work. A switch is for the day the software is the suspect. Put it where a hand can find it without reaching through the wheels. Label it. A switch on the underside is a joke you will not laugh at.",
          "The fuse stays closer to the pack than the accident. The switch can sit just after it, so a short on the switch's far side still opens the fuse, and the switch can still cut a healthy circuit. Do not hide the fuse in a place you need tools to see.",
          "Switching the motors off does not switch the phone off. The picture can stay up while the wheels are hard-off. That is useful. You can look at why you stopped. The phone's own Stop is the other switch, and it also drops the call. Use the one you mean.",
          "A switch left off looks like a dead Bluetooth link. The face gets scared, the wheels do nothing, and you debug the phone. Check the switch first. It is embarrassing and fast.",
          "Tell the person standing next to the plank where the switch is before the first floor drive, not after."
        ]
      },
      {
        id: "use-motor-wire-not-breadboard-jumpers",
        heading: "Use motor wire, not breadboard jumpers",
        body: [
          "Signal wires to the Nano can be thin. The wires in the motor current path cannot. A stalled gearmotor will pull more than a hobby jumper can carry, and the jumper will warm, then melt, then short. The fuse should be the thing that opens, not the insulation.",
          "Keep motor runs short. A long loop of wire is resistance, heat, and a snag. Twist or pair them so they are not a lasso around the caster. Leave slack at the motor so the wheel can move without tugging the driver.",
          "If you do not know the stall current, look it up for that motor before you pick a wire by color. Color is not a gauge. A wire that stays cool in a minute of normal driving can still be wrong for a stall. The fuse covers the mistake you did not measure. The wire should still be honest.",
          "After the first hard stall, feel the wire. Warm means revisit. Hot means stop and replace it before the next drive.",
          {
            table: {
              caption: "Conservative ratings for short stranded copper runs inside a small chassis. Size for the fuse, not the running current.",
              head: [
                "Current through the wire",
                "Minimum size (short runs)"
              ],
              rows: [
                [
                  "Up to 2 A",
                  "24 AWG / 0.2 mm²"
                ],
                [
                  "Up to 3 A",
                  "22 AWG / 0.33 mm²"
                ],
                [
                  "Up to 5 A",
                  "20 AWG / 0.5 mm²"
                ],
                [
                  "Up to 7 A",
                  "18 AWG / 0.82 mm²"
                ]
              ]
            }
          }
        ]
      },
      {
        id: "reading-the-motor-pack-on-the-nano",
        heading: "Reading the motor pack on the Nano",
        body: [
          "Size the divider for the pack you actually have. The sketch's default is safe for a pack up to about 16 volts. A higher pack needs a larger top resistor before you connect it, or the pin sees more than the Nano can take.",
          "With 30 kΩ on top and 10 kΩ to ground, the pin sees a quarter of the pack. A 2S pack at full charge (8.4 V) puts 2.1 V on A0, well under 5 V. The divider can read up to 20 V before the pin saturates, each ADC step is about 19.5 mV of pack voltage, and it drains about 0.2 mA from the pack. Check your own values with the [voltage divider calculator](/tools/arduino-battery-voltage-divider).",
          "The sketch reads the motor pack through a resistor divider on an analog pin. The default resistors assume the pack stays under about 16 volts. Above that, the pin can see more than the Nano can measure, and 'more' can become 'damaged.' A 24 volt tool pack is outside that assumption. Do not connect it and hope the numbers wrap.",
          "The Nano itself wants a modest supply on VIN if you power it that way, not the motor pack's full anger. A separate 5 volt supply, or the USB of the phone's world, is easier to reason about than a wire from the motors. The motors already have their own battery. Keep that boundary.",
          "The driver board may accept a higher voltage than the Nano does. That is not permission to share one pack rail with the logic pins. A ground in common is normal. A 24 volt touch on a logic pin is how you buy another Nano.",
          "If you change the divider, you are changing the sketch's constants too. Do it on paper first, with the pack at full charge, not at nominal. Full charge is the voltage that bites. Then do the air test again."
        ]
      },
      {
        id: "the-driver-gets-hot",
        heading: "The driver gets hot",
        body: [
          "The L298N is common, not efficient. It drops voltage in the chip. That drop is heat. On a low pack, less of your voltage reaches the motors, and the chip still warms. On a stall, it warms fast. If you cannot rest a finger near it, stop and let it cool. Do not bolt it against the phone.",
          "Kevin's L9110S modules waste less, but they are small: about 0.8 A per channel continuous. Four TT motors on four channels are within that; a stall is not.",
          "Air around the driver matters as much as the part number. A driver under a foam deck with no gap will thermal-limit a careful motor. Give it a gap. Do not wrap it in tape.",
          "Stall heat is a reason the fuse exists, and a reason to let go of the stick when you hit something. The driver will not file a complaint. It will just get hotter, then quit, then maybe come back, which looks like a haunted robot.",
          "If it smells, unplug the motor pack. Smell is past the point of a bold test."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "The face looks scared. Is something running away?",
        a: "No. Scared means a bump or a lost board link. The wheels should already be stopped by the failsafe. Look for the cause."
      },
      {
        q: "Should I raise the 400 ms watchdog so the link stops dropping?",
        a: "No. A flapping link should stop the wheels. Fix the supply and wiring instead."
      }
    ],
    replaces: [
      "robot-does-not-move-check-the-battery",
      "arduino-upload-wrong-port",
      "it-only-drives-in-circles",
      "why-my-robot-moves-so-slowly",
      "the-board-link-keeps-dropping",
      "the-picture-blurs-when-the-robot-moves"
    ],
    slug: "phone-robot-troubleshooting",
    cluster: "robot",
    title: "Phone robot troubleshooting: will not move, drives in circles, upload fails, too slow",
    description: "Fixes for common homemade robot faults in the order to check them: flat motor pack, wrong upload port, reversed wheel, circles, slow driving, dropped Bluetooth.",
    summary: [
      "Live picture but no movement: switch, pack, connectors, motor wires, then code.",
      "Circles: put it on a box and watch which wheel is wrong before touching the code.",
      "Upload fails: wrong port, missing CH340 driver, or the old bootloader setting.",
      "Board link drops under load: the supply sags. Fix power and wiring, not timeouts."
    ],
    intro: [
      "Almost every fault on a phone robot is physical: a flat pack, a loose ground, a reversed wire. Mission control shows the numbers the browser sends, so if those look right and the wheels do not, the fault is downstream of the browser. Start with the table, then read the section for your symptom.",
      {
        table: {
          head: [
            "Symptom",
            "First check",
            "Section"
          ],
          rows: [
            [
              "Mission control says drive, nothing moves",
              "Motor switch and pack charge",
              "[Will not move](#mission-control-says-drive-and-nothing-happens)"
            ],
            [
              "Upload fails or the sketch never starts",
              "Port, driver, bootloader",
              "[Upload](#the-upload-went-to-the-wrong-port)"
            ],
            [
              "Drives in circles",
              "Wheels in the air: which one is wrong",
              "[Circles](#it-only-drives-in-circles)"
            ],
            [
              "Turns the wrong way",
              "Left and right outputs swapped",
              "[Steering](/articles/teach-a-skid-steer-robot-to-turn#when-it-turns-the-wrong-way)"
            ],
            [
              "Very slow",
              "Speed limit, pack, wheel size",
              "[Slow](#it-moves-very-slowly)"
            ],
            [
              "Face goes scared when motors start",
              "Supply brownout",
              "[Board link drops](#the-board-link-keeps-dropping)"
            ],
            [
              "Picture blurs while driving",
              "Loose mount, too fast",
              "[Blur](#the-picture-blurs-when-it-moves)"
            ]
          ]
        }
      }
    ],
    sections: [
      {
        id: "mission-control-says-drive-and-nothing-happens",
        heading: "Mission control says drive and nothing happens",
        body: [
          "In Kevin's episode 4 the sketch was uploaded, Bluetooth was connected, mission control said drive, and nothing moved. The motor pack was flat. The Nano runs on very little, so it looked alive while the motors had nothing to push with.",
          "Read the B line if you have one. With the voltage divider soldered in, the board reports the motor pack in millivolts and the browser shows it. Kevin's divider is not fitted yet, so his board sends no B line at all. A missing number is not a healthy number. It is no number.",
          "No meter reading? Put the robot on a box and drive with the wheels in the air. A healthy pack spins them right away. A tired one hums, twitches, or turns one wheel and not the other.",
          "Then check the boring things in order: the motor battery switch, the pack's connector, the motor wires at the driver terminals, and, on an L298N, the enable jumpers. Only after those should the protocol or the code get a look.",
          "Charge both packs the night before any real drive. The phone's percentage on the screen says nothing about the motors. They are two batteries on purpose."
        ]
      },
      {
        id: "the-upload-went-to-the-wrong-port",
        heading: "The upload went to the wrong port",
        body: [
          "The Arduino IDE sends the sketch to whatever port is selected. With a phone, a Bluetooth adapter, and a USB hub plugged in, there can be several. Pick the wrong one and the upload fails, or worse, it seems fine and the Nano never got it.",
          "Unplug the Nano and look at the port list. Plug it back in and look again. The port that appeared is the board. On Windows it is a COM number, on a Mac it is a usbserial or wchusbserial name, on Linux it is usually ttyUSB0.",
          "Many cheap Nanos use a CH340 USB chip and need its driver before any port shows up. Some also need the 'old bootloader' processor option. If the port is right and the upload still times out, try that setting before you blame the board.",
          "Keep D0 and D1 free. They are the USB serial line the upload uses. Kevin's sketch talks to the HM-10 on D2 and D4 for exactly this reason. A module wired to D0 and D1 fights the upload and makes a healthy board look dead.",
          "When the upload finishes, open the serial monitor at 115200 and look for the board's hello line. A sketch you have not seen start is only a hope that it started."
        ]
      },
      {
        id: "it-only-drives-in-circles",
        heading: "It only drives in circles",
        body: [
          "Straight is both wheels at the same speed. A circle is one wheel losing. Before you touch the code, put the plank on a box and look. If one wheel is still, that side is unwired, unpowered, or seized. If it spins the other way, that side's wires are flipped. Swap those two wires. [How a skid-steer robot turns](/articles/teach-a-skid-steer-robot-to-turn) is the long version.",
          "If both wheels spin the same way in the air and it still circles on the floor, the ground is the difference. A caster dragging, a wheel rubbing the deck, a tire with no air, or a track with a stone in it will steal one side only when there is weight. The air test will look innocent. Watch the wheels on the actual floor, slowly.",
          "Two motors that do not match will circle even when healthy. Feel the heat. The weak one is the one that gives up first. Replace it as a pair if you can, or accept a trim you will forget.",
          "A mixer bug is the last suspicion, not the first. The browser shows the two numbers it is sending. If they match and the wheels do not, the fault is downstream of the browser.",
          "Do not 'fix' a circle by holding a constant opposite stick. That hides a hardware fault until the day you need to stop in a doorway."
        ]
      },
      {
        id: "it-moves-very-slowly",
        heading: "It moves very slowly",
        body: [
          "Kevin's first metres in episode 4 were very slow. That is the right first speed. A slow robot gives you time to see the late picture, to let go, and to watch stop work.",
          "Look at the speed limit first. Mission control caps the drive value, and a low cap is a feature for the first hallway. Raise it a little at a time, not all at once.",
          "Then look at the pack. A battery near empty gives the driver less to work with, and small drivers lose some voltage on the way. Kevin runs on two L9110S modules, which are cheap and modest. A fresh, correctly sized pack is often the biggest jump in speed.",
          "Wheel size is the next. A small toy wheel covers little ground per turn. Bigger wheels make the same motor faster, and they also need more torque, so go up in steps.",
          "Gear reduction is last, and usually it should stay. Fast bare motors stall in grass. A robot that is slow indoors and still moving outdoors is better than one that is quick on the floor and stuck at the first tuft."
        ]
      },
      {
        id: "the-board-link-keeps-dropping",
        heading: "The board link keeps dropping",
        body: [
          "A brownout on the module's supply is the classic cause. The motors start, the pack sags, the radio reboots, the face goes scared, the wheels stop. It looks like software. It is the supply sagging under load. The air test with no load may pass. The floor test fails. That contrast is the clue.",
          "A loose ground between the Nano and the module drops the link when the plank vibrates. Tug the wires. If the link dies when you tug, you have found it. Solder or a firm connector beats a breadboard on a moving robot.",
          "Distance is rarely the issue, because the module is bolted next to the phone. A metal plate between them blocks the radio. Move the metal before you move the software.",
          "The phone backs off and retries. A flapping link will not be smoothed into a reliable drive. Stop is the correct result. Fix the power, then drive. Do not raise a timeout so a half-dead radio can keep the wheels alive.",
          "If it only drops when both motors pull, believe the pack and the wiring gauge. See [powering it safely](/articles/separate-battery-for-the-motors)."
        ]
      },
      {
        id: "the-picture-blurs-when-it-moves",
        heading: "The picture blurs when it moves",
        body: [
          "On a shelf the phone is still and the picture is as good as that old lens gets. On a plank every pebble is a shake. The sensor smears. You will think the network got worse the moment you started moving. Sometimes it did. Often the phone is simply bouncing.",
          "Clamp the phone to the deck. A foam pad under it can cut the buzz, and too much foam lets it nod, which is a different blur. The charge cable must not be part of the mount. ",
          "Speed is the other half. The speed limit in the browser is there so the first drives are a crawl. A crawl shakes less and gives the late picture time to mean something. Shift can boost. Leave the boost alone until the picture is usable at the low setting.",
          "A sharper stream does not freeze a shake. It sends the shake in more detail and spends more data. If the blur is motion, drop the speed before you raise the picture size.",
          "Night makes this worse, because the sensor waits longer for light. A dark moving robot is a smear even with a perfect mount. Add light or drive in the day. Do not add a setting."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Is skid steer the same as differential drive?",
        a: "Same control idea: two sides at different speeds. 'Differential drive' usually means two wheels and a caster; 'skid steer' means more wheels per side that skid when turning."
      },
      {
        q: "Why does it turn better on tiles than on carpet?",
        a: "Turning makes the wheels slide sideways. Carpet and grass resist that slide, so the motors work harder and may stall."
      }
    ],
    replaces: [
      "how-a-two-wheel-robot-steers",
      "there-are-no-wheel-encoders"
    ],
    slug: "teach-a-skid-steer-robot-to-turn",
    cluster: "robot",
    title: "How a skid-steer robot turns: differential drive explained",
    description: "No steering wheel: a skid-steer robot turns by running its left and right sides at different speeds. Curves, pivots, why four wheels scrub, and fixing wrong turns.",
    summary: [
      "Each side gets a signed speed from -100 to 100. Equal speeds go straight.",
      "Gentle curve: one side a bit slower. Pivot: one side stopped. Spin: opposite signs.",
      "Four driven wheels skid sideways to turn, which costs power on carpet and grass.",
      "There are no wheel encoders: if it should go straight and the picture yaws, stop."
    ],
    intro: [
      "Kevin can drive straight. Turning is the next episode, because the wall was getting closer. He has four motors, two on the left and two on the right, and no steering at all. Like a tank, he turns by giving the two sides different speeds.",
      {
        figure: "skid-steer",
        caption: "Three ways to turn with two sides: a curve (both forward, one slower), a pivot (one side stopped), and a spin on the spot (opposite directions)."
      }
    ],
    sections: [
      {
        id: "left-side-right-side",
        heading: "Left side, right side",
        body: [
          "This is differential drive. There is no steering wheel. Each motor is told a signed speed. Positive is forward, if you wired that motor the right way. Negative is reverse. Zero is coast on that side.",
          "A gentle turn is both wheels forward, one a bit quicker. A hard turn is one wheel stopped. A spin is opposite signs. The browser mixes a single stick into those two numbers so you do not have to think in wheels unless you want to.",
          "The board receives the two numbers and applies them until the next sentence or until the watchdog. It does not smooth them into a curve. You smooth them by how you move the stick.",
          {
            table: {
              head: [
                "Move",
                "Left",
                "Right",
                "Line sent to the board"
              ],
              rows: [
                [
                  "Straight ahead",
                  "60",
                  "60",
                  "D 60 60"
                ],
                [
                  "Gentle curve right",
                  "60",
                  "40",
                  "D 60 40"
                ],
                [
                  "Pivot right (around the right side)",
                  "60",
                  "0",
                  "D 60 0"
                ],
                [
                  "Spin right on the spot",
                  "50",
                  "-50",
                  "D 50 -50"
                ],
                [
                  "Reverse",
                  "-40",
                  "-40",
                  "D -40 -40"
                ]
              ]
            }
          }
        ]
      },
      {
        id: "curves-and-spins",
        heading: "Curves and spins",
        body: [
          "A gentle curve is one side a bit slower than the other. A spin in place is one side forward and the other backward. Spinning is the tool for tight rooms. Curves are for corridors and field tracks.",
          "Four wheels that cannot steer have to skid sideways to turn. On a rug that scrub eats power, and a weak pack or a small driver may stall mid-turn. Hard toy wheels skid more easily, which helps here and hurts on a slope. Two driven wheels and a caster turn with less fight."
        ]
      },
      {
        id: "when-it-turns-the-wrong-way",
        heading: "When it turns the wrong way",
        body: [
          "If a left command turns right, a side is wired backwards or the left and right outputs are swapped. If one wheel on a side fights the other, that one motor is reversed. Fix it at the driver terminals, not with a sign flip buried in the code, so the next person reading the wiring is not fooled.",
          "If the robot turns the wrong way, one motor is flipped. Swap that motor's two wires, or swap the sign in your head and fix the wires anyway. Do not add a setting you will forget."
        ]
      },
      {
        id: "turning-on-grass",
        heading: "Turning on grass",
        body: [
          "Grass loads both wheels, and the slower one may stall first. That looks like a wild turn. It is a weak motor and a soft surface. Slower, or more gear reduction, or a lighter plank. The protocol will not invent torque."
        ]
      },
      {
        id: "no-wheel-encoders",
        heading: "No wheel encoders",
        body: [
          "A fancier robot measures each wheel and corrects. This sketch does not. There is no encoder wire to hook up, and no hidden odometry in the phone that the motors obey. The phone can guess motion from its own sensors. That guess is not a closed loop around the wheels. Slip still looks like motion until the picture says you are against a wall.",
          "GPS will not replace an encoder. It is slow, it wanders, and it does not see a wheel spinning in mud. The dot can move while you are stuck, or sit still while you roll, depending on the fix. Do not steer by it.",
          "What you do have is the command you sent and the watchdog. If you asked for straight and the picture yaws, stop. Slip is the outdoor version of [driving in circles](/articles/phone-robot-troubleshooting#it-only-drives-in-circles).",
          "People add encoders later. That is a different sketch and a different robot. This one stays simple so stop stays simple. A half-added encoder that the sketch ignores is only extra wire.",
          "Drive as if the wheels might be lying. Because they might."
        ]
      },
      {
        id: "turn-slowly-through-the-late-picture",
        heading: "Turn slowly through the late picture",
        body: [
          "Turn slowly through the late picture. The video shows where the robot was, not where it is. Short nudges, a pause, and another look beat one long held turn that ends at the skirting board.",
          "Turning is where delay bites hardest. The [video delay calculator](/tools/video-delay-stopping-distance) shows how far the robot moves before you see it; [driving remotely](/articles/drive-a-robot-from-a-browser) has the habits that help.",
          {
            callout: "Day 5, \"Something was waiting in the dark\", is this page in practice: hot glue for a stiffer body, then left, right, and stop, all the way to the bathroom.",
            label: "From Kevin's build"
          }
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Can two people drive the same robot?",
        a: "No. One window drives at a time. A second window can take over, which ends the first one's call."
      },
      {
        q: "Does the speed limit protect the robot?",
        a: "It scales what you send. It lives in the browser, not on the board, so it is a habit, not a hardware limit."
      }
    ],
    replaces: [
      "keyboard-stick-or-gamepad",
      "turn-the-speed-limit-down",
      "steer-late-on-purpose",
      "drive-through-the-phone-camera",
      "aim-the-camera-at-the-ground-ahead",
      "look-behind-the-robot"
    ],
    slug: "drive-a-robot-from-a-browser",
    cluster: "robot",
    title: "Driving a robot remotely from a browser: controls, delay, and camera aim",
    description: "How to drive a robot through a phone camera from a browser: keyboard, on-screen stick, or gamepad, the speed limit, steering through video delay, and reversing.",
    summary: [
      "Keyboard, on-screen stick, or gamepad. Letting go of any of them stops the robot.",
      "Keep the speed limit low at first; Shift is a boost you can press by accident.",
      "The picture is late. Slow down, make short moves, then look again.",
      "Aim the camera at the ground one or two metres ahead."
    ],
    intro: [
      "The operator's side is a website. You sign in, you see the robots you have claimed, and you open one. The page talks to the phone. When the call is up, the video element is the robot's eyes and the keys, the stick, or a gamepad are the wheels.",
      "You can watch more than one robot as tiles and drive the one you have selected. The others stay up as pictures. Drive commands go only to the selected one, except the control that stops all of them.",
      "The browser does not need a special port opened on your router for the usual case. The phone and the browser find each other, with a relay when a network will not allow a direct path. You do not run a video server to make the page work."
    ],
    sections: [
      {
        id: "keyboard-stick-or-gamepad",
        heading: "Keyboard, stick, or gamepad",
        body: [
          "Keys are the simplest: a direction, and a faster step if you hold the boost. They are also easy to stick if the tab loses focus while a key is down. Click the page. If the picture is up and the keys do nothing, the page is not the thing your keyboard is talking to.",
          "The on-screen stick is the one that works on a phone or a tablet used as the operator. Lift your finger and the command is stop. Do not rest the device where your thumb stays on the stick by accident.",
          "A gamepad is pleasant until it powers down or the browser loses it. That disconnect is treated as a stop, on purpose. Reconnect, then drive. Do not assume the last tilt is still held.",
          "The stick wins over the keys when you push it. That way a nervous analog input is not fighting WASD. Center it if you want the keys back.",
          "None of these bypass the board's own timer. If the packets stop, the wheels stop even if your finger is still down.",
          {
            table: {
              head: [
                "Key",
                "Does"
              ],
              rows: [
                [
                  "W A S D",
                  "Drive"
                ],
                [
                  "Shift",
                  "Boost"
                ],
                [
                  "Space",
                  "Stop the selected robot"
                ],
                [
                  "Esc",
                  "Stop every robot (STOP ALL)"
                ],
                [
                  "T (hold)",
                  "Talk through the robot"
                ],
                [
                  "L",
                  "Light (the back camera's flash)"
                ]
              ]
            }
          }
        ]
      },
      {
        id: "turn-the-speed-limit-down",
        heading: "Turn the speed limit down",
        body: [
          "The stick and the keys are scaled by that limit. A nervous full push becomes a creep when the limit is low. That is the first-drive setting. The air test can use a higher one so you can see the wheels spin. The floor should not.",
          "Shift is a boost. It is useful and it is how a careful plan becomes a fast one by a resting finger. Know which key it is before you need to not press it. A gamepad has no such mystery only if you have checked the triggers. Check them with the wheels up.",
          "The limit is in the browser, not on the Nano. The board still accepts a full command if some other client sends one. Your limit does not protect you from a second sender you forgot. One watcher, one driver.",
          "Raising the limit does not fix a weak motor or a late picture. It spends the little margin you had. If you are crashing, the limit goes down, not up.",
          "Put it back down at the end of a brave experiment. The next session should start boring."
        ]
      },
      {
        id: "steer-late-because-the-picture-is-late",
        heading: "Steer late, because the picture is late",
        body: [
          {
            figure: "video-delay",
            caption: "At 1.5 km/h with 400 ms of video delay, 250 ms of reaction, and 100 ms for the stop to arrive, the robot moves about 31 cm before it stops for something you have just seen."
          },
          "On Wi-Fi the lag can be small enough to forget. On a SIM, or through a relay, it is a beat you can count. You see the doorway after you have already passed the moment to turn. Then you turn anyway, and you turn too much.",
          "The cure is speed. Not a setting buried in hope. A slower stick. Shorter moves. Look, wait, nudge. People who are good at games are often bad at this for the first hour, because games do not lie about time.",
          "Use the small picture if the sharp one arrives in bursts. Bursts are worse than a steady delay. A frozen frame followed by a jump is how you steer twice.",
          "Sound is less late than you think, sometimes, and more honest about the surface. A scrape means you are already against something the frame has not drawn yet. Stop.",
          "If you need instant steering, stand next to it and use your eyes, not the call. The call is for when you cannot see it. Accept the delay as the price.",
          "Put your own speed and delay into the [video delay calculator](/tools/video-delay-stopping-distance)."
        ]
      },
      {
        id: "drive-by-the-camera",
        heading: "Drive by the camera",
        body: [
          "A line-of-sight toy is easy until it goes behind a bush. A first-person robot is how you drive after the bush. The phone's camera is the windshield. If the mount points left while the wheels point forward, you will turn the wrong way and blame the software.",
          "Use the back camera for driving. It is sharper, and it can face forward while the screen faces you during setup. Switch to the front camera only when you mean to look backward or at yourself. Do not switch while you are moving fast. The picture will hitch.",
          "The picture lags the wheels by whatever the network is doing. Steer gently. A full stick on a late picture is how you spin. The thumb-sized picture is there for bad signal. Use it. Arriving beats sharpness.",
          "Sound helps more than a second camera. You hear the surface change before the picture explains it. Grass, gravel, and a hollow ditch do not sound the same."
        ]
      },
      {
        id: "aim-the-camera-at-the-ground-ahead",
        heading: "Aim the camera at the ground ahead",
        body: [
          "A phone aimed at the horizon shows a tree and hides the rut under the nose. You will hit the rut and call the wheels bad. Tilt down until the bottom of the frame is ground you could touch with a short stick.",
          "Too far down and you see only the deck and the caster. Then you have no warning of a door. The useful band is the ground a metre or two ahead, plus enough of the world to know you are in a hallway and not a closet. Set it while watching the browser. The phone's own screen is a bad viewfinder for a lens on the back.",
          "A tall mast makes the horizon tempting and the tip worse. Keep the mast short. You can miss a distant view and still be upright. You cannot drive a robot that is looking at clouds and lying on its side.",
          "Recheck the tilt after the first bumpy metre. Vibration nods a loose clamp. "
        ]
      },
      {
        id: "look-behind-before-you-reverse",
        heading: "Look behind before you reverse",
        body: [
          "Differential drive reverses cleanly: both numbers negative, and it goes back along its own line until the wheels slip. The picture, if you leave it on the back camera, still shows where you were going. You are now driving into a past frame.",
          "Switch to the front camera for a short look behind, while you are stopped. The switch hitches. Do not switch at speed. Or spin in place until the main camera sees the path, which is slower and clearer.",
          "Grass hides what is behind you even more than tile does. A rake, a child, a ditch you climbed out of. Stop, look, then commit.",
          "The watchdog will not reverse you out of trouble by itself. Reverse is still you, late, on purpose.",
          "On phones that can stream both cameras at once, the second camera shows as a small picture beside the main one, which makes a quick look behind easier."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Why coast instead of brake?",
        a: "On the L9110S, braking means driving both inputs high; the sketch sets both low, which lets the wheels turn freely. That keeps stop simple and predictable on the flat. Holding a robot on a slope needs a mechanical brake, added and tested on purpose."
      },
      {
        q: "What if the phone freezes completely?",
        a: "Then it sends nothing, and the board stops the motors 400 ms after the last command it received."
      }
    ],
    replaces: [
      "what-stop-does",
      "test-stop-with-wheels-in-the-air",
      "the-stop-button-on-the-notification",
      "hills-roll-when-the-motors-coast"
    ],
    slug: "wheels-stop-when-the-call-drops",
    cluster: "robot",
    title: "Failsafe for a remote-controlled robot: why the wheels stop when the call drops",
    description: "Three layers of stop: the browser, the phone (500 ms), and the motor board (400 ms). What each does, how to test them with wheels in the air, and hills.",
    summary: [
      "Silence means stop: nothing heard, wheels coast.",
      "Browser: letting go, a hidden tab, a lost gamepad, Space, or Esc sends stop.",
      "Phone: no drive for 500 ms, or a failed call, sends S. Board: no command for 400 ms, motors coast.",
      "Coasting is not braking. On a slope the robot rolls."
    ],
    intro: [
      "A robot that keeps the last throttle when the video freezes is how you hit a ditch you can no longer see. The rule here is the opposite. Silence means stop.",
      {
        figure: "failsafe-layers",
        caption: "Each layer distrusts the one before it. If the browser's stop is lost, the phone stops on silence; if the phone dies, the board stops on silence."
      }
    ],
    sections: [
      {
        id: "three-layers",
        heading: "Three layers",
        body: [
          "On the browser, letting go of the stick, losing the gamepad, hiding the tab, or hitting the stop control sends a stop. There is also a stop-all control for every robot you have open. Those are requests. They only help if the request arrives.",
          "On the phone, drive is repeated many times a second while you are actually driving. If the operator has been quiet for half a second, or the call is not healthy, the phone sends S instead. If the call fails outright, it sends S immediately. The phone would rather spam stop than spam the last turn.",
          "On the board, a 400 millisecond timer does not trust the phone. No complete command in that window, and the motors coast. A crashed phone, a crashed Bluetooth chip, and a pulled cable all look the same to that timer: silence.",
          {
            table: {
              caption: "From the project's protocol.",
              head: [
                "Layer",
                "Stops when",
                "Timing"
              ],
              rows: [
                [
                  "Browser",
                  "Stick released, key up, tab hidden, window blurred, gamepad lost, Space, Esc (all robots)",
                  "Immediately"
                ],
                [
                  "Phone",
                  "No drive from the operator; data channel closed, ICE failed, or bye",
                  "500 ms; immediately on a failed call"
                ],
                [
                  "Motor board",
                  "No complete D or S line",
                  "400 ms"
                ]
              ]
            }
          }
        ]
      },
      {
        id: "test-stop-with-the-wheels-in-the-air",
        heading: "Test stop with the wheels in the air",
        body: [
          "Put the body on a crate so both driven wheels spin free. Connect. Drive gently. Then let go, hide the tab, and pull the phone's Bluetooth by walking the module's power off if you can do it safely. The wheels should quit. If they keep spinning, you do not have a robot yet. You have a hazard.",
          "The browser asks for a stop. The phone sends S when the call is unhealthy or the driver has been quiet. The board coasts if it hears nothing for 400 milliseconds. You want to see all three, one at a time, while nothing can roll away.",
          "Listen as well as look. A driver that is 'stopped' but still whining is not stopped. A wheel that clicks onward has a gearbox story to fix on the bench.",
          "Only then put it on the floor, in a hallway, at a crawl. The air test does not prove the tires. It proves the silence.",
          "Repeat the air test after you rewire anything. A swapped motor wire is fine. A swapped stop is not.",
          {
            callout: "Wheels up, drive gently, then: let go; hide the tab; close the laptop lid; switch the board off. Every one should stop the wheels within half a second.",
            label: "The air test"
          }
        ]
      },
      {
        id: "standby-and-off-on-the-phone",
        heading: "Standby and off on the phone",
        body: [
          "The phone's notification has one button: **Standby** (or **Wake** while on standby). Standby ends the drive, stops the motors, and turns off the camera, microphone, sensors, and the board link, but keeps the phone reachable so mission control can wake it. For a full off, long-press the standby screen; then only a tap on the phone wakes it. The phone also drops to standby by itself after 10 minutes without a live operator call.",
          "The operator sends stop before standby or off, so the wheels are already still when the phone powers its hardware down. Swiping the notification away is not the same as the button."
        ]
      },
      {
        id: "what-stop-does-not-do",
        heading: "What stop does not do",
        body: [
          "Stop does not store an incident. There is no clip of the moment you hit it. There is the live picture, until you hang up.",
          "If you only remember one check, make the wheels quit with the plank in the air. A stop you have not watched is a sentence.",
          "None of this is a hill hold. Coasting on a slope still rolls. The failsafe keeps a live throttle from sticking. It does not anchor the robot to the ground."
        ]
      },
      {
        id: "hills-roll-when-the-motors-coast",
        heading: "Hills roll when the motors coast",
        body: [
          "S and the watchdog coast the drivers. Coast means the wheels are free. On a flat floor, free wheels stay. On a slope, free wheels become a cart. The robot will roll until friction or a wall ends it. Nothing in the sketch applies a brake.",
          "Gearmotors resist a little, because the gearbox is not frictionless. Do not call that a brake. A heavy plank on a mild ramp will still creep. Test the creep on a ramp you can catch, with a person at the bottom, before you discover it at a curb.",
          "Driving down is worse than stopping on the flat. The picture is late, the speed adds to gravity, and stop does not claw it back. If the route has a slope, the abort rule should include it. Walk it first. A slope you did not walk is the one that takes the plank.",
          "Do not 'solve' this by holding a constant uphill command and walking away. The moment the call drops, that command becomes a coast, and the hill is still there. The failsafe removes power. It does not replace a parking brake.",
          "If your route is only hills, this body is the wrong body until you add a brake on purpose, in hardware, and test the brake with the motors unpowered. Until that test, stay on the flat."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "When is it ready for outside?",
        a: "When stop has worked every time in the hallway, the picture is usable at a crawl, and you have measured the delay on the SIM in the driveway."
      }
    ],
    replaces: [
      "stairs-are-not-a-surface",
      "rain-is-not-a-feature",
      "children-pets-and-a-moving-plank",
      "how-far-a-small-robot-can-go"
    ],
    slug: "hallway-first-then-the-yard",
    cluster: "robot",
    title: "First drives with a small robot: hallway, yard, and what it cannot handle",
    description: "A safe order for a homemade robot's first drives, and the hazards a small, late, coasting robot cannot handle: stairs, rain, children and pets, and long distances.",
    summary: [
      "Air test, hallway, closed room, yard on Wi-Fi, driveway on the SIM, then a field.",
      "Stairs and curbs are walls with gravity. Block them physically.",
      "Rain blinds the camera before it kills the electronics. Stop.",
      "Children and pets: you are the safety system, and you are late."
    ],
    intro: [
      "Every step of this order teaches one thing with nothing else going wrong at the same time. Skipping steps is how a first outdoor drive turns into a rescue walk."
    ],
    sections: [
      {
        id: "the-hallway-first-then-the-yard",
        heading: "The hallway first, then the yard",
        body: [
          "A hallway has walls, which are honest, and Wi-Fi, which is kind. You can walk beside the robot. You can pick it up. Do the air test, then the hallway, then a closed room. Count how late the picture is. Practice letting go.",
          "Doorways teach width. If it scrapes, it will scrape worse on a gate. Measure, or believe the paint you just left on the frame.",
          "The yard is the first place the wheels meet grass and the phone may leave the house network. Forget the house Wi-Fi if you want the SIM, or you will cling to one bar of Wi-Fi and call it a mystery disconnect.",
          "Do not invite an audience for the yard. The first outdoor hour is cables, sun on the phone, and a turn you make too late. Fix those alone."
        ]
      },
      {
        id: "stairs-are-not-a-surface",
        heading: "Stairs are not a surface",
        body: [
          "The failsafe coasts. Coasting at the top of stairs is a fall. There is no brake that grabs a step, no sensor that sees a drop, and no setting named 'stairs.' The camera might show the first step if you aimed it well. By then you are late, because the picture is late.",
          "Indoor tests belong in a hallway with a closed door at the end, or in a room that does not open onto a flight. Put a physical barrier, a board or a closed door, not a promise to be careful.",
          "Outdoor curbs are the smaller cousin. A curb can be a stop or a throw, depending on wheel size and speed. Approach at a crawl, straight on, or go around. An angle plus a late picture is a tip.",
          "If the building is only stairs, this body does not belong in it. Carry the plank, or do not bring it."
        ]
      },
      {
        id: "rain-is-not-a-feature",
        heading: "Rain is not a feature",
        body: [
          "People tape phones into bags and call it outdoor. The bag traps heat and moisture, the touch and the mic die, and the lens fogs from the inside. A light sprinkle on an open plank is already more water than the motor driver was built to sip.",
          "Water on the lens ends the useful picture before the electronics die. You will steer into things you cannot see. Stop and come back. The mission is not braver in the wet. It is blinder.",
          "If you are designing a shell, vent it, keep the phone's ports up, and test heat in the sun before you test rain. This project does not ship that shell. Do not assume the sketch makes one unnecessary.",
          "Mud is the rain that already fell. Rain adds slick ramps and a camera full of drops. Wipe it or quit.",
          "A dry overcast day is a fine day. A storm is a different hobby."
        ]
      },
      {
        id: "children-pets-and-a-moving-plank",
        heading: "Children, pets, and a moving plank",
        body: [
          "The body is a plank, a battery, and motors that do not feel pain. A shin, a paw, or a hand on the floor is not something the accelerometer will reliably notice. You are the safety system, and you are late by the video delay.",
          "Drive where you can see the floor ahead, at a crawl, with a person present the first many times. A child who wants to 'try the stick' gets the air test, wheels up, not the hallway.",
          "Pets will investigate and then get clipped. Talking through the robot is better than chasing an animal. Do not use the robot as a toy that pursues.",
          "STOP ALL in the browser, the motor switch, and the notification's Standby are there for when play goes wrong. Show the person in the room where Stop is before you start, not after.",
          "If the space is busy, pick up the plank. Curiosity is not a navigation mode."
        ]
      },
      {
        id: "how-far-you-can-actually-drive",
        heading: "How far you can actually drive",
        body: [
          "The phone on a SIM can stay on a call for a long time if it is plugged into a pack that is not the motor pack. The motors are the thirsty part. A light robot on hard ground goes much farther than a heavy robot in wet grass. Grass is a tax on every metre.",
          "You, the driver, are also a battery. An hour of careful driving is tiring because the picture is late and the surface changes. Plan stops. Stopping is safe. The watchdog would rather you pause than hold a stick while you look away.",
          "Range of Bluetooth does not limit the trip. The operator is not on Bluetooth. The internet is. The limit is the SIM's coverage along the actual path, not the coverage at the start. Walk the route with the phone in your pocket before you send the robot.",
          "Kevin's 3.9 km of Slovak fields is the target because it is far enough to be a real leaving and short enough to be one attempt. It is not a rating. Mud can turn 3.9 km into 500 metres.",
          "If you want a number for your own body, time a straight 100 metres on the surface you care about, at the speed you can actually steer, and divide the pack's watt-hours by what that stretch used. Then believe the worse number.",
          "Or start with the [battery runtime and range calculator](/tools/robot-battery-runtime-calculator), then correct it with your timed 100 metres."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Can I correct the robot's position on the map?",
        a: "No. The position is what the phone reported. A better fix needs a clearer sky, not a text box."
      },
      {
        q: "Why does the arrow on the map point the wrong way?",
        a: "The heading comes from the phone's magnetometer, and the motors and speaker are magnets. Trust the camera for direction."
      }
    ],
    replaces: [
      "gps-on-a-homemade-robot",
      "motors-ruin-the-compass",
      "a-bump-is-not-a-crash-sensor",
      "the-face-on-the-phone"
    ],
    slug: "what-the-phone-reports-each-second",
    cluster: "robot",
    title: "Robot telemetry from a phone: GPS, compass, bump detection, and Kevin's face",
    description: "What a phone robot reports every second: GPS, heading, tilt, bumps, battery, network, and motor pack. What each number is good for, and why none of them steer.",
    summary: [
      "About once a second: GPS fix, heading, pitch and roll, bump/flip, phone battery and heat, network, motor pack, video stats.",
      "Missing sensor or no fix means the value is left out. Empty is unknown, not zero.",
      "Motors disturb the phone's compass; GPS wanders at walking pace. Steer by the camera.",
      "Kevin's face shows his state to people next to him: scared, tired, driving, sleeping."
    ],
    intro: [
      "The browser can show a fix, a heading, the phone's battery, the motor pack voltage if the board sent it, the kind of network, and how the video is doing. Those arrive as telemetry, roughly once a second. They are hints for the driver, not a survey.",
      "A phone missing a sensor omits that group. You will not see pressure if there is no pressure sensor. You will not see a GPS fix indoors just because the page has a map. Empty means unknown, not zero.",
      {
        figure: "telemetry",
        caption: "The telemetry groups the phone sends to mission control, roughly once a second."
      }
    ],
    sections: [
      {
        id: "what-is-in-a-telemetry-message",
        heading: "What is in a telemetry message",
        body: [
          {
            table: {
              caption: "From the project's protocol. A phone leaves out any group it does not have.",
              head: [
                "Group",
                "Fields",
                "Use it for"
              ],
              rows: [
                [
                  "gps",
                  "Latitude, longitude, altitude, accuracy, speed, bearing, satellites, fix",
                  "Where on the map, roughly"
                ],
                [
                  "motion",
                  "Heading, pitch, roll, bump, flipped",
                  "Is it tilting or on its side"
                ],
                [
                  "phone",
                  "Battery %, charging, battery temperature, thermal state",
                  "Stop before the phone overheats"
                ],
                [
                  "net",
                  "LTE/5G/Wi-Fi, signal dBm and level, operator",
                  "Is a dead zone coming"
                ],
                [
                  "env",
                  "Light (lux), air pressure",
                  "Is it getting too dark to drive"
                ],
                [
                  "board",
                  "Bluetooth state, signal, profile, motor pack mV",
                  "Is the motor pack sagging"
                ],
                [
                  "media",
                  "Camera, quality, round-trip time, bitrate, fps, size, loss",
                  "Is the picture good enough to steer"
                ]
              ]
            }
          },
          "The motor pack's millivolts come from the board's B line, not from the phone guessing. If Bluetooth is down, that number goes stale or absent. Do not drive a long leg on a number you are not receiving.",
          "The operator cannot type a new location into the account and have it become true. The phone said it, or nobody did. That is deliberate.",
          "Use the numbers to decide whether to continue. Use the camera to decide where to point the wheels."
        ]
      },
      {
        id: "gps",
        heading: "GPS",
        body: [
          "You do not bolt a GPS puck to the plank for the first robot. The phone already has a receiver, and the robot app reads it. When the fix is real, the browser can put the robot on a map. When the phone only has a rough network guess, treat that as a hint, not as a survey mark.",
          "Indoors, under trees, and against a wall, phones lie or go quiet. A fix that jumps across the garden is the receiver, not the wheels. Drive by the camera. Use the map to answer where, not how to steer this second.",
          "The operator does not get to edit the pin. The phone reports. The database does not store that report as truth you can rewrite. If you need a better position later, that is a better antenna or a clearer sky, not a text field.",
          "Heading from the phone's motion sensors is a separate thing from the GPS course. At walking speed, GPS course is noisy. The compass-like heading is also noisy near the motors. Neither is an autopilot.",
          "On the long trip, GPS is how spectators see progress across the fields. It is not how the driver avoids a hole. The driver has the camera.",
          "After a drive, the phone uploads one sample a second of the trip. Distance is worked out from GPS points, skipping points less accurate than 25 m, jumps faster than 10 m/s, and wander shorter than 3 m, so a trip's kilometres are not inflated by a phone standing still."
        ]
      },
      {
        id: "motors-ruin-the-compass",
        heading: "Motors ruin the compass",
        body: [
          "A phone has a magnetometer. A motor is a magnet that changes. A speaker is another. Bolt the phone to the plank and the heading that was true on the table becomes a slow fiction. You will see the map marker turn while the robot goes straight, or hold still through a spin.",
          "That is not a bug in the map tiles. It is the sensor. GPS course is a different number, and at a crawl it is noisy too. Neither one should move the wheels. It does not know well enough to drive.",
          "You can mount the phone a little away from the motors and it may get less wrong. Test by spinning the plank slowly and watching the heading. If it jumps, believe the jump: the number is not for steering. Do not add a calibration dance and then trust it in a ditch.",
          "The camera still points where the camera points. Turn until the picture shows the path. That is the heading that matters."
        ]
      },
      {
        id: "a-bump-is-not-a-crash-sensor",
        heading: "A bump is not a crash sensor",
        body: [
          "An accelerometer spike is a guess that something hit hard enough to move the phone. A foam mount, a soft body, or a phone strapped in a thick case will hide jolts that still matter. A pothole and a curb can feel the same, or like nothing.",
          "The face reacts. The event can show up for the operator. The wheels do not automatically reverse. Nobody programmed a conscience into the spike. You still have to stop.",
          "A slow push into a wall may never spike. The motors will stall, the current will rise, and the picture will be a close-up of paint. That is your cue. The phone may stay happy the whole time.",
          "Flip, a large tilt, is a different guess. If the plank is on its side, the phone may say so. If the phone fell off and the plank did not, it will say the phone's story, not the plank's.",
          "Real bumpers are switches on the corners. This body does not have them until you add them. Until then, drive like the only bumper is your eyes, late."
        ]
      },
      {
        id: "kevins-face",
        heading: "Kevin's face",
        body: [
          "The phone's screen is Kevin's face, mint with ink eyes, and it is for the people standing next to him. His mood follows what the phone knows, most important first:",
          {
            list: [
              "**Dizzy** (on his side, swirly eyes) and **Scared** (a bump).",
              "**Worried** for five seconds when the motor board drops.",
              "**Hello** when an operator arrives, **Talking** while your voice plays, **Listening** with the head tilted.",
              "**Excited** at full speed, **Focused** while driving, with his eyes looking into the turn.",
              "**Tired** when the battery is under 15 % or the phone runs hot.",
              "**Happy**, **Searching**, **Bored**, and **Sleeping** after two minutes alone."
            ]
          },
          "Scared does not mean the motors are running wild. Scared means something the phone thinks you should see: the board went quiet, or it felt a hit. The wheels should already be in their stop rules. Look at the cause. Do not only look at the eyes.",
          "The face is not a touch steering wheel. Driving happens in the browser. Poking the eyes does not turn left.",
          "If the face is gone and the screen is black, the phone slept or the app was stopped. That is not a mood. That is the camera being off."
        ]
      }
    ]
  }
];
