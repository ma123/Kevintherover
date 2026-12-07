import type { Article } from "./types.ts";

export const crossingArticles: readonly Article[] = [
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Will Kevin drive himself?",
        a: "No. A person drives the whole way through the phone's camera. There is no autonomy in the first crossing."
      },
      {
        q: "When is the crossing?",
        a: "The target is May 2027. The front page and the email list announce the real date once a kilometre on the real surface is boring."
      }
    ],
    replaces: [
      "a-shelf-camera-cannot-make-the-trip",
      "from-a-parked-phone-to-the-next-village",
      "one-kilometre-is-the-rehearsal",
      "watch-the-crossing-live"
    ],
    slug: "point-to-point-for-a-robot",
    cluster: "crossing",
    title: "Kevin's 3.9 km crossing: what a point-to-point robot trip takes",
    description: "Why driving a small robot from one village to the next is harder than a loop: GPS as a progress mark, the rehearsal kilometre, watching live, and the build order.",
    summary: [
      "Point-to-point means the start and the finish are different places. Quitting halfway leaves the robot in a field.",
      "A person drives by the camera. GPS marks progress; it does not steer.",
      "Before the full route: a kilometre out and back, on the real surface, on the SIM.",
      "The order is camera on a shelf → hallway → driveway on the SIM → a field → the village."
    ],
    intro: [
      "A lot of robots are demonstrated in a circle. They start where they finish, and the video cuts before the battery does. Point-to-point is ruder. The start and the end are different places, and the machine is in the wrong village if it quits halfway.",
      {
        figure: "crossing-map",
        caption: "Village A to village B: 3.9 km of grass, field tracks, and ditches, driven by a person through the phone's camera."
      }
    ],
    sections: [
      {
        id: "the-two-points",
        heading: "The two points",
        body: [
          "For this project the points are specific. One Slovak village, the next village, fields in between, 3.9 km. A person drives. Other people can watch. The [front page](/) tracks the kilometres actually driven.",
          "The phone reports where it thinks it is. The driver uses the camera. GPS is the progress mark, not the steering wheel. Arriving is a picture of the destination and a pin that agrees, not a pin alone.",
          "Nothing in the software plots a route and follows it. There is no autonomy in the first crossing. Point-to-point here is a job for a driver, with stops that actually stop."
        ]
      },
      {
        id: "why-a-shelf-camera-cannot-make-the-trip",
        heading: "Why a shelf camera cannot make the trip",
        body: [
          "It is tempting to treat the camera and the trip as one feature list. They are not. A phone aimed at a door can be excellent and still be in the wrong village at the end of the day, because it never moved.",
          "The mission needs wheels, a motor pack, a surface the body can cross, and a SIM that survives the route. None of those are required to watch a pet. Adding them does not make the pet camera worse. It makes a different machine that happens to share a head.",
          "Same phone. Different ask. Do not buy wheels for a problem that was only a view of a room."
        ]
      },
      {
        id: "from-a-parked-phone-to-the-next-village",
        heading: "From a parked phone to the next village",
        body: [
          "The sensible order is boring. First the phone as a camera on a shelf, so you know pairing, picture size, and voice. Then the phone on a plank in the workshop, so you know stop. Then the driveway on the SIM, so you know delay. Then a field you can walk out of. Then, maybe, the other village.",
          "Skipping to the village is how you learn about ditches with an audience. The software will stop the wheels. It will not carry the plank home.",
          "Parked to rolling is a hardware change. Rolling to arriving is a route, a pack, and a day of attention. The phone is ready earlier than the route is.",
          {
            table: {
              caption: "Kevin's plan as published on the front page. Months are targets; robots slip.",
              head: [
                "Chapter",
                "Months",
                "What gets proven"
              ],
              rows: [
                [
                  "1. Waking up",
                  "Nov–Dec 2026",
                  "A home on the internet, an app, the camera"
                ],
                [
                  "2. A body",
                  "Dec 2026–Feb 2027",
                  "A printed body, a motor board, the first metres, turning, the yard"
                ],
                [
                  "3. Leaving home",
                  "Mar 2027",
                  "No Wi-Fi, a new brain, the first 500 m"
                ],
                [
                  "4. Distance",
                  "Apr 2027",
                  "Kilometres, breakdowns, learning to think"
                ],
                [
                  "5. The crossing",
                  "May–Jun 2027",
                  "A date, a rehearsal, the live mission"
                ]
              ]
            }
          }
        ]
      },
      {
        id: "one-kilometre-is-the-rehearsal",
        heading: "One kilometre is the rehearsal",
        body: [
          "One kilometre on the real surface, on the SIM, with the real pack, teaches the data, the heat, the grass, and the delay. It also teaches whether your stop still stops after twenty minutes of vibration. A bench test will not.",
          "Turn around at the kilometre even if everything feels fine. Coming back is the other half. A robot that only goes out is a robot you fetch.",
          "Write down what failed, in boring words: cable snagged, picture too sharp for the SIM, left wheel hotter than the right. Fix one thing. Repeat the kilometre. Do not stack a longer route on an unfixed fault.",
          "When a kilometre is dull, you have earned a longer line. Not before."
        ]
      },
      {
        id: "watching-while-it-happens",
        heading: "Watching while it happens",
        body: [
          "The point of the mission is that other people can come along. They see the picture the phone is sending and where the phone says it is. They do not get a polished edit. A muddy lens is a muddy lens.",
          "Watching spends the phone's data just as driving does. A crowd of sharp pictures is a crowd of calls. The small picture is how a weak signal still lets someone see that the robot is in a field and moving, or not moving.",
          "There is no replay baked into the page. If you looked away, you missed that minute. The story of the trip is whatever was live, plus whatever someone chose to record on their own side.",
          "A spectator is not a second driver unless they are on the account and you handed them the controls. Seeing is not steering. The stop rules still belong to the driver and to the robot.",
          "Between attempts, finished trips are recorded on the phone and uploaded afterwards: route, distance, moving time, lowest motor-pack voltage, and link drops. Those are what the [arrival estimator](/tools/when-will-kevin-arrive) starts from."
        ]
      },
      {
        id: "planning-your-own",
        heading: "Planning your own",
        body: [
          {
            list: [
              "Pick two points you can walk, and walk them: [planning the route](/articles/walk-the-route-before-the-robot).",
              "Budget the pack and the data for the round trip, not the heroic half: [battery runtime](/tools/robot-battery-runtime-calculator), [mobile data](/tools/robot-mobile-data-calculator).",
              "Write the abort list and the rescue plan before the day: [crossing day checklist](/articles/decide-the-abort-before-you-start)."
            ]
          },
          {
            callout: "Guess where Kevin breaks down on the way: [one guess per person](/tools/where-will-kevin-break-down), no account needed.",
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
        q: "Can I use a satellite map instead of walking?",
        a: "To draft, yes. Maps do not show gates, mud, signal, or who minds a camera crossing their land."
      },
      {
        q: "Is it legal to drive a camera robot across fields?",
        a: "That depends on the country and the landowner. Ask the owner, keep the camera on the ground ahead, and stay off public roads. This is not legal advice."
      }
    ],
    replaces: [
      "grass-mud-and-ditches",
      "a-closed-gate-ends-the-trip",
      "a-cattle-grid-is-not-a-path",
      "tractors-are-the-traffic",
      "tell-people-before-you-roll-through"
    ],
    slug: "walk-the-route-before-the-robot",
    cluster: "crossing",
    title: "Planning an off-road robot route: grass, ditches, gates, cattle grids, and tractors",
    description: "Walk the route before the robot does. What a small robot cannot cross, what to note on the walk, and how to share the fields with farm traffic, animals, and people.",
    summary: [
      "Walk it with the phone and SIM you will use; mark dead spots, gates, grids, and ditches.",
      "Grass and mud stall one side first, which looks like a surprise turn.",
      "A closed gate or a cattle grid ends the route. Find another one on foot.",
      "Roads are not routes for this body. People and animals get priority, always."
    ],
    intro: [
      "A map is a rumor about fences. Walk it. A path that looks public can be a farm track with a gate, a dog, and a person who did not ask for a plank with a camera. The walk is both the permission and the survey.",
      {
        figure: "route-hazards",
        caption: "What to mark on the walk: signal dead spots, gates, cattle grids, ditches, roads, and soft ground, with the detours around them."
      }
    ],
    sections: [
      {
        id: "what-to-note-on-the-walk",
        heading: "What to note on the walk",
        body: [
          "Carry the phone you will actually use, on the SIM you will actually use, and open the picture a few times along the walk. Where it will not connect, the robot will stop being a robot and start being luggage you are not there to pick up.",
          "Note mud, tall grass, and any stair or cattle grid. The body you have does not do those. A route that avoids them is the route. A route that 'probably' avoids them is a recovery walk.",
          "Time the walk. A person's hour is not the robot's hour. If you cannot bear the walk twice, you will not enjoy the drive once.",
          "Then shorten the first attempt. The long version is the mission. The first version is the part you already walked and can still see.",
          {
            table: {
              head: [
                "Note",
                "Why it matters"
              ],
              rows: [
                [
                  "Signal on the phone at deck height",
                  "No signal: the wheels stop, the robot waits for you"
                ],
                [
                  "Gates and who owns them",
                  "The robot cannot open them; you need permission"
                ],
                [
                  "Cattle grids, plank bridges with gaps",
                  "Wheels fall in; the deck grounds"
                ],
                [
                  "Ditches and ruts",
                  "High-centering ends the run"
                ],
                [
                  "Tall or wet grass, mud",
                  "Motor stalls, overheating, surprise turns"
                ],
                [
                  "Roads and farm tracks",
                  "Traffic that cannot see a small robot"
                ],
                [
                  "Your walking time",
                  "The robot's time is longer"
                ]
              ]
            }
          }
        ]
      },
      {
        id: "grass-mud-and-ditches",
        heading: "Grass, mud, and ditches",
        body: [
          "Indoor robots float across tile and then meet a rug. Outdoor ones meet grass, which is a rug that grabs. Wet grass is worse. The motors that seemed strong on a workshop floor will slow down, heat up, and stall one side, and a stall on one side is a surprise turn.",
          "Mud hides the difference between a soft patch and a hole. The camera sees a dark smear. Sound helps: a sudden quiet from one wheel means it is spinning, not rolling. Stop. Reverse. A stuck throttle digs a grave.",
          "Ditches look low until the plank is the same width as the gap. High-centering on the deck, with both wheels in the air, is a classic end. Clearance matters more than top speed. Larger wheels, a higher deck, and the honesty to go around.",
          "The failsafe will not pull you out. It will only stop you digging. Recovery is a person, or a careful reverse while you can still see."
        ]
      },
      {
        id: "a-closed-gate-ends-the-trip",
        heading: "A closed gate ends the trip",
        body: [
          "A map draws a path through a gate as if the gate were air. It is a fence with a hinge. The plank has no arm. It will stop against the bars, or it will try, and the stall will heat the driver while the picture fills with metal.",
          "The walk before the drive is when you find the gate, and when you learn whether it is yours to open. If you did not open it on the walk, you will not open it from the browser. Turning around is the success. Pushing is how you leave paint and a hot motor.",
          "A gate that was open in the morning can be shut at noon. The abort rule should include 'the way is closed.' Coasting into it is not a plan. Stop while you still have room to spin.",
          "Do not steer along the fence looking for a gap you did not walk. The gap is a ditch until you have seen it with your own feet. "
        ]
      },
      {
        id: "a-cattle-grid-is-not-a-path",
        heading: "A cattle grid is not a path",
        body: [
          "From the camera a cattle grid looks like a texture. From the wheels it is a series of gaps. A wheel smaller than the gap falls in. A deck as wide as the pit sits down and the wheels spin. It is the obstacle people do not count because sheep cross it.",
          "You will see it late, because the picture is late. The abort list should already say 'grid.' Discovering the word at the edge is how the caster drops and the day becomes the rescue walk.",
          "Bridges with wide planks can be fine. Bridges with gaps are grids. Walk them. A walk that hops across is not a route for a plank that cannot hop.",
          "Do not test the grid at speed to 'get a run up.' Speed is how a stuck wheel becomes a bent motor. Stop, look, and take the long way if one exists. If none exists, the route is wrong."
        ]
      },
      {
        id: "tractors-are-the-traffic",
        heading: "Tractors are the traffic",
        body: [
          "The robot is small, quiet, and late to react. A driver of a tractor is looking at the field, not at a plank. You will not win that meeting with a sticker or a bright phone screen. The route should not be the road.",
          "Crossing a quiet lane is a human job. Someone stands where they can see both ways, the robot waits, the person says when. Doing it from the browser, around a blind hedge, is how a rehearsal hits a vehicle. The abort list includes the road. Use it.",
          "Animals are the other traffic. A dog, a herd, a horse. Stop and let the person who is there speak. Do not drive at them because the picture is interesting. ",
          "Dawn and dusk make you harder to see and the camera worse. Daylight is already the rule. Traffic is a second reason. A low sun in a driver's eyes is not a charming video.",
          "If the only route shares a road, it is not a route for this body yet. Change the route. Do not change the stopping distance you do not have."
        ]
      },
      {
        id: "tell-people-before-a-camera-rolls-through",
        heading: "Tell people before a camera rolls through",
        body: [
          "The mission is a crossing, not a right to film whoever is outside. Point the lens at the ground ahead when people are close. Stop and talk if someone asks what it is. The face on the phone is easier to explain than a hidden lens.",
          "Private land is not a path just because the map drew one. The walk before the drive is when you find that out, from a person, not from a robot stuck behind a gate.",
          "Do not drive it at animals or at children because the picture is funny. The hallway rules still apply in a lane, with more witnesses.",
          "If the honest route is 'not through that village today,' then that is the route. The mission can wait a day."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "What should be on the abort list?",
        a: "Phone too hot to touch, frozen picture, a gate, a road, animals, a person who objects, a sagging motor pack, and any weather you already said cancels the day."
      },
      {
        q: "How much spare battery should I bring?",
        a: "Enough for the return trip, or a planned swap. The [battery runtime calculator](/tools/robot-battery-runtime-calculator) gives the driving time; halve your confidence outdoors."
      }
    ],
    replaces: [
      "weather-that-cancels-the-day",
      "daylight-for-the-first-attempt",
      "charge-both-packs-the-night-before",
      "a-rescue-plan-for-a-stuck-plank",
      "someone-meets-it-at-the-far-end"
    ],
    slug: "decide-the-abort-before-you-start",
    cluster: "crossing",
    title: "Robot crossing day checklist: weather, batteries, abort rules, and the rescue",
    description: "The day-of checklist for a long robot drive: charge both packs, check the weather, start in daylight, write the abort list, and plan who fetches the robot.",
    summary: [
      "Night before: charge the motor pack and the phone, label the connectors.",
      "Cancel for rain, heat you can feel on the phone, strong wind, or deep mud.",
      "Write the abort list before you start and give it to the person who can walk out.",
      "Someone with hands meets the robot at the far end, at an agreed time."
    ],
    intro: [
      "The software can stop the wheels. Everything else on a long drive is preparation and the discipline to turn around. This is the checklist, followed by the reasoning behind each line.",
      {
        list: [
          "Night before: both packs charged, connectors labelled, phone healthy and not swollen.",
          "Morning: weather check. Dry, not hot, not windy. Walk the first stretch if it rained yesterday.",
          "Start early enough that a failure still has daylight for the walk back.",
          "Motor switch off while carrying; air test at the start; then the ground.",
          "Abort list read aloud to the rescuer. Either of you can call it.",
          "Far-end person in place, with a time after which they come looking.",
          "Afterwards: rewrite the list from what actually happened."
        ],
        ordered: true
      }
    ],
    sections: [
      {
        id: "decide-the-abort-before-you-start",
        heading: "Decide the abort before you start",
        body: [
          "In the moment, every failure feels like a thing you can nudge past. That feeling is how a rehearsal becomes a stuck plank. The list is boring on purpose: phone too hot to touch, picture frozen, gate, open road, animal, a person who does not want a camera rolling at them, a pack that sags, weather you already said would cancel the day.",
          "Read the list to the person who can walk out and get it. They should be allowed to call the abort too. A driver alone on a call will bargain. A second voice with the list will not.",
          "Turning around is a completed test. You learned the distance you can actually do. Nothing demands that today be the day.",
          "Do not add 'unless it looks fine' under every line. That clause is how the list dies. If you want a judgment call, write one line that is a judgment, and keep the rest binary.",
          "Afterward, change the list from what actually happened, not from the story you preferred. The next attempt starts from the new list."
        ]
      },
      {
        id: "weather-that-cancels-the-day",
        heading: "Weather that cancels the day",
        body: [
          "Rain on this hardware is a no: water, fogged lenses, and a picture you cannot steer by. Mud from yesterday's rain can be a no as well. Walk it. If you sink, the plank sinks.",
          "Heat that you can feel on the phone before you start is a no. A thermal limit halfway is a stuck robot in the sun, which is the worst place to debug a phone.",
          "Wind that you cannot stand in is a tip risk on a tall mount. Lay the plan down rather than proving the mast.",
          "A grey, dry, cool day is perfect. You do not need a poster sky. You need a picture of the ground and a pack that will last the out-and-back.",
          "Cancelling is part of driving. The mission is still there tomorrow. The plank does not get a vote."
        ]
      },
      {
        id: "the-first-attempt-is-in-daylight",
        heading: "The first attempt is in daylight",
        body: [
          "The phone has no night vision. On a dark lane the picture is useless, the delay is still there, and the obstacles are the same ditches. Add light and you light a bubble around the lens, which is not a road.",
          "Daylight also means you can find it when the call dies. A dark field plus a silent phone is a search. A noon field plus a silent phone is a walk to a shape you can see.",
          "Heat is the daylight tax. Do not leave the phone in a closed car first, and do not bolt it under a clear cover that turns into a greenhouse. Sun on an open mount, with air, is the version to test.",
          "Start early enough that a failure still has light left for the walk back. A departure that 'should' finish at dusk has no margin."
        ]
      },
      {
        id: "charge-both-packs-the-night-before",
        heading: "Charge both packs the night before",
        body: [
          "[Two batteries](/articles/separate-battery-for-the-motors) means two chargers the night before. Charge the motor pack. Charge the phone's own pack. Label the connectors in daylight so the morning is not a puzzle on the grass.",
          "A phone that starts at 40 percent will spend the attempt negotiating with its own shutdown, screen on, radio busy. A motor pack that starts tired will sag when the grass gets thick, and the board link will flap. Neither failure is mysterious. Both are the night before.",
          "Do not charge a swollen phone and call it ready. That is a stop, not a checklist item. A healthy phone, warm but not hot, is the one you take.",
          "Put the switch where you can reach it, and leave the motors off while you carry the plank to the start. A stick bumped in the car should not be a drive. The habit is: off until the air test, then the ground.",
          "If one pack is not full, the attempt is a rehearsal, and the rehearsal kilometre is the right length. Do not rename it the mission because you are already dressed."
        ]
      },
      {
        id: "have-a-way-to-go-and-get-it",
        heading: "Have a way to go and get it",
        body: [
          "Stuck is the normal failure: a rut, a dead motor pack, a SIM that vanished, a phone that overheated. The wheels coast or hold S. The body stays where it was. Someone walks to that place. That someone should exist before you start.",
          "Share the rough line you walked, and the time you expect to be done. A live viewer can tell you it looks stuck. A viewer cannot lift it. A viewer is not the rescue.",
          "Bring a way to carry it. The plank is heavier than the idea of the plank, once it has a motor pack. If you cannot carry it, the route is too ambitious for this body.",
          "Do not send it further than you are willing to walk at dusk. The night limit applies to the rescue too. A headlamp on a search is a worse plan than a shorter day.",
          "The first successful outings end with the robot back in your hands, not with a story about a place you have not been yet."
        ]
      },
      {
        id: "someone-meets-it-at-the-far-end",
        heading: "Someone meets it at the far end",
        body: [
          "A rescue is for a robot that got stuck. The far end is for a robot that made it. The plank is still heavy, still in a place you are not, and still a camera. Someone you trust should be there, know what it looks like, and know the switch. They are not a surprise you invent by texting from the ditch.",
          "Driving back doubles the day, the data, and the heat. If the plan was one way, say so, and make the meeting the plan. If the plan was a round trip, the packs have to be sized for the round trip, not for the heroic half.",
          "A watcher on the call can tell the person at the far end that the dot is close. The watcher cannot lift. Do not staff the far end with a browser only.",
          "Agree a time after which they come looking even if the call is quiet. Silence is the failure mode the failsafe chooses. It looks like a robot that vanished. A clock turns it back into a walk.",
          "Arriving is the ambition. Arriving includes a pair of hands."
        ]
      }
    ]
  }
];
