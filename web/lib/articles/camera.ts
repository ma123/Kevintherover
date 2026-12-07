import type { Article } from "./types.ts";

export const cameraArticles: readonly Article[] = [
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Do I need an app on the viewing device?",
        a: "No. You watch and talk from a browser. Only the camera phone runs the Android app."
      },
      {
        q: "Can I watch from an iPhone?",
        a: "Yes, from Safari or Chrome. The iPhone is the viewer. The camera itself has to be an Android phone, because there is no iOS build of the camera app."
      },
      {
        q: "Does it work when I am away from home?",
        a: "Yes. The phone and your browser only need internet access. On strict networks a relay forwards the call, which adds some delay."
      },
      {
        q: "Is the stream encrypted?",
        a: "Yes. WebRTC encrypts media end to end between the phone and the browser (DTLS-SRTP). A relay forwards encrypted packets it cannot read."
      }
    ],
    replaces: [
      "security-camera-no-monthly-fee",
      "cloud-camera-vs-direct-stream",
      "phone-camera-apps-that-upload",
      "private-phone-camera-stream",
      "one-watcher-at-a-time",
      "parked-camera-same-platform",
      "front-or-back-phone-camera"
    ],
    slug: "old-android-phone-security-camera",
    cluster: "camera",
    title: "Old Android phone as a security camera: how it works, what it costs, and its limits",
    description: "Turn a spare Android phone into a private security camera you watch from a browser: how the direct stream works, pairing, costs, camera choice, and honest limits.",
    summary: [
      "An Android 8+ phone, a charger, and a browser on another device are all you need.",
      "The picture goes phone-to-browser as a live WebRTC call. No cloud archive, no monthly video plan.",
      "Only the account that claimed the phone with its pairing code can open the picture, one viewer at a time.",
      "It is a live view with two-way talk. It does not record, alert on motion, or see in the dark."
    ],
    intro: [
      "A spare Android phone already has every part a home camera sells you: a lens, a microphone, a speaker, a radio, and a battery to ride out a blink in the power. What it usually lacks is a private way for you to look in without handing the picture to somebody's cloud. That missing piece is the whole of this guide.",
      "It is the same app and the same phone that later grows wheels and becomes [Kevin the Rover](/). On a shelf, nothing is attached to the motor board, and the phone is simply a camera. This page explains how that camera works, what it costs, who can open it, and where it is the wrong tool. The practical steps are in the [setup checklist](/articles/set-up-an-old-phone-as-a-camera)."
    ],
    sections: [
      {
        id: "what-you-need",
        heading: "What you need",
        body: [
          {
            list: [
              "An Android phone or tablet running **Android 8 or newer** with a working back camera. Not sure? Run the [old phone check](/tools/is-my-old-phone-good-enough).",
              "A charger and a cable that reaches a socket. A camera phone keeps its screen and radio awake, so it lives on power.",
              "Wi-Fi or a SIM with data at the phone's end, and any modern browser at yours (laptop, tablet, or a phone you carry, iPhone included).",
              "An operator account on this site, signed in by email link or Google, to claim the phone."
            ]
          },
          "You do not need a hub, a hard drive, a port opened on the router, or a second app on the viewing side. The browser is the viewer."
        ]
      },
      {
        id: "how-the-picture-reaches-you",
        heading: "How the picture reaches you",
        body: [
          {
            figure: "camera-stream-path",
            caption: "A cloud camera routes every frame through a company's servers. Here the phone and the browser make a direct call; the site only introduces them, and a relay forwards packets when a network refuses a direct path."
          },
          "Cloud cameras are built so the camera and you never have to find each other. Both of you talk to the company's servers. That is why they work from any network, and why the company can keep the recording, and why you pay them.",
          "A direct stream is the other shape. The phone and the browser set up a call. Once the call exists, the picture does not need a video server in the middle. Signaling, the little introduction that helps them meet, is separate and short-lived. The picture itself is the call.",
          "Both can work when you are away from home. The phone uses Wi-Fi or its SIM. Your browser uses whatever you have. A relay (TURN) helps when a strict network will not let the two sides meet. The relay forwards packets. It is not a place where the day is stored.",
          "In numbers: the small picture is 320×240 at 10 frames a second and about 150 kbps; the sharp picture is 1280×720 at 24–30 fps and up to 1.5 Mbps. You switch between them in the browser while the call is up. The [data guide](/articles/how-much-data-a-watch-uses) turns those into megabytes."
        ]
      },
      {
        id: "who-can-open-the-picture",
        heading: "Who can open the picture",
        body: [
          "A camera you can leave at home is only useful if the neighbors cannot open it. This one does not publish a secret URL and hope. The phone signs in as itself. It shows a short code. You type that code from the account you use in the browser. After that, the phone belongs to that account.",
          "Someone who is not signed in as you does not get the call. Someone who is signed in as you does, from mission control, the same place a robot would appear. A parked camera and a rolling robot check in the same way. The difference is whether anything is attached to the wheels.",
          "The code expires. If you wait too long, the phone shows a new one. That is deliberate. A code scribbled on a whiteboard last month should not still open the hallway.",
          "Do not send the code to a group chat if you would not hand those people your house key. Once they claim it, it is theirs until you remove it. You can remove a robot you own. Do that if the code went to the wrong person.",
          "One more rule: one viewer at a time. The phone holds a single call. When a second browser opens it, the phone answers \"busy\" and that browser can choose **Take over here**, which ends the first viewer's call. If the whole family wants to look, decide who holds the view.",
          "The account can own several phones. Each phone still has its own single call. Two phones can be watched by two browsers. One phone cannot.",
          "More on codes, sign-in, and removing a phone you gave away: [pairing and account safety](/articles/pair-a-phone-with-a-code)."
        ]
      },
      {
        id: "no-monthly-fee-and-what-that-costs-you",
        heading: "No monthly fee, and what that costs you",
        body: [
          "Most cheap cameras are cheap because the fee comes later. The fee is for storing video on someone else's disk and for the app that shows it. Skip the storage and the picture does not need that company.",
          "Here the phone is the camera and the browser is the screen. The bits go from one to the other. There is no archive sitting in an account you can forget to cancel. If you are not watching, you are not paying a video bill, because there isn't one.",
          "You still pay for electricity and for whatever network the phone uses. On home Wi-Fi that is the internet you already have. On a SIM, watching spends mobile data for as long as the picture is up. A smaller picture spends less.",
          "The trade is honest. No fee means no month of recordings to scrub through after a break-in. It means you look when it matters, or you leave the tab open while you are out. If you need a hard drive of the last fourteen days, buy a recorder. This is the live view.",
          "If you need a clip, the person at the browser can use their own computer's screen recorder, knowingly, for that minute. That recording is theirs. It is not a feature of the phone, it is not evidence the product stored, and it stops when they stop.",
          {
            table: {
              caption: "Honest comparison. Pick the column whose missing features you can live without.",
              head: [
                "",
                "Old phone (this project)",
                "Typical cloud camera"
              ],
              rows: [
                [
                  "Hardware cost",
                  "A phone you already own",
                  "€25–150 per camera"
                ],
                [
                  "Monthly fee",
                  "None",
                  "Often €3–10 for history and alerts"
                ],
                [
                  "Where video goes",
                  "Straight to your browser",
                  "Company servers"
                ],
                [
                  "Recording",
                  "None",
                  "Days to weeks of clips"
                ],
                [
                  "Motion alerts",
                  "None",
                  "Yes"
                ],
                [
                  "Night vision",
                  "No (needs room light)",
                  "Usually infrared"
                ],
                [
                  "Two-way talk",
                  "Yes, hold to talk",
                  "Usually"
                ]
              ]
            }
          }
        ]
      },
      {
        id: "back-camera-or-front-camera",
        heading: "Back camera or front camera",
        body: [
          "Phones have two honest options and a lot of marketing names. The back camera is the main one: more detail, usually a wider useful view, the one you want aimed at a door. The front camera is the one above the screen, wider in a selfie way, and easier to aim if the phone is lying in a stand facing the room.",
          "If you can spare a little shelf and a cable, use the back camera. You will see faces and door handles more clearly. Switch in the browser when the call is up. The phone turns the other lens on. On phones that can run two cameras at once (many Android 11+ models), the other camera also appears as a small 320×240 picture in the corner, so you can see both directions. Older phones show one at a time.",
          "The front camera earns its place when the stand only works screen-forward, or when you want to see the phone's own preview and the room in the same glance while you set the shot. Then leave it. Walking over to flip the phone is the other switch."
        ]
      },
      {
        id: "talking-back",
        heading: "Talking back",
        body: [
          "The phone's speaker and microphone join the same call as the picture. You hear the room all the time; you hold a button (or the T key) to talk, and your voice comes out of the phone. That is what makes a phone better than a mute camera for a pet, a porch, or a child's room. Echo, volume, and placement are covered in [two-way audio through a phone](/articles/two-way-audio-phone-camera)."
        ]
      },
      {
        id: "when-a-phone-is-the-right-camera-and-when-it-is-not",
        heading: "When a phone is the right camera, and when it is not",
        body: [
          {
            list: [
              "**Good fit:** checking a room, a door, a pet, or a parked car when you choose to look; talking to someone in that room; a free, private camera for a flat or a cottage with power and signal.",
              "**Wrong fit:** you need yesterday's footage, a push when someone moves, a picture in the dark, a recorder (NVR) feed, or a camera outdoors in the weather."
            ]
          },
          "The second list is long enough to have its own page: [what an old phone camera cannot do](/articles/what-a-phone-camera-cannot-do). If those gaps are fine, the next step is the [setup checklist](/articles/set-up-an-old-phone-as-a-camera), then picking a spot from [where an old phone camera works](/articles/where-to-use-an-old-phone-camera).",
          {
            callout: "Kevin's camera opened for the first time in episode 2, \"I can see\": an app of his own, a pairing code, and mission control in a browser. That is exactly this setup, before any wheels were attached.",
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
        q: "Why does the picture die an hour after I leave?",
        a: "Almost always a battery saver or vendor 'optimiser' closing the app. Allow the app to ignore battery optimisation and keep the notification. Heat is the second suspect."
      },
      {
        q: "Can I use the phone with the screen off?",
        a: "No. With the screen off, Android's Doze mode can cut the network and the camera. Dim it instead."
      },
      {
        q: "Does the phone need its SIM?",
        a: "Only if it will not have Wi-Fi. A SIM is the backup for places where Wi-Fi is weak or the router may lose power."
      }
    ],
    replaces: [
      "reset-the-old-phone-first",
      "phone-camera-plugged-in",
      "the-screen-has-to-stay-awake",
      "mount-the-phone-as-a-camera",
      "the-picture-should-be-upright",
      "zoom-is-a-crop",
      "do-not-hide-the-phone",
      "old-android-tablet-as-a-camera",
      "cracked-screen-still-a-camera",
      "one-room-one-phone"
    ],
    slug: "set-up-an-old-phone-as-a-camera",
    cluster: "camera",
    title: "Set up an old phone as a camera: a step-by-step checklist",
    description: "Reset the phone, keep it powered and awake, mount it so the picture stays level, and test it properly. The checklist for turning a spare Android into a fixed camera.",
    summary: [
      "Factory reset first, then install the app and claim the phone with its pairing code.",
      "Run it from a charger, let the app ignore battery optimisation, and leave the notification alone.",
      "Clamp the phone, aim it from the browser, and keep it visible and ventilated.",
      "Test for half an hour, not one minute. Sleep and heat problems show up late."
    ],
    intro: [
      "Most failures of a phone camera happen in the first evening and have nothing to do with the stream: a phone that falls asleep, a clamp that nods, a cupboard that cooks it. This checklist is the order that avoids them. Read [how the camera works](/articles/old-android-phone-security-camera) first if you have not."
    ],
    sections: [
      {
        id: "the-checklist",
        heading: "The checklist",
        body: [
          {
            list: [
              "Factory reset the phone and sign in to the store only as far as installing the app needs.",
              "Install the app, grant camera, microphone, notifications (and location, Bluetooth if it may become a robot), and allow it to ignore battery optimisation.",
              "Claim the phone: type the code it shows into your account in the browser.",
              "Plug it in near where it will live, with a cable that has slack.",
              "Mount it in a clamp or stand, not against a book.",
              "Open the picture in the browser and aim from there. Check the picture is upright.",
              "Silence notifications and ringer, set media volume low.",
              "Leave the room for 30 minutes, then check from another network."
            ],
            ordered: true
          }
        ]
      },
      {
        id: "1-reset-the-phone",
        heading: "1. Reset the phone",
        body: [
          "The phone will sit in a room other people can pick up. Everything that was on it for daily life is now in that room: photos, chats, saved passwords if you were careless. Factory reset first. Sign the stores back in only as far as you need to install the app.",
          "The app itself signs in as an anonymous device and keeps that identity. It is not your personal login. You claim it from the browser with your real account. Those are two different sessions on purpose.",
          "Remove the SIM's old personal use if this phone is now a fixture, or leave the SIM if the fixture needs the mobile network. Either way, turn off the things that pop onto the screen: messages, social apps, backup nags. A text banner across a camera is a mess, and a tap from a guest can open your life.",
          "Set a screen lock you can remember, and tell the household how to wake it if the app needs a grant again. A lock you forget is a camera you cannot fix without wiping it, which mints a new device identity and a new pairing."
        ]
      },
      {
        id: "2-power-plan-on-a-cable",
        heading: "2. Power: plan on a cable",
        body: [
          "Video, a bright screen, and a radio awake will empty a phone that used to last a day in a pocket. As a camera, plan on a cable. A short cable to a nearby outlet beats a battery you meant to check.",
          "Leave the screen on only as bright as you need, or as dim as the app allows, so the phone is not heating itself for nobody in the room. The person watching is somewhere else. The screen is a local preview, not the product.",
          "Old batteries swell, and they hate being held at 100 percent in a hot spot. If the phone is years old, do not bury it under a cushion while it charges. Give it air. If it gets hot enough to warn you, it will also get hot enough to stop the camera. Heat and swollen batteries have their own page: [heat, cold, and battery safety](/articles/phone-camera-heat-cold-and-battery-safety)."
        ]
      },
      {
        id: "3-keep-it-awake",
        heading: "3. Keep it awake",
        body: [
          "Phones are built to sleep, and a sleeping phone drops the camera and the radio. The app holds the screen on for that reason. You should see the face, or the pairing code, not a black glass.",
          "Battery savers, vendor 'optimizers,' and a locked-down work profile will close that anyway. If the picture dies an hour after you leave, look at those settings before you blame the network. Allow the app to run, and allow it to ignore the saver.",
          "The screen being on costs power. That is why the phone lives on a charger. Dim the brightness so the phone is not a lamp, but do not let the system turn the screen off.",
          "The notification is how Android knows the work is ongoing. Its button reads **Standby** (or **Wake** while on standby). Standby turns the camera, microphone, and sensors off but keeps the phone reachable, so you can wake it again from the browser. The phone also goes to standby by itself after 10 minutes with no viewer, and wakes when you open it. Swiping the notification away is not the same as pressing the button; leave it.",
          "Test by leaving the room for half an hour, not by watching for a minute and calling it done. Sleep bugs show up late."
        ]
      },
      {
        id: "4-mount-it-so-the-picture-stays-put",
        heading: "4. Mount it so the picture stays put",
        body: [
          {
            figure: "phone-mount",
            caption: "Hold the phone by its edges in a clamp, keep the lens, mic, and speaker clear, leave air behind it, and give the cable a slack loop so it never carries weight."
          },
          "The first mount is a book and a shelf. It works until a door slam walks the phone. A clamp on a shelf pin, or a small tripod, stops that. You do not need a camera cage. You need the lens to stay where you pointed it.",
          "Aim with the back camera if you can. Set the shot while you watch the browser, not while you stare at the phone's screen from the side. Crouch to the lens height. A picture of the ceiling is the usual first try.",
          "Leave space around the body. A phone pressed into a corner runs hot. A phone hanging by its charge cable will eventually pull free, and the picture will aim at the floor on the way down. Clamp the phone. Route the cable with slack.",
          "Do not cover the microphone or the speaker if you want to talk. Do not cover the front if you still want to see that it is on. The mount should hold the edges.",
          "Check it a day later. Wood shelves sag. Clamps on round pipes rotate. The aim you loved will have nodded down. Fix it once and it usually stays."
        ]
      },
      {
        id: "5-aim-level-and-distance",
        heading: "5. Aim, level, and distance",
        body: [
          "Old phones disagree about which way is up, especially once the screen is forced to stay awake. Believe the browser, not the little preview in your hand. Tilt the phone, look at the call, and stop when the doorway is vertical.",
          "Switching from the back camera to the front camera flips which lens you use. It does not rotate a crooked mount into a straight one. If the book under the phone is leaning, fix the book.",
          "Phone cameras advertise zoom. On an old phone it is almost always a crop of the same sensor, then a stretch. Detail does not appear. Edges get worse. A face across a room stays a face across a room.",
          "The fix is where you put the phone. A shelf nearer the thing you care about beats a crop from the far wall. One phone cannot watch the far door and the near table in detail. That is the one-room limit, solved with a second phone, not with pinch-to-zoom.",
          {
            callout: "Move the phone closer instead of zooming. Halving the distance doubles the detail; digital zoom only stretches the pixels you already had.",
            label: "Rule of thumb"
          }
        ]
      },
      {
        id: "6-leave-it-visible",
        heading: "6. Leave it visible",
        body: [
          "Hidden cameras are a legal and a human problem, and they are also a bad fit for a phone. Phones are thick, they need air, they need a cable, and they show a face on the screen. Stuffing one into a box cooks it and fools nobody who looks twice.",
          "Tell the people who use the room. A partner, a guest, a cleaner, a parent. A camera they do not know about is how trust ends, and in many places it is not allowed in private rooms at all. This is not legal advice. It is the project's posture: the phone sits in the open, and the people who use the room know it is there.",
          "The screen can even show the face, asleep or awake, so the object reads as a thing that is on. That is a feature. Do not tape over it and call it discreet.",
          "Visible also means you can see when the cable has been unplugged. A hidden one fails quietly."
        ]
      },
      {
        id: "tablets-and-cracked-phones",
        heading: "Tablets and cracked phones",
        body: [
          "People retire tablets the way they retire phones. The camera app is an Android app. A tablet that can install it, that still has a working camera, and that is new enough, can sit on a shelf and be watched from the browser. The call does not care that the screen is larger.",
          "The larger screen is the drawback and the point. It is easier to see that the thing is awake, and it draws more power, so the charger matters even more. A tablet in a case with no air will get hotter than a bare phone. Leave the back open to the room.",
          "The picture you watch is from the camera sensor, not from the phone's display. A spiderweb across that display can still leave you a clear room in the browser. You will not be showing the cracked glass to the operator. You are showing the lens.",
          "You still have to tap the phone to grant permissions, to wake it, and to stop it. If the touch layer is dead, you cannot finish setup, and you cannot press Stop on the glass. A phone you cannot touch is a phone you should not leave in charge of a room.",
          "Look at the lens, the small glass on the back, not the big glass you read. A scratch through the lens is a permanent smear in the call. No setting repairs it. That phone is a bad camera even if the screen is flawless."
        ]
      },
      {
        id: "more-rooms-means-more-phones",
        heading: "More rooms means more phones",
        body: [
          "You pick the front or the back, not both, and not a stitch of several rooms. Point it at the thing you will actually worry about. The other rooms are unwatched, and no setting fixes that.",
          "A second retired phone is the honest expansion. Pair it separately. It shows up as its own tile. You still watch one call each, and a second browser will be needed if two people must look at two rooms together. One person can only hold one of those calls at a time, then switch.",
          "Name the phones after the rooms. 'Hall' and 'shop' beat two things both called Kevin when you are in a hurry."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Can I record the stream?",
        a: "Only on your side, with your computer's own screen recorder, knowingly. The phone and the site store nothing."
      },
      {
        q: "Will a night-mode camera app help?",
        a: "Not inside this project. Two apps cannot share the camera, and long exposures smear anything that moves."
      },
      {
        q: "Can I add the phone to my NVR or Home Assistant?",
        a: "Not as an RTSP or ONVIF camera. The video only exists as a signed-in WebRTC call to a browser."
      }
    ],
    replaces: [
      "phone-camera-night-limits",
      "the-flashlight-is-not-night-vision",
      "the-video-is-not-saved-on-the-phone",
      "no-motion-alert",
      "there-is-no-timelapse",
      "there-is-no-rtsp-address",
      "an-old-phone-is-not-a-doorbell",
      "a-phone-is-a-bad-trail-camera"
    ],
    slug: "what-a-phone-camera-cannot-do",
    cluster: "camera",
    title: "What an old phone camera cannot do: night vision, recording, motion alerts, RTSP",
    description: "An old phone makes a good live camera and a poor substitute for some others. Night, recording, motion alerts, timelapse, RTSP, doorbells, and trail cams, honestly.",
    summary: [
      "No infrared: in the dark it sees what you would see. Light the scene instead.",
      "Nothing is recorded, on the phone or anywhere else. It is a live view.",
      "No motion alerts, no timelapse, no RTSP or ONVIF address for a recorder.",
      "Not a doorbell and not a trail camera. Pair it with those if you need them."
    ],
    intro: [
      "Search results promise that an old phone can replace any camera. It replaces some. This page lists the jobs a phone running this app does not do, why, and what to use instead, so you find out here and not on the evening you needed the feature.",
      {
        table: {
          head: [
            "Feature",
            "Phone camera",
            "Use instead"
          ],
          rows: [
            [
              "See in the dark",
              "No",
              "A camera with infrared LEDs, or a lamp"
            ],
            [
              "Recording / history",
              "No",
              "A cloud camera or an NVR"
            ],
            [
              "Motion alerts",
              "No",
              "A cloud camera, an alarm sensor, a doorbell"
            ],
            [
              "Timelapse",
              "No",
              "A timelapse app writing to storage"
            ],
            [
              "RTSP / ONVIF feed",
              "No",
              "An IP camera that speaks your recorder's protocol"
            ],
            [
              "Doorbell chime",
              "No",
              "A doorbell; open the phone's view after it rings"
            ],
            [
              "Outdoor, unattended",
              "No",
              "A weather-rated camera"
            ],
            [
              "Live picture + two-way talk",
              "Yes",
              "—"
            ]
          ]
        }
      }
    ],
    sections: [
      {
        id: "night-no-infrared",
        heading: "Night: no infrared",
        body: [
          {
            figure: "night-light",
            caption: "Infrared cameras light the scene with light you cannot see. A phone has only visible light: a room lamp lights the scene, the phone's flashlight lights a short cone in front of the lens."
          },
          "Security cameras that work in the dark shine infrared light you cannot see, then use a sensor that can. A phone does not do that. Its night mode, if the old model even has one, is a longer exposure and a lot of smear. A moving person becomes a blur. A still chair might show up.",
          "What works is ordinary light. A hallway bulb, a porch lamp, the screen of a television left on. If you can see the room with your eyes, the phone probably can too. If you cannot, the phone cannot either.",
          "Do not point it at a bright lamp and hope the shadows beside the lamp will reveal themselves. Phones expose for the bright spot and crush the rest. Aim at the place you care about, and light that place.",
          "Color disappears first. Then detail. Then the picture is noise. There is no setting in this project that turns noise into a face in a field at midnight. Kevin's 3.9 km crossing has the same limit, which is why it is planned for daylight.",
          "Turn the flashlight on and you get a white cone a few metres long, a hot phone, and a battery that falls faster. Faces close to the lens may show up. A driveway will not. A field will not.",
          "Heat stacks with a window and a charger. A flashlight plus a charge plus a sunlit sill is how you thermal-limit a phone in an hour. Use the room's bulb instead. A bulb lights the scene. The flashlight lights the phone's nose."
        ]
      },
      {
        id: "no-recording",
        heading: "No recording",
        body: [
          "The usual question after the first evening is where the files went. They did not go anywhere. The picture was a live call between the phone and the browser. Neither side is a recorder in this project. There is no folder to export and no timeline to scrub.",
          "That is a different sentence from 'it does not upload to a cloud archive.' It also does not keep a private archive on the phone's own storage. A full disk, a missing SD card, or a gallery permission will not change this, because nothing is trying to write the video.",
          "This is why there is no monthly video fee. There is nothing stored to bill you for. It is also why you cannot hand yesterday to anyone. Yesterday was only live if someone was looking."
        ]
      },
      {
        id: "no-motion-alerts",
        heading: "No motion alerts",
        body: [
          "Most cameras are sold on the ping. Something moved, your pocket buzzes, you open a clip. This phone does not do that job. It does not watch the pixels for change, and it does not store the clip it would have attached.",
          "The notification on the phone itself means the phone is awake and paired, with a button to stop. It is not a doorbell. It will not buzz you because the cat entered the kitchen.",
          "If you want a chime, use a real one: a doorbell, a shop bell, a person who texts you. Then open the picture. The camera is the look. The bell is a separate object.",
          "This also means it will not cry wolf at shadows, headlights, and curtains. The price of that quiet is that you can miss a moment you were not watching."
        ]
      },
      {
        id: "no-timelapse",
        heading: "No timelapse",
        body: [
          "Timelapse is how people check a slow thing: a plant, a build, a shop. It depends on storing frames. This phone does not store frames. The live picture is the picture. When you are not connected, the minutes are not kept for later at high speed.",
          "If you want a day compressed, use a tool that writes frames to a disk you control, and accept that tool's storage and its permissions. Do not run it in the background of this app and hope the camera is shared. The sensor belongs to one app at a time."
        ]
      },
      {
        id: "no-rtsp-address-for-a-recorder",
        heading: "No RTSP address for a recorder",
        body: [
          "The hopeful setup is a URL you paste into a recorder. This project does not create that URL. There is no RTSP server on the phone, no ONVIF discovery, and no hidden port on your LAN where the video sits. The operator signs in and places a WebRTC call.",
          "A relay, when the network needs one, forwards that call. It is not a standing address you can hand to another app. The credentials expire. They are not a stream key.",
          "If a recorder is the thing you actually want, use cameras that speak the protocol your recorder speaks. Use this phone for the live look in the browser. Running both means two devices, not one phone pretending.",
          "Do not port-forward your house to go looking for a path that was never opened. The absence is the design."
        ]
      },
      {
        id: "not-a-doorbell",
        heading: "Not a doorbell",
        body: [
          "People want the phone to replace a doorbell camera. The piece they actually want is the push notification. That piece is missing on purpose. Nothing watches the frame for a person, and nothing rings. You see the door only while you are looking.",
          "If you need to know that someone knocked, use a doorbell, a bell, or a person. Then open the picture if you want the live door. The phone can be the look. It cannot be the knock.",
          "Mounting it where a doorbell would go puts a stealable phone at hand height on the outside of the house, in the weather. That is a worse door camera and a better theft. A view of the door from inside the glass is the version that survives."
        ]
      },
      {
        id: "not-a-trail-camera",
        heading: "Not a trail camera",
        body: [
          "The search is understandable. You have an old phone and a tree. The tree job is infrared, a motion sensor, a weather box, and a pile of AA cells. The phone has none of those. Its night is a black frame. Its motion alert does not exist. Its battery is a day, not a season, and only if you feed it.",
          "A phone strapped to a tree is also a phone someone can take, rained on, with a radio that may not reach from the woods. The picture, when it works, is the live call. It will not show you the fox at 2 a.m. unless you were already watching at 2 a.m., in the light.",
          "If the place has power, a roof, and a reason to look while you look, use the phone there. A shed with a bulb is the edge of that. A game trail is past the edge. Buy the trail camera for the trail."
        ]
      },
      {
        id: "what-it-does-well",
        heading: "What it does well",
        body: [
          "The phone's strengths are the things on the other side of the same trade: a private live view with nothing stored anywhere, two-way talk, no fee, and a device you already own. If that is the job, go to the [setup checklist](/articles/set-up-an-old-phone-as-a-camera). If one of the gaps above is the job, buy the tool built for it and keep the phone for looking in."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "What temperature is too hot?",
        a: "If the back is uncomfortable to hold, or Android shows a heat warning, it is too hot. Phones start throttling well before they shut down."
      },
      {
        q: "Is leaving a phone on a charger 24/7 safe?",
        a: "For a healthy phone in open air it is normal. Many phones offer a charge limit (often 80–85 %) that reduces battery stress; turn it on if yours has it."
      },
      {
        q: "Can I put the phone in a waterproof box outside?",
        a: "Only after testing heat in full sun. A sealed box traps heat and moisture; this project does not provide an outdoor housing."
      }
    ],
    replaces: [
      "phone-camera-heat-window",
      "a-closed-cupboard-cooks-the-phone",
      "a-window-fogs-in-winter",
      "a-phone-on-a-balcony",
      "shed-camera-and-the-weather",
      "do-not-use-a-swollen-phone",
      "a-power-bank-for-a-short-outage"
    ],
    slug: "phone-camera-heat-cold-and-battery-safety",
    cluster: "camera",
    title: "Heat, cold, and swollen batteries: keeping a phone camera alive and safe",
    description: "Why phone cameras die on sunny sills, in cupboards, on balconies, and in winter windows, and when an old battery means stop. Placement rules and a symptom table.",
    summary: [
      "Heat is the most common reason a phone camera 'loses connection'. Keep it out of sun and closed spaces.",
      "Winter windows fog and freeze. Aim along the room, a little back from the glass.",
      "Never leave a swollen phone on a charger. Unplug it and retire it.",
      "A power bank bridges an hour or two. It does not keep the router alive."
    ],
    intro: [
      "A phone used as a camera is a phone that never rests: screen on, radio busy, charger connected, often in a spot chosen for the view rather than the air. Android protects itself from heat by dimming, throttling, and finally shutting down, which looks exactly like a network fault from the other side. This page is the physical half of reliability.",
      {
        table: {
          caption: "First checks before you blame the network.",
          head: [
            "Symptom",
            "Likely cause",
            "Fix"
          ],
          rows: [
            [
              "Picture stutters, then drops in the afternoon",
              "Sun on the phone or a hot roof",
              "Shade, move off the sill, more air"
            ],
            [
              "Drops after an hour in a drawer or closet",
              "Trapped heat",
              "Open shelf, gap behind the phone"
            ],
            [
              "Grey, milky picture on cold mornings",
              "Condensation on the window",
              "Step back from the glass, aim along the room"
            ],
            [
              "Phone shuts down in a cold window",
              "Battery too cold",
              "Keep it inside the room's warmth"
            ],
            [
              "Back of phone lifting, screen bulging",
              "Swollen battery",
              "Unplug and stop using it"
            ],
            [
              "Camera dies in a power cut",
              "No power, or no router",
              "Power bank plus router power, or a SIM"
            ]
          ]
        }
      }
    ],
    sections: [
      {
        id: "sun-and-windows",
        heading: "Sun and windows",
        body: [
          {
            figure: "camera-heat",
            caption: "Good and bad spots for a phone camera: an open shelf in the room is fine; a sunny sill, a closed cupboard, and a balcony rail are not."
          },
          "People put phones in windows because the view is already framed. The glass also traps heat, and a black phone in sun becomes a small stove. Before the picture fails you will see the phone dim, stutter, and complain. Then it sleeps to save itself.",
          "Shade is the fix. A north window, a curtain beside the phone, a sill that is not in the noon beam. The lens can still see out. The body should not sit in the patch of light.",
          "Do not close it in a tight case against the glass. Cases that keep out rain also keep in heat. This project does not ship a weatherproof shell. A phone in a sealed box in the sun is how you cook a battery.",
          "If the only view is a hot window, watch in the morning and accept that midday may go blank. Fighting a thermal limit with settings does not work."
        ]
      },
      {
        id: "closed-cupboards-and-closets",
        heading: "Closed cupboards and closets",
        body: [
          "A closed box with a charging phone in it gets warmer than the room, then the phone dims, reboots, or shuts down to save itself. You will call that a Wi-Fi bug. It is a box.",
          "Drawers, network closets, and the cabinet over a fridge are the usual ovens. A server closet is already hot before the phone arrives. Add the phone and you have a camera that dies on the hottest shelf in the house.",
          "Vent the shelf or pick another shelf. A gap under a door is not a cooling plan. If you can smell warm plastic, it is already too late for that session. Unplug it and let it cool before you charge it again.",
          "The screen has to stay awake for the camera to stay a camera. That warmth is normal in open air. It is not normal sealed in. Do not solve the warmth by letting the screen sleep. Then you have a cool phone and no picture."
        ]
      },
      {
        id: "winter-cold-glass-and-fog",
        heading: "Winter: cold glass and fog",
        body: [
          "Cold is the other window. A phone against winter glass can shut down from cold, then misbehave until it warms. Bring it inside the frame of the room, not pressed to the pane, if the sill drops below freezing.",
          "Winter is the opposite problem on the same shelf. The pane is colder than the room, moisture lands on it, and the lens is a centimeter away from a wet picture. You will think the camera died. It is the glass.",
          "Wiping it once does not end the day. The room keeps breathing. A fan, a little distance from the pane, or aiming along the room instead of through the glass, is the durable fix. Pressing the phone to the window makes a cold spot and a wet lens.",
          "Bringing a freezing phone into a warm hall fogs the lens from the inside of the device. Let it warm in the dry before you blame the app. Do not charge it while it is wet with condensate.",
          "A yard you must see in January needs a camera that is happy outside, or a clear view you have tested on a cold morning. Test that morning. Do not discover it from another country."
        ]
      },
      {
        id: "balconies-sheds-and-the-outdoors",
        heading: "Balconies, sheds, and the outdoors",
        body: [
          "The lens can see the street through a window. The phone can stay in the dry room. That is the balcony shot. The phone itself does not need to be in the weather to look at the weather, and winter fog on the glass is the limit of that trick.",
          "Put the phone on the rail and you have added rain, a drop onto the charger, a hot afternoon on a metal bar, and a hand from the public side. None of those are in the app. A plastic bag traps condensation, and a wet phone in a bag is worse than a dry phone behind glass.",
          "Wind will walk a phone that is only leaning. The mount has to hold it, inside, where the cable is not the thing aiming the lens. Check it after the first gusty day.",
          "Sheds sweat. A phone in a sealed tub keeps the rain off and traps the moisture and the heat. That is how batteries swell. If the shed is not dry, do not leave the phone there. A greenhouse is worse: it is a shed that is trying to be hot.",
          "Signal is the other wall. Metal roofs and foil insulation eat the radio. Stand in the spot with the phone and open the picture before you call it a camera. A bar of signal at the house does not count.",
          "Power in a shed is often a cord from the house or nothing. A cord is a trip and a chew toy for whatever lives out there. A battery pack is a day or two, not a season. Plan the visit that replaces it, or do not pretend it runs itself."
        ]
      },
      {
        id: "swollen-batteries-a-hard-stop",
        heading: "Swollen batteries: a hard stop",
        body: [
          "Old phones swell. The back lifts, the screen pushes, the phone rocks on a table. That is a damaged cell. A damaged cell on a permanent charger, in a warm room, behind a curtain, is the failure mode people mean when they say a phone project burned a house. Do not be clever about it.",
          "The camera app keeping the screen on makes a healthy phone warm. It makes a sick phone worse. There is no setting that turns a swollen pack into a safe one. Replacement batteries exist for some models, from someone who knows that model. A random cell from a market stall is another gamble, not a fix you should invent from a blog.",
          "If the phone is only old, and the case is flat, and it does not get hot enough to hurt while charging, it can live on a charger. Heat you can feel, a smell, or a case that no longer closes means unplug it and leave the project.",
          "Do not puncture it, bend it back, or press the swelling down so it fits a mount. Those are ways to finish the fire, not ways to get a picture.",
          {
            callout: "Swelling, heat you can feel through the back while charging, or a smell of warm plastic: unplug it and take the phone to e-waste collection. No camera is worth that phone.",
            label: "Stop sign"
          }
        ]
      },
      {
        id: "power-cuts-and-power-banks",
        heading: "Power cuts and power banks",
        body: [
          "The phone draws more as a camera than it did in a pocket, because the screen stays on and the radio stays busy. A pack that claimed 'three charges' in 2018 may be one evening now. Time it once, at the brightness you will actually use, and write the number down.",
          "The pack does nothing for the router, the cottage's breaker, or the shop's Wi-Fi. If those die, the phone can be alive and still have nobody to meet. A useful outage kit is phone power and network power, or a SIM that does not need the router.",
          "Put the pack where it can be swapped without aiming the camera at the floor. Label which cable is which. A tangle is how the lens ends up watching the skirting board.",
          "Do not seal the pack and the phone in one box. Two things that get warm, in one box, get hotter. Air.",
          "For a long absence, a wall socket beats a pack you meant to replace. The pack is the bridge across an hour, not the plan.",
          "As a rough guide, an old phone as a camera with a dim screen draws around 2–4 W. A 10,000 mAh power bank stores about 37 Wh, of which perhaps 25 Wh reaches the phone, so expect somewhere between six and twelve hours. Time yours."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Will it alert me when the baby cries?",
        a: "No. You hear the room only while the call is open. If you need an alert, use a dedicated audio monitor and use the phone for a look."
      },
      {
        q: "Is the delay a problem?",
        a: "Expect a fraction of a second on the same Wi-Fi and up to a second through a relay. Fine for watching, slightly awkward for conversation."
      },
      {
        q: "Can both parents watch?",
        a: "Not at once. One browser holds the call; the other can take it over."
      }
    ],
    replaces: [
      "check-on-someone-who-asked"
    ],
    slug: "spare-phone-baby-monitor",
    cluster: "camera",
    title: "Use a spare phone as a baby monitor (or to check on a parent who asked)",
    description: "A spare Android phone can be a baby monitor with live picture and two-way talk, watched from any browser. Setup, placement, safety, and what it will not do.",
    summary: [
      "Phone on a shelf by the cot, plugged in, back camera, screen dimmed; you watch and talk from a browser.",
      "Keep the cable out of reach: at least a metre from the cot, routed behind furniture.",
      "Live only: no cry alert, no recording, no night vision. Leave a night light on.",
      "Not a medical device. It does not replace a monitor with alarms if you need one."
    ],
    intro: [
      "A baby monitor is a camera that has to be quiet, close, and able to talk back. An old phone does those three things if you stop treating it as a pocket computer and leave it on a shelf, plugged in, screen facing the cot or the corner of the room.",
      "You watch from a normal browser. When you speak, the phone plays it. That is the part parents actually want at 2 a.m.: not a gadget with its own account, just a voice in the room. The microphone on the phone picks up the room in the other direction."
    ],
    sections: [
      {
        id: "setting-it-up",
        heading: "Setting it up",
        body: [
          {
            list: [
              "Reset the phone and install the app. Claim it from your account. The general steps are in the [setup checklist](/articles/set-up-an-old-phone-as-a-camera).",
              "Place it on a shelf or dresser at least a metre from the cot, back camera facing the cot.",
              "Route the charging cable behind furniture so no loop hangs within reach.",
              "Dim the screen. Silence the ringer and every notification.",
              "Set the media volume low and test your voice while you stand at the cot.",
              "Leave a small night light on, angled away from the baby's eyes but onto the mattress.",
              "Watch from the browser you will use at night, on the network you will use, for half an hour."
            ],
            ordered: true
          }
        ]
      },
      {
        id: "placement-and-safety",
        heading: "Placement and safety",
        body: [
          "Put it close enough to see, far enough that a cord is not in reach. The back camera usually gives the better picture. Dim the screen brightness so the phone is not a lamp. A lit room is what the camera can see. Do not expect it to invent detail in the dark.",
          {
            callout: "Cords are the real hazard in a nursery, not the phone. Keep every cable out of reach of the cot, including the one you route 'just for tonight'.",
            label: "Safety"
          }
        ]
      },
      {
        id: "talking-to-the-room",
        heading: "Talking to the room",
        body: [
          "Your voice comes out of the phone only while you hold the talk button, so the room is not filled with kitchen noise. Say the child's name softly first and keep it short. The microphone stays open while the call is up, so you hear the room continuously. Set the level once, in the room, and leave it; [two-way audio](/articles/two-way-audio-phone-camera) covers echo and volume."
        ]
      },
      {
        id: "what-it-will-not-do",
        heading: "What it will not do",
        body: [
          "The stream is live, not a recording of the whole night. If the house Wi-Fi drops, the picture drops with it. Plugged in, the phone can stay awake all night. On its own battery it will not.",
          {
            list: [
              "No cry or motion alert: if you close the tab or fall asleep, nothing wakes you.",
              "No night vision: a dark room is a dark picture.",
              "No breathing or movement sensing. It is not a medical device.",
              "One viewer at a time. Two parents cannot both hold the view; the second takes it over."
            ]
          },
          "Nobody at the other end needs a special monitor device. A laptop in the kitchen is enough. The phone in the room is the monitor."
        ]
      },
      {
        id: "checking-on-a-parent-or-relative-who-asked",
        heading: "Checking on a parent or relative who asked",
        body: [
          "The decent version of this is simple. They want you to be able to see that they are up, or to say goodnight through the speaker. The phone sits where they put it. They know how to unplug it. You do not move it after you leave.",
          "Talking matters more than staring. Hold to talk. Their name first, so a voice from the counter is not a jump scare. The speaker is small. Stand where they actually sit, and try it together before it counts.",
          "You still get no motion ping and no recording. If they fall where the camera cannot see, the phone does not know. It is not a medical device. It does not replace a call, a neighbor, or a person in the house.",
          "If they did not ask, do not install it. A helpful camera nobody agreed to is just a camera."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Will my dog hear me?",
        a: "Yes, through the phone speaker while you hold the talk button. It is quiet, about conversation level at two metres."
      },
      {
        q: "Does it work over mobile data?",
        a: "Yes, if the phone has a SIM. The small picture uses about 90 MB an hour."
      }
    ],
    replaces: [],
    slug: "old-phone-pet-camera",
    cluster: "camera",
    title: "Watch a dog or a cat with an old phone: a pet camera that talks back",
    description: "Point an old Android phone at the crate or the window seat and watch from a browser while you are out. Placement that survives paws, talking to pets, and limits.",
    summary: [
      "A retired phone, a clamp, and a charger make a pet camera with two-way talk.",
      "Mount it above paw height with the cable routed away from teeth.",
      "Silence the phone's own alerts; let the pet get used to your voice from it.",
      "Live only. No treat tossing, no bark alerts, no night vision."
    ],
    intro: [
      "Pets do not need a camera shaped like a bone. They need a view of the crate, the window seat, or the bowl, and sometimes a familiar voice. A retired phone, leaned against a book and aimed at that spot, is enough."
    ],
    sections: [
      {
        id: "where-to-put-it",
        heading: "Where to put it",
        body: [
          "Cats will sit on it. Put the phone where a paw cannot cover the lens and a tail cannot pull the charge cable. Dogs may bark at the voice the first time. That wears off if the voice is yours and not a stranger's notification chime. Silence the phone's own alerts before you leave.",
          {
            list: [
              "**Dogs:** aim at the crate, the door they wait by, or the sofa they are not allowed on. Mount at least a metre up.",
              "**Cats:** they climb. A high shelf facing their usual spot works better than eye level, and a clamp beats a lean.",
              "**Cables:** route behind furniture or through a cable cover. Chewed cables are the real risk.",
              "**Light:** a lamp on a timer gives you a picture after sunset."
            ]
          }
        ]
      },
      {
        id: "talking-to-your-pet",
        heading: "Talking to your pet",
        body: [
          "The useful trick is two-way sound. You see what the phone sees, and if the dog is barking at nothing you can say so out loud. The speaker is small. Speak clearly. It is a voice in the room, not a loudspeaker in the yard.",
          "Start with short, calm phrases you already use at home. Some dogs get more anxious hearing an owner they cannot find; if yours paces or whines after you speak, keep to watching."
        ]
      },
      {
        id: "before-you-leave-for-the-day",
        heading: "Before you leave for the day",
        body: [
          {
            list: [
              "Run a test while you are home: go to another room and open the view from your phone on mobile data.",
              "Check the picture covers the spot the pet actually uses at the time you will look, with the light that will be on.",
              "Leave the phone plugged in and the screen dimmed. Check after an hour that it is still awake and not hot.",
              "Tell anyone with a key (a dog walker, a neighbour) that the phone is a camera, so it is not unplugged as a forgotten phone."
            ],
            ordered: true
          },
          "If the phone is on Wi-Fi, a whole day of occasional checks costs nothing extra. On a SIM, ten one-minute looks on the small picture use about 15 MB; an hour of the sharp picture is several hundred. The [mobile data calculator](/tools/robot-mobile-data-calculator) does the sum for your plan."
        ]
      },
      {
        id: "what-it-does-not-do",
        heading: "What it does not do",
        body: [
          "You are watching live. There is no automatic clip when the dog jumps on the sofa, and no infrared view of a dark hallway. Turn a lamp on if you care about the picture after sunset.",
          "One phone, one view. If you want the kitchen and the crate, that is two phones, each paired on its own.",
          "If the pet is ill and you need to watch overnight, the [baby monitor setup](/articles/spare-phone-baby-monitor) applies: plugged in, dim screen, night light, and someone actually watching.",
          {
            callout: "The same app runs Kevin. A pet camera is the stationary version, and it is the safest way to learn the call, the delay, and the audio before anything has wheels.",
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
        q: "Can the phone sit outside?",
        a: "Not unattended. It is not weather-rated, and heat in a sealed box is as dangerous as rain. Look out through glass instead."
      },
      {
        q: "Will it work without Wi-Fi?",
        a: "Yes, on a SIM with data, wherever the signal is good enough for a video call. Test at the exact spot."
      }
    ],
    replaces: [
      "old-phone-driveway-camera",
      "see-front-door-old-phone",
      "workshop-camera-old-phone",
      "phone-camera-empty-flat",
      "weekend-cottage-camera",
      "small-shop-after-hours",
      "someone-can-steal-the-camera-phone"
    ],
    slug: "where-to-use-an-old-phone-camera",
    cluster: "camera",
    title: "Driveway, front door, garage, cottage, or shop: where an old phone camera works",
    description: "Where an old phone works as a camera, place by place: best spot, main risk, and how to test. Driveway, front door, workshop, empty flat, cottage, small shop.",
    summary: [
      "Indoors, looking out through glass or at a door, is where a phone camera works.",
      "Every location needs power, a stable connection, and light for the hours you care about.",
      "Test from another network at the hour you will actually look.",
      "Keep it out of reach: a phone is also something worth stealing."
    ],
    intro: [
      "A phone camera works anywhere that has power, a connection, light, and a temperature a phone tolerates. The places below are the common requests. For each, the best spot and the failure that usually ends the experiment.",
      {
        table: {
          head: [
            "Place",
            "Best spot",
            "Main risk",
            "Works at night?"
          ],
          rows: [
            [
              "Driveway",
              "Upstairs window, shaded",
              "Sun on the sill, glare",
              "Only with a porch light"
            ],
            [
              "Front door",
              "Inside, facing the door from the hall",
              "No alert when someone knocks",
              "Only with a hall light"
            ],
            [
              "Garage or workshop",
              "High shelf, back camera",
              "Heat under the roof, weak Wi-Fi",
              "With a bulb on"
            ],
            [
              "Empty flat",
              "Kitchen table facing the door",
              "Router or power loss",
              "With a lamp on"
            ],
            [
              "Weekend cottage",
              "Inside the room, on the SIM",
              "Cold, damp, signal",
              "With a lamp on"
            ],
            [
              "Small shop",
              "Behind the counter facing door and till",
              "Unplugged by staff who do not know",
              "With a light left on"
            ]
          ]
        }
      }
    ],
    sections: [
      {
        id: "driveway",
        heading: "Driveway",
        body: [
          "A driveway camera is mostly a question of where you can put a phone that still sees the car. An upstairs window is the usual answer. The back camera faces out. You open the picture from a browser when you want to know if the car is there.",
          "Glass hurts the picture. Reflections in the afternoon, raindrops, and a dirty pane will matter more than the megapixels. Put the lens close to the glass. A shaded window is kinder to the phone than a south-facing one in July.",
          "Heat is the real limit, not the software. A phone in direct sun will get hot, dim itself, and eventually stop. This is not an outdoor camera in a sealed box rated for weather. If the sill bakes, move it or accept that it is a daytime indoor view of the outside.",
          "Do not expect number plates at night. A phone has no infrared lamps. A porch light helps. Headlights help for a second. A dark drive stays dark."
        ]
      },
      {
        id: "front-door",
        heading: "Front door",
        body: [
          {
            figure: "camera-placement",
            caption: "Put the phone on the far side of the hall, looking at the door, so the view covers the door and the person in front of it rather than a nose."
          },
          "A door camera is usually a button plus a company. This is only the view. Put the phone inside, looking at the door, or in a covered porch if the phone will stay cool and dry. Uncovered weather is how phones die. There is no outdoor housing in the box, because there is no box.",
          "A wide hallway and the back camera are the setup that works. Too close to the door and you see a nose. Too far and you see a dark rectangle. Set the shot while you are still home.",
          "Two-way talk covers the conversation through the door if the phone is close enough to be heard. Volume up, ringer off. The person outside hears the speaker, which means they also know a phone is there. Fine. This is not a hidden camera.",
          "When someone is at the door, nothing pings you. Pair the phone with a real doorbell and open the view when it rings. More on that gap in [what a phone camera cannot do](/articles/what-a-phone-camera-cannot-do)."
        ]
      },
      {
        id: "garage-or-workshop",
        heading: "Garage or workshop",
        body: [
          "Workshops are where tools walk off and where you just want to see that the door is shut. A phone on a high shelf, plugged into the same outlet as the bench light, covers that without a new account.",
          "Use the back camera. It is the better one, and a shelf usually has room to face it into the room. Sound matters here as much as picture: a compressor, a radio left on, the door. The microphone is ordinary phone quality, which is enough to tell silence from work.",
          "Dust will coat the lens. Wipe it. Metal roofs get hot, and a phone on a high shelf under a hot roof will thermal-limit. If the picture freezes on a hot afternoon, that is the phone protecting itself, not the stream being mysterious.",
          "Wi-Fi in a garage is often worse than Wi-Fi in the kitchen. A smaller picture survives a weak signal. If the garage is only on the mobile network, the phone can still send the picture, and it will use data while you watch."
        ]
      },
      {
        id: "empty-flat",
        heading: "Empty flat",
        body: [
          "An empty flat has a simple worry: did the window stay shut, is the heating doing something strange, did anyone come in. A phone on the kitchen table, aimed at the door you care about, answers that when you look.",
          "Set it up before you leave, while you still have the Wi-Fi password and a socket. Claim it from your account. Then leave. From the train you open the browser, not an app-store account you created in a hurry.",
          "Tell the person who has the keys that the phone is there, if they are allowed to know. A camera the cleaner does not know about is how you get a phone unplugged and dropped in a drawer. This is a visible phone, not a hidden lens.",
          "Sound will tell you more than you expect in an empty room. A drip, a window buzzing, someone talking. Talk back if it is someone who should hear you. Do not treat it as a trap.",
          "If the power or the Wi-Fi in the flat dies, the camera dies. There is no cellular miracle unless that phone has a working SIM and signal in that building. Check signal before you rely on it."
        ]
      },
      {
        id: "weekend-cottage",
        heading: "Weekend cottage",
        body: [
          "A weekend house fails in boring ways. The breaker trips. The mobile signal that worked in August is gone in January. The window that was a nice view becomes a freezer against the glass. Test those before you drive home.",
          "Use the SIM if the cottage Wi-Fi is a rumor. Watch for a few minutes while you are still there, on that SIM, from a browser that is not on the cottage network. If it does not connect in the driveway, it will not connect on Tuesday.",
          "Cold and heat are covered in [heat, cold, and battery safety](/articles/phone-camera-heat-cold-and-battery-safety). The cottage adds mice, damp, and a neighbor who might unplug a strange phone. Tell the neighbor. Leave it obvious. Do not bury it in a cupboard with the router.",
          "You will not get a winter of recordings. You get a live look when you bother to look, and only while the power and the signal hold. A burst pipe at 3 a.m. is invisible if you are asleep and nothing pings you.",
          "For a cottage, the phone is a check you choose to make, not a guard. If you need a guard, hire one or buy a system that stores and alerts. Then you can still look with the phone when you want the live room."
        ]
      },
      {
        id: "small-shop-after-hours",
        heading: "Small shop after hours",
        body: [
          "A shop after close is a lit or an unlit room and a door. Put the phone where it sees the door and the counter, plugged in, obvious to anyone who works there. Tell the staff. A phone they think is lost will end up in a drawer.",
          "Leave a light on for the lens. A closed shop in the dark is a black frame, same as a hallway. The phone will not add infrared. If you will not leave a light, you will not see a person.",
          "You look when you want. Nothing texts you that the door opened. Pair it with a real alarm or a real bell if the point is to be woken. The phone is the picture you open after that, or the picture you check because you felt like checking.",
          "Wi-Fi in a shop on a strip mall can be worse than it was during the day, once the neighboring networks quiet down or the router sleeps. Confirm a watch from home, at the hour you will actually care, before you trust it."
        ]
      },
      {
        id: "theft-the-camera-is-also-a-phone",
        heading: "Theft: the camera is also a phone",
        body: [
          "People treat a camera as furniture and a phone as loot. This object is both. A stranger, a guest, or a person who is only curious can unplug it and walk. Put it where that takes a ladder, not a reach from the door, and keep it obvious so the household knows it is supposed to be there.",
          "Wipe the personal accounts before it ever sits in the room. A stolen phone should be a robot part, not your messages. Removal from this site drops your claim the next time the phone can register. It does not erase the phone in the thief's hand. There is no remote wipe to press.",
          "A lock screen stops casual poking. It does not stop a determined reset, and a reset makes a new device identity. Your old row will sit offline. Remove it when you know the phone is gone.",
          "If the room is one where strangers walk through, a phone is the wrong object. Use a camera that is not also a pocket computer, or do not watch that room this way."
        ]
      }
    ]
  }
];
