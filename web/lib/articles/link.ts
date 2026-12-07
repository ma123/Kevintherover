import type { Article } from "./types.ts";

export const linkArticles: readonly Article[] = [
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Why not run the robot on a Raspberry Pi?",
        a: "You could, but you would be rebuilding the camera, microphone, speaker, GPS, modem, and battery a phone already has. The phone is the cheaper, finished computer."
      },
      {
        q: "Why Bluetooth instead of a USB cable to the Arduino?",
        a: "A cable tethers the head to the body and gives motor noise a path into the phone. Bluetooth LE keeps them electrically separate."
      },
      {
        q: "Does the website see my video?",
        a: "No. The site handles sign-in and introduces the two sides. Media goes between the phone and the browser, or through a relay that forwards encrypted packets."
      }
    ],
    replaces: [
      "no-video-server-to-install",
      "a-relay-when-the-network-is-strict",
      "open-parts-not-a-sealed-gadget",
      "one-operator-several-robots",
      "there-is-no-public-stream-link"
    ],
    slug: "phone-brain-board-turns-wheels",
    cluster: "link",
    title: "How a phone robot is wired together: phone, motor board, browser, and the call",
    description: "The architecture behind Kevin: the phone does video, sound, GPS and LTE; a tiny board only turns the wheels; a browser drives over WebRTC with no video server.",
    summary: [
      "The phone does everything hard: camera, microphone, speaker, GPS, mobile data, the call.",
      "A thumb-sized board (Arduino Nano + HM-10) only turns motors, over Bluetooth Low Energy.",
      "The browser and the phone make a direct WebRTC call; the site only introduces them.",
      "No video server, no port forwarding. A TURN relay forwards packets when a network is strict."
    ],
    intro: [
      "Kevin is three pieces that each do one job: a browser where a person drives, an old Android phone that is the robot's head, and a small motor board that turns the wheels. This page is the map of how they talk. Everything else on the site, from [pairing](/articles/pair-a-phone-with-a-code) to the [failsafe](/articles/wheels-stop-when-the-call-drops), hangs off this picture.",
      {
        figure: "robot-architecture",
        caption: "The operator's browser and the phone meet through a private realtime channel, then talk directly over WebRTC (video, audio, and a control data channel). The phone talks to the motor board over Bluetooth LE in short text lines."
      }
    ],
    sections: [
      {
        id: "why-split-the-jobs",
        heading: "Why split the jobs",
        body: [
          "Splitting the jobs is how a cheap robot stays understandable. Everything that is hard for a microcontroller, picture and sound and maps and a SIM, already works on a phone. Everything that is a bad idea to do with a phone, which is switching amps into a motor, stays on a board the size of a thumb.",
          "The phone places the call, sends telemetry, and decides when the last drive command is too old. The board applies the last legal sentence or coasts. It does not open a socket to the internet. If you unplug the Bluetooth module, the call can still exist. You will just be watching a statue.",
          "Do not move the camera onto the Nano. It cannot do it. Do not move motor current onto the phone. It should not do it.",
          "When something breaks, ask which side owns it. No picture is the phone or the network. No movement, with a live picture, is Bluetooth or the driver or the pack."
        ]
      },
      {
        id: "no-video-server-to-install",
        heading: "No video server to install",
        body: [
          "A lot of robot tutorials start by standing up a server that rebroadcasts a webcam. That server is another machine to patch, and it sits in the path of every frame. This project skips it. The phone and the browser use a normal web call. Once the call is up, frames go between those two.",
          "They still need a way to exchange the first handshake, because neither side has a stable public address. That handshake rides on a private realtime channel for that robot. It carries the offer, the answer, and the network candidates. It does not carry the video.",
          "You do run a website, because the operator's page has to come from somewhere, and the phone has to fetch short-lived relay credentials. That is not a video server. It does not see the frames.",
          "The practical result: no port forwarding on the house router, and no second computer in a cupboard whose disk is the robot."
        ]
      },
      {
        id: "when-the-network-is-strict-the-relay",
        heading: "When the network is strict: the relay",
        body: [
          "The page asks this site for ICE servers. The answer may include a relay with a username and a password that expire. The browser and the phone use them if a direct path fails. When they expire, the next call asks again. You do not copy them into a config file.",
          "A relay is still not a video host. It forwards packets for this call. It does not keep yesterday. It does spend data, and it adds a bit of delay on top of the distance.",
          "If the credential request fails, the phone can still try a public STUN address, which helps discovery and does not relay video. A network that blocks everything except that will connect only when a direct path exists. Often, on a strict SIM, it will not.",
          "The relay is why a phone behind a carrier-grade NAT can still be watched. It is also why 'it worked on Wi-Fi' is not the end of the test. Test the SIM."
        ]
      },
      {
        id: "what-travels-where",
        heading: "What travels where",
        body: [
          {
            table: {
              head: [
                "Link",
                "Carries",
                "Format"
              ],
              rows: [
                [
                  "Browser ↔ site",
                  "Sign-in, robot list, relay credentials",
                  "HTTPS"
                ],
                [
                  "Browser ↔ phone (signaling)",
                  "Offer, answer, network candidates, presence",
                  "Private realtime channel per robot"
                ],
                [
                  "Browser ↔ phone (media)",
                  "Big picture, optional second camera, two-way audio",
                  "WebRTC, encrypted"
                ],
                [
                  "Browser → phone (control)",
                  "Drive, stop, camera, quality, light, mic",
                  "WebRTC data channel, JSON, 20 drive messages a second"
                ],
                [
                  "Phone → browser (telemetry)",
                  "GPS, heading, battery, network, motor pack",
                  "Data channel, about once a second"
                ],
                [
                  "Phone ↔ motor board",
                  "D left right, S, B millivolts",
                  "Bluetooth LE, ASCII lines ≤ 20 bytes"
                ]
              ]
            }
          },
          "The motor board's whole vocabulary fits in three lines: `D 60 -60` drives (each side from -100 to 100), `S` stops, and `B 7600` reports the motor pack in millivolts. Details and wiring are in [the Arduino Nano motor board](/articles/arduino-nano-motor-board)."
        ]
      },
      {
        id: "open-parts-instead-of-a-sealed-gadget",
        heading: "Open parts instead of a sealed gadget",
        body: [
          "A sealed camera is a single warranty. When the motor dies you throw away the radio. Here the motor is a motor. When it dies you unbolt it. The phone does not know the difference if the new one spins the right way.",
          "The sentences on the Bluetooth link are plain text on purpose. D, S, and B. A different board that speaks those lines can replace the Nano later. The phone already accepts the common HM-10 profile and the Nordic UART profile. The first board is the Nano one, and its sketch is in the project repository.",
          "Open does not mean unfinished safety. Stop on silence stays. Pairing stays. The operator still does not get to write the robot's location into the database by hand.",
          "You can build an ugly body. The software will not grade the plank. It will grade whether the camera faces forward and whether stop actually stops."
        ]
      },
      {
        id: "more-than-one-robot",
        heading: "More than one robot",
        body: [
          "Each phone is its own robot: its own identity, its own call, its own code when it is unpaired. Claiming three phones means three tiles, not one phone with three cameras.",
          "You can watch the tiles at once. Commands go to the selected tile, because a stick that drives every robot in the account would be a mess. The exception is stop. Stop-all is allowed to be blunt.",
          "A parked camera and a rolling body can sit in the same list. One might never move. The page does not care. If you send drive commands to a phone with no motor board, nothing mechanical happens. The phone still has a call.",
          "Name them. The default name is Kevin, which is funny once and useless at three. Rename on the account. The phone does not get to rename itself.",
          "Each call spends its own bandwidth. Three sharp pictures on three SIMs is three data plans working. Drop the ones you are not driving to a smaller picture, or do not open them."
        ]
      },
      {
        id: "who-can-watch",
        heading: "Who can watch",
        body: [
          "The live call is not a public livestream. It is a signed-in call, one watcher at a time. Copying the address of the mission page does not grant a friend a picture. They will see a login, or they will see nothing.",
          "If you sign them into your account, you signed them in as a driver. There is not a second role that can look and cannot move the stick. Standing next to them is the only supervision that role deserves.",
          "Finished trips are different: the phone records one sample a second of each mission and uploads it afterwards, and a trip can be made public with its route and numbers. That is how people follow Kevin's progress without being handed the controls."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "I restarted the phone. Do I pair it again?",
        a: "No. The device session is stored. You pair again only after uninstalling, clearing the app's storage, or a factory reset."
      },
      {
        q: "Can I give someone view-only access?",
        a: "No. There is one role, the operator, and an operator can drive. Hand over the view in person, or not at all."
      },
      {
        q: "The login email never arrives.",
        a: "Check spam and promotions, request one fresh link, and use only the newest. Or sign in with Google."
      }
    ],
    replaces: [
      "the-pair-code-expires",
      "the-phone-signs-in-once",
      "magic-link-or-google",
      "the-login-email-lands-in-spam",
      "log-out-on-a-shared-computer",
      "remove-a-phone-from-the-account",
      "never-put-the-service-key-on-the-phone",
      "online-means-the-phone-is-present"
    ],
    slug: "pair-a-phone-with-a-code",
    cluster: "link",
    title: "Pair a phone with a code, sign in, and keep the account safe",
    description: "How a phone joins your account with a short pairing code, how operators sign in, what online and standby mean, and how to remove a phone or sign out safely.",
    summary: [
      "The phone signs in as an anonymous device and shows a code. You claim it from your account; the code then disappears.",
      "Codes expire after about 15 minutes. A claimed phone shows its face, not a code.",
      "Operators sign in with an email link or Google. Anyone signed in as you can drive.",
      "Remove a phone before giving it away, and factory reset it if your accounts were ever on it."
    ],
    intro: [
      "Access to a camera or a robot is decided in one place: which account claimed the phone. There are no shared links, no passwords typed on the robot, and no public stream. This page walks through the whole lifecycle, from the first code to handing the phone on.",
      {
        figure: "pairing-flow",
        caption: "The phone registers and shows a code; a signed-in operator types it; the phone becomes theirs and shows its face. Removing it from the account sends it back to showing a code."
      }
    ],
    sections: [
      {
        id: "pairing-step-by-step",
        heading: "Pairing step by step",
        body: [
          "Pairing is the whole access story. The phone signs in anonymously the first time and keeps that identity. It asks to be registered and gets a code. Until someone claims the code, the screen is the code, not the face.",
          "You claim it from the browser, signed in as a real person, not as another anonymous session. Anonymous users are rejected on purpose, so a robot cannot claim a robot. After the claim, the code is gone and the phone shows its face.",
          "The code lasts about fifteen minutes. If it expires, the phone asks again and shows a new one. Write it down only for as long as it takes to type it. A photo of an old code is not a backdoor. It is trash.",
          "A code is a claim ticket, not a login you can pass around later. After the claim, access is 'you are signed in as the owner,' not 'you know the six letters.'",
          "If the phone already has an owner, it shows the face, not a code. You will not re-pair it by guessing. Remove it from the account if you truly need to hand it to someone else, and let it show a new code."
        ]
      },
      {
        id: "the-phone-keeps-its-identity",
        heading: "The phone keeps its identity",
        body: [
          "You do not type a password on the robot. The app signs in anonymously, stores that session, and registers the device. The pairing code is how your real account claims it. After that, the phone is a row you own.",
          "Restarting the phone does not mint a new robot. The anonymous session is stored. If the session cannot be refreshed, the app does not quietly create another user and orphan the one you paired. That would look like a new stranger on the account.",
          "Uninstalling, or clearing the app's storage, does forget. So does a factory reset. Then it is a new device and you pair again. That is a wipe, not a reconnect.",
          "Name it after the first pair. The default name is only a default. Two phones both called Kevin will teach you nothing in a hurry."
        ]
      },
      {
        id: "signing-in-as-the-operator",
        heading: "Signing in as the operator",
        body: [
          "A magic link is an email with a code exchange. Open it on the browser you will drive from. Google is the other door, if you would rather use that account. Both are the operator. Both can claim phones and open the controls.",
          "The phone's anonymous sign-in is not a back door into your email. It is a device identity. Stealing the phone does not hand over your Google account. It hands over a device you can remove from the account, and a plank you should stop in person.",
          "The link expires the way those links do. If you wait too long, ask for another. Do not reuse a screenshot of an old email.",
          "The operator signs in by email link or by Google. If you chose the link, the mail has to reach you. Promotions tabs and junk folders eat the first one. Search the inbox for the subject before you decide the site is down. Google sign-in is the path that does not depend on that mail, if you have a Google account you are willing to use.",
          "One fresh link. Clicking three old ones, or forwarding one through another app that previews URLs, burns them. Ask again and use the newest. The pairing code is a different code, on the robot's screen. Do not confuse a six-letter claim ticket with the login mail.",
          "A typo in the address sends the link to someone else or to nobody. The form will not always know. Read the address you typed. Then wait a minute. Hammering the button does not summon the mail faster, and it can hit a limit."
        ]
      },
      {
        id: "online-standby-and-off",
        heading: "Online, standby, and off",
        body: [
          "The phone joins a private channel and announces that it is the robot, with an app version. Your browser announces that it is an operator. Either side can see that the other is there. That is presence. It is live. It is not a history.",
          {
            table: {
              caption: "From the project's protocol. A phone goes to standby by itself after 10 minutes without a live operator call.",
              head: [
                "State",
                "Camera, mic, GPS, board",
                "Screen",
                "Woken by"
              ],
              rows: [
                [
                  "Awake",
                  "On",
                  "Kevin's face",
                  "—"
                ],
                [
                  "Standby",
                  "Off",
                  "Black, lowest brightness",
                  "Wake from mission control, the notification, or a tap"
                ],
                [
                  "Off",
                  "Off",
                  "May sleep",
                  "A tap on the phone only"
                ]
              ]
            }
          },
          "A phone with no signal will linger in your head as 'just slow.' Give it a moment, then believe the absence. There is no satellite page that keeps a last frame. No signal, no picture, no presence.",
          "Presence does not mean the motors are ready. Bluetooth to the board is a different light. A phone can be online and scared because the board is missing. You can talk and look. You should not expect wheels.",
          "Use presence to decide whether to bother opening a call. Use the call to see. They are not the same step."
        ]
      },
      {
        id: "shared-computers",
        heading: "Shared computers",
        body: [
          "Magic link and Google are the login. Whoever can open that browser profile can open the robots. A library computer, a work machine, a family laptop with a remembered session: sign out. The phone stays paired. The browser should not.",
          "A shared login is a shared driver. There is no view-only switch to hand a guest. If they are signed in, they can take the single call and they can move the stick. Do not sign in on their machine to 'just show the picture' unless you are standing there and you sign out after.",
          "The pairing code is not the thing to worry about on that machine. The session is. An old code expires. A forgotten sign-in lasts until it is revoked. Sign out."
        ]
      },
      {
        id: "removing-or-giving-away-a-phone",
        heading: "Removing or giving away a phone",
        body: [
          "The account lists the devices you own. Removing one deletes your claim. Your mission control should stop offering it. If a call was up, it does not deserve to survive the removal. Hang up, then remove.",
          "The phone finds out on its next register. Then it is unowned again and can show a code. Until that poll, it may still look paired on its own screen. Give it a moment on the network. Do not factory reset just to hurry a sentence you already sent.",
          "Give the plank away only after this, and after a factory reset if your accounts or photos were ever on that phone. Removal from this site is not a wipe of the phone's storage.",
          "A lost phone should be removed and the motors stopped in person if you can reach the plank. Removing the row does not coast the wheels by itself if a call is somehow still up. Stop is still stop.",
          {
            callout: "Remove the phone from the account, then factory reset it. Removal hands it back to 'needs an owner'; the reset clears your data. You need both before it leaves the house.",
            label: "Checklist"
          }
        ]
      },
      {
        id: "if-you-run-your-own-copy-keep-the-service-key-off-the-phone",
        heading: "If you run your own copy: keep the service key off the phone",
        body: [
          "The anon key is allowed to be public. Row rules still apply. The service role key bypasses those rules. It is how a trusted server writes what a user must not write. It does not belong in the app, in the firmware, in a screenshot, or in the robot's build file.",
          "The robot's local build file gets the project URL, the anon key, and the website address, because the app has to know where to sign in and where to ask for ice. That file stays off git. It still must not grow a service key 'just for setup.'",
          "If a service key ever lands on a device you lost, assume the database rules are gone until you rotate that key. Rotating is a server task. The plank cannot do it for you."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Does an Android Go or a cheap tablet work?",
        a: "If it runs Android 8+, has a working camera, and (for a robot) Bluetooth LE, yes. Weak radios and heat are the usual limits, not speed."
      },
      {
        q: "Can the phone run other apps too?",
        a: "Only one app can use the camera at a time. Treat the phone as a dedicated device."
      }
    ],
    replaces: [
      "if-you-deny-the-microphone",
      "drive-from-an-iphone",
      "a-replaced-phone-can-still-work"
    ],
    slug: "which-old-phones-are-new-enough",
    cluster: "link",
    title: "Which old Android phones work as a camera or a robot (and where iPhones fit)",
    description: "Android 8 or newer, a working lens, a healthy battery, and the right permissions. What each permission is for, what breaks without it, and where an iPhone fits in.",
    summary: [
      "Android 8.0 (API 26) is the minimum. Newer is not required.",
      "The lens, the battery, and the radio matter. RAM and storage rarely do.",
      "Camera and microphone for a camera; add Bluetooth and location for a robot.",
      "iPhones can drive from a browser, but cannot be the camera or the robot."
    ],
    intro: [
      "The phone in the drawer is usually good enough. This page lists what actually disqualifies one, then each permission the app asks for and what stops working if you deny it. The [old phone check](/tools/is-my-old-phone-good-enough) runs the same questions as a quiz."
    ],
    sections: [
      {
        id: "the-requirements",
        heading: "The requirements",
        body: [
          {
            table: {
              head: [
                "Part",
                "Needed for a camera",
                "Needed for a robot",
                "Deal-breaker"
              ],
              rows: [
                [
                  "Android version",
                  "8.0 or newer",
                  "8.0 or newer",
                  "Below 8: the app will not install"
                ],
                [
                  "Back camera lens",
                  "Clear",
                  "Clear",
                  "A scratch through the lens"
                ],
                [
                  "Battery",
                  "Holds charge on a charger",
                  "Lasts a drive off the charger",
                  "Swollen, or shuts down at 40 %"
                ],
                [
                  "Bluetooth LE",
                  "Not needed",
                  "Needed",
                  "No BLE: no motor board"
                ],
                [
                  "GPS",
                  "Not needed",
                  "Useful for the map",
                  "—"
                ],
                [
                  "Touchscreen",
                  "Needed for setup",
                  "Needed for setup",
                  "Dead touch: cannot grant permissions"
                ]
              ]
            }
          },
          "Android 8 is the floor because that is the app's minimum, not because the idea of a phone robot started then. If the phone no longer receives the install, it is not a candidate, no matter how good the camera was.",
          "A swollen battery is not a robot part. A phone that shuts down at 40 percent will shut down in the field. Charge it, watch it, and if it collapses, use a different phone. The motors have their own pack. They will not save the phone.",
          "Storage and RAM are rarely the limit on anything that ran everyday apps in the last several years. Heat and a weak radio are the limits. A phone that cannot hold a call on your SIM will not hold a robot call on that SIM either."
        ]
      },
      {
        id: "permissions-and-what-breaks-without-them",
        heading: "Permissions, and what breaks without them",
        body: [
          {
            table: {
              head: [
                "Permission",
                "Used for",
                "If you deny it"
              ],
              rows: [
                [
                  "Camera",
                  "The picture",
                  "A black frame. Nothing to watch."
                ],
                [
                  "Microphone",
                  "Hearing the room",
                  "Picture works; no sound either way"
                ],
                [
                  "Location (precise)",
                  "The map dot and trip distance",
                  "Drive works; no dot, no distance"
                ],
                [
                  "Nearby devices (Bluetooth)",
                  "Talking to the motor board",
                  "No board, no wheels"
                ],
                [
                  "Notifications",
                  "The ongoing notification and its Standby button",
                  "Android may close the app"
                ],
                [
                  "Phone state (Android 13+)",
                  "Telling LTE from 5G",
                  "Network type shows less detail"
                ],
                [
                  "Ignore battery optimisation",
                  "Staying awake for long drives",
                  "The app may be stopped in the background"
                ]
              ]
            }
          },
          "You can change the grants in the system settings later. If you change them while a call is up, expect the call to need a restart. The phone will not negotiate you back into a permission you just took away.",
          "Grant what the job needs. A shelf needs camera and microphone. A plank needs those and Bluetooth. Location is the map. None of them are a surprise fee."
        ]
      },
      {
        id: "driving-from-an-iphone",
        heading: "Driving from an iPhone",
        body: [
          "The split is easy to miss. You drive from a browser. A browser can be Chrome or Safari on a phone you still use every day, iPhone included. That phone is the steering wheel. It is not the robot.",
          "The robot is the old Android that runs the app, takes the call, and talks Bluetooth to the board. There is no iOS build of that app. An iPhone on the shelf will not pair, will not show the face, and will not speak the motor sentences. ",
          "Driving from a small touch screen is the on-screen stick. Lift your thumb and the command is stop. Locking that phone, or letting Safari freeze the tab, is also a stop. Keep the screen awake for the session; pockets lock.",
          "If you only own iPhones, you can still be the operator the day an Android is the robot. You cannot skip the Android."
        ]
      },
      {
        id: "giving-a-replaced-phone-a-job",
        heading: "Giving a replaced phone a job",
        body: [
          "Replacement usually happens because the camera on the new phone is better, or the battery on the old one is worse, or the screen cracked. For a parked camera, a slightly worse lens is still a camera. For a robot, a cracked lens in the wrong place is not. Look at the glass before you recruit it.",
          "Wipe the accounts you care about off the old phone, then install the robot app. It signs in anonymously for the machine, not as your everyday user. You claim it from your real account on the browser. Your photos do not need to stay on a device that will sit in a window.",
          "Leave it on the charger if it is a camera. Put a fresh-enough battery in the plan if it is a robot. An old phone's battery is the part that aged. Believe a timed test, not the percentage it showed on the last day you carried it.",
          "It can live on Wi-Fi as a camera and only get a SIM on the day it has to leave. You do not need a second mobile plan to find out if the picture works.",
          {
            callout: "Kevin is exactly this: a phone that was replaced, now with a body. The parked camera and the rover are the same kind of machine with a different amount of hardware attached.",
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
        q: "Do I need to open ports on my router?",
        a: "No. The design never needs inbound ports. If a guide tells you to port-forward, it describes a different system."
      },
      {
        q: "It worked yesterday on the same Wi-Fi.",
        a: "Check the phone end: battery saver, a system update that reset permissions, or heat. Then check whether your end changed networks."
      }
    ],
    replaces: [
      "the-call-is-up-and-the-picture-is-black",
      "camera-still-needs-the-internet",
      "guest-wifi-for-the-camera",
      "a-vpn-can-block-the-picture",
      "an-office-network-can-block-the-call",
      "watch-the-phone-from-another-country",
      "the-watchers-computer-must-stay-awake",
      "the-map-is-not-the-camera"
    ],
    slug: "no-picture-video-call-troubleshooting",
    cluster: "link",
    title: "No picture? Troubleshooting the phone video call: internet, Wi-Fi, VPN, office networks",
    description: "The phone shows online but the picture stays black, freezes, or never connects. A diagnosis order for presence, video, and Bluetooth, plus the network causes.",
    summary: [
      "Three separate paths: presence (is the phone there), media (the picture), Bluetooth (the wheels). Find which one failed.",
      "Both ends need the internet to start a call, even on the same Wi-Fi.",
      "VPNs, office firewalls, and captive portals are the usual network culprits.",
      "If the small picture works and the sharp one does not, stay on the small one."
    ],
    intro: [
      "When the call fails, it is tempting to change hardware. Most of the time the fault is a permission, a network, or a sleeping laptop. This page gives the order to check things in, quickest first.",
      {
        figure: "three-paths",
        caption: "Presence, media, and the motor link are three independent paths. Each has its own symptom and its own fixes."
      }
    ],
    sections: [
      {
        id: "start-with-which-light-is-out",
        heading: "Start with which light is out",
        body: [
          "Presence means the phone is in the channel. The picture is a separate path. You can see the tile awake and still look at a black rectangle. The motors are a third path, over Bluetooth. Three lights, three faults. Do not swap the Nano because the rectangle is black.",
          {
            table: {
              head: [
                "What you see",
                "Path at fault",
                "Check first"
              ],
              rows: [
                [
                  "Tile says offline",
                  "Presence",
                  "Phone awake? On the internet? On standby?"
                ],
                [
                  "Online, picture never appears",
                  "Media",
                  "Camera permission, VPN, strict network"
                ],
                [
                  "Picture freezes, then drops",
                  "Media or heat",
                  "Signal, relay, phone temperature, laptop sleep"
                ],
                [
                  "Picture fine, wheels do nothing",
                  "Bluetooth / motors",
                  "Motor switch, pack, board link"
                ],
                [
                  "Picture fine, map blank",
                  "Map tiles or location",
                  "Location permission, tiles loading"
                ]
              ]
            }
          },
          "A denied camera permission is a black frame with a healthy account. No camera grant, no picture. Open the system settings on the phone, grant it, and start the call again. A lens covered by a case is the mechanical version. Take the case off the lens, not off the whole diagnosis.",
          "If the small picture works and the sharp one stays black, stay on the small one. You have a path. The larger one is a luxury the network is refusing. Do not debug it in a driveway with the wheels down."
        ]
      },
      {
        id: "both-ends-need-the-internet",
        heading: "Both ends need the internet",
        body: [
          "It feels like two devices on one network should just see each other. The call can end up direct, after they have met. The meeting itself goes through the account's realtime channel, which lives on the internet. No internet, no introduction, no picture.",
          "A router that is up, with no upstream, is not enough. A phone on Wi-Fi and a laptop on that same Wi-Fi still both need to reach the outside long enough to start the call. After that, a strict network may also need a relay, which is also on the internet.",
          "A power cut that kills the router kills the camera even if the phone is on a battery pack. The pack keeps the phone alive. It does not keep the introduction alive."
        ]
      },
      {
        id: "guest-wi-fi-and-captive-portals",
        heading: "Guest Wi-Fi and captive portals",
        body: [
          "Isolation on a guest network sounds like it would block a camera. It blocks devices from talking to each other locally. This call is introduced on the internet, and the picture often goes through a relay when a direct path is refused. Isolation can force that relay. It does not, by itself, forbid the watch.",
          "A portal that wants a tickbox, a room number, or a password every morning is a different failure. The phone cannot click a cafe splash screen forever. If the guest Wi-Fi drops devices that go quiet, the phone will look asleep even though the app is awake. Test it for an hour, not a minute.",
          "Put the camera phone on the guest side if you do not want it on the same network as your laptops. Do not put it on a network you forget the password of. You will be the one standing on a chair when it drops."
        ]
      },
      {
        id: "vpns",
        heading: "VPNs",
        body: [
          "WebRTC has to find a route. Some VPNs allow that. Some block the UDP it wants, or hairpin both ends through a far country so the call fails or arrives late and broken. The symptom is a phone that looks online and a picture that never paints, or a picture that stutters until you give up.",
          "Test with the VPN off on both sides. If the call works then, you have your answer. Turn the VPN back on one side at a time if you need to know which end is the problem. Do not change five settings at once.",
          "The phone's work VPN, the kind a company installed, may be mandatory. Then that phone is a bad camera on that network. Use a SIM that is not inside the tunnel, or use a different phone. Do not uninstall a work profile you do not own.",
          "Latency through a distant VPN exit is real. Even a call that connects can be too late to drive with. For a parked camera, late is annoying. For wheels, late means [steering late](/articles/drive-a-robot-from-a-browser), worse."
        ]
      },
      {
        id: "office-and-school-networks",
        heading: "Office and school networks",
        body: [
          "Corporate Wi-Fi blocks the kinds of traffic a call needs, or it forces everything through a proxy that does not speak this. The symptom is an account that loads and a robot that stays a tile. Your home Wi-Fi worked. The office will not, and no checkbox in the account changes their firewall.",
          "A phone hotspot is the usual way out, if your workplace allows it. The picture is data, and a hotspot is a metered SIM. Use the small picture for a check, not a film.",
          "Do not ask the office to open ports toward your house. The design does not need inbound ports. If their network cannot reach the internet's ordinary call paths, that network cannot be the operator side. Move.",
          "The robot's own network is a separate question. A phone on a home router can be watched from a cafe that is friendly, and fail from a cafe that is not. Test the pair of networks you will actually use. 'It worked yesterday' was a different pair."
        ]
      },
      {
        id: "watching-from-far-away",
        heading: "Watching from far away",
        body: [
          "You do not need to be on the same Wi-Fi, or in the same country. Sign in, open the phone you claimed, and the call is the same shape. The introduction finds a path. Often that path is a relay once you are far away and the phone is behind a home router.",
          "Delay grows with distance and with a busy relay. A voice in the kitchen arrives late. Speak, then wait, then listen. People talk over themselves the first day and think the audio is broken.",
          "The phone's data, if it is on a SIM, is spent where the phone is, not where you are. Your hotel Wi-Fi spends your side. A long evening of a sharp picture is a lot of data on a metered SIM. Use the small picture if you are only checking a door."
        ]
      },
      {
        id: "keep-the-watching-computer-awake",
        heading: "Keep the watching computer awake",
        body: [
          "The phone fights sleep because the app holds the screen and a notification. The laptop does not. A closed lid, a lock screen, or a browser that freezes background tabs will drop the call. That drop is a stop, by design. You do not get a robot that keeps the last stick position while your machine naps.",
          "Plug the laptop in. Tell the system not to sleep for the session. If you drive from a phone, disable the auto-lock for that session and do not put it in a pocket. A pocket lock is a coast.",
          "A frozen picture is the warning. If the frame stops changing and you did not hit stop, assume the call is unhealthy and take your hand off the stick. The robot should already be stopping. Do not refresh in a panic while still holding a direction. Refresh is a new call. The old command should be dead."
        ]
      },
      {
        id: "the-map-is-blank-or-wrong",
        heading: "The map is blank or wrong",
        body: [
          "Indoors the dot wanders or never appears. A denied location permission removes it on purpose. Empty means unknown, not the middle of the ocean and not your house. The map is a guess the phone reports; the camera is what you steer by.",
          "The marker can point the wrong way next to the motors. Motors disturb the phone's compass; see [sensors and telemetry](/articles/what-the-phone-reports-each-second). A wrong arrow on a right dot is still a bad steering cue. Look at the camera. Turn until the doorway is the doorway.",
          "The map needs the browser to load map tiles. A failed tile looks like a blank panel. The camera call may still be fine. Do not reboot the robot because the basemap is gray."
        ]
      },
      {
        id: "if-the-wheels-are-the-problem",
        heading: "If the wheels are the problem",
        body: [
          "A live picture with motionless wheels is not a network fault. Go to [phone robot troubleshooting](/articles/phone-robot-troubleshooting): the motor switch, the motor pack, and the Bluetooth link to the board come first."
        ]
      }
    ]
  },
  {
    updated: "2026-12-07",
    faq: [
      {
        q: "Does muting the microphone save data?",
        a: "Very little. Audio is about 32 kbps. Dropping to the small picture is what saves data."
      },
      {
        q: "Does a relay double my data?",
        a: "On each side, no: the phone sends once and the browser receives once. But both sides are metered if both are on mobile data."
      },
      {
        q: "Is 1 GB enough for a day of checking a camera?",
        a: "For short looks on the small picture, easily. For leaving the sharp picture open, no."
      }
    ],
    replaces: [
      "smaller-picture-on-a-thin-signal",
      "wifi-robot-vs-mobile-network",
      "control-robot-over-lte",
      "a-long-trip-needs-a-sim"
    ],
    slug: "how-much-data-a-watch-uses",
    cluster: "link",
    title: "How much mobile data a live phone camera or robot uses over LTE",
    description: "Real numbers: about 90 MB an hour for the small picture, about 760 MB for 720p. Wi-Fi vs SIM, relays, and how to plan a data budget for a long robot trip.",
    summary: [
      "Small picture (320×240, 10 fps): about 150 kbps video, roughly 90 MB per hour with audio.",
      "Sharp picture (720p): up to 1.5 Mbps, roughly 760 MB per hour.",
      "The second camera adds about 250 kbps. Audio is small; video is the cost.",
      "On a SIM, start small, test the route, and buy twice the data you calculate."
    ],
    intro: [
      "Video is the expensive part of a call. The phone aims at fixed bitrates, set in the project's protocol, so the arithmetic is simple. This page gives the numbers, then how to keep a long trip on a cheap SIM.",
      {
        figure: "data-per-hour",
        caption: "Approximate data per hour at each picture size, including audio, telemetry, and about 10 % network overhead."
      }
    ],
    sections: [
      {
        id: "the-numbers",
        heading: "The numbers",
        body: [
          {
            table: {
              caption: "Per-hour figures include audio, telemetry (about 2 kbps), and 10 % overhead. A busy scene, poor signal, or a relay can move the real number.",
              head: [
                "Picture",
                "Size and rate",
                "Bitrate",
                "Per hour (approx.)"
              ],
              rows: [
                [
                  "Small",
                  "320×240, 10 fps",
                  "150 kbps",
                  "90 MB"
                ],
                [
                  "Small + second camera",
                  "plus 320×240, 15 fps",
                  "400 kbps",
                  "215 MB"
                ],
                [
                  "Sharp",
                  "1280×720, 24–30 fps",
                  "up to 1.5 Mbps",
                  "760 MB"
                ],
                [
                  "Audio only share",
                  "Opus",
                  "≈32 kbps",
                  "≈15 MB of the totals above"
                ]
              ]
            }
          },
          "Do the arithmetic before a long look. A sharp picture for an hour is hundreds of megabytes, and if a relay is in the middle, the phone sends that and your browser receives it. Two meters, two bills. A small picture for a glance at a door is the one that fits a cheap SIM.",
          "Audio is the smaller part. The camera is the expensive part. Mute does not stop the video. Dropping to the small picture does.",
          "If you do not know your number, use the small picture for a timed ten minutes and read the phone's data counter. Believe that, not a blog.",
          "For your own plan, use the [mobile data calculator](/tools/robot-mobile-data-calculator)."
        ]
      },
      {
        id: "small-picture-versus-sharp-picture",
        heading: "Small picture versus sharp picture",
        body: [
          "The small picture is a thumbnail: low frame rate, low bitrate, enough to see a path. The sharper one is a proper view when Wi-Fi or a strong signal allows it. You choose from the browser. The phone applies it to the camera and to the encoder.",
          "If the phone cannot open the sharp size, it falls back rather than killing the call. You get a middle picture instead of a black box. That is a success. Treat it as one.",
          "On a SIM, start small. Promote it only when the delay is stable. A sharp picture that arrives in bursts is worse for driving than a small picture that arrives steadily. Bursts make you steer twice.",
          "The phone only captures while someone is actually connected. A paired phone with nobody watching is not streaming a sharp picture into the void."
        ]
      },
      {
        id: "wi-fi-or-a-sim",
        heading: "Wi-Fi or a SIM",
        body: [
          "On Wi-Fi the picture is sharper and the delay is smaller, and the robot dies at the property line. That is the right network for the kitchen, the workshop, and learning to steer. It is the wrong network for a village.",
          "On the mobile network the picture shrinks, the delay grows, and the robot can keep going. Data is metered. A long watch on a sharp picture will spend a plan faster than a small picture you only open while you drive.",
          "The phone chooses the network the way a phone always does. If it is joined to the house Wi-Fi, it will prefer it, including a weak Wi-Fi that is worse than the SIM. Forget the house network when you want the SIM, or walk it out until Wi-Fi actually drops.",
          "Hand-off in the middle of a field can blip the call. The wheels are supposed to stop during the blip. You start again. That is annoying and correct.",
          "Practice the stop on Wi-Fi. Practice the delay on the SIM in the driveway. Then the field is not the first time you have seen either."
        ]
      },
      {
        id: "driving-over-lte",
        heading: "Driving over LTE",
        body: [
          "Wi-Fi ends at the yard. A robot that leaves the yard needs the same network a phone uses on a walk. Put a SIM in it, or leave the phone's plan active. The browser can be on any ordinary connection. It does not have to be on that SIM.",
          "Mobile networks are often strict about direct connections. The call may bounce through a relay. That adds a little delay and it costs data on the phone's plan for as long as you watch. A smaller picture is the polite choice on a weak bar.",
          "Delay is the thing you feel. You steer late. You learn to go slower than the video tempts you to. The safety net is not your reflexes. If the picture freezes and the commands stop, the phone tells the motors to stop, and the board stops anyway if it hears nothing.",
          "Test the SIM in the driveway before you care about a long trip. Some plans throttle a hotspot-like flow. Some buildings have no signal at the door and plenty in the field, or the reverse. The phone's own status line is the honest report."
        ]
      },
      {
        id: "a-long-trip-needs-a-sim-tested-on-the-route",
        heading: "A long trip needs a SIM, tested on the route",
        body: [
          "The flattering test is a robot in the driveway on the house network. The picture is clean. Everyone is impressed. The gate is where that test ends. Beyond it, only the mobile network exists, and only where that network exists.",
          "Put the SIM in the robot's phone and walk. Not the new phone in your pocket. The old one, in a spot as low as the plank will carry it, because a pocket is higher than a deck and height is signal. Mark the dead patches. A dead patch is a place the wheels will stop, if you are lucky, or a place you will drive blind, if you are not.",
          "Data is part of the walk. Watch for a while on the small picture and see what the plan thinks of a long call. A throttled SIM is a stop you paid for.",
          "Do not tether the robot to the phone in your pocket and call that a solution. Then the range is your range, and you are not watching a crossing. You are walking.",
          {
            callout: "Kevin's 3.9 km crossing is a SIM problem, not a Wi-Fi problem. At a walking pace of about 1.5 km/h the drive itself is under three hours, which is roughly 250 MB on the small picture. The plan is sized for retries and rehearsals, not for the heroic single run.",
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
        q: "Can it be an intercom that rings?",
        a: "No. Talk works only while you already have the call open. Nobody at the phone's end can call you from it."
      },
      {
        q: "Do headphones help?",
        a: "They stop you hearing the room twice on your side. They do nothing for echo at the phone's end."
      }
    ],
    replaces: [
      "echo-when-the-robot-talks",
      "the-speaker-can-be-too-loud",
      "talk-through-the-robot"
    ],
    slug: "two-way-audio-phone-camera",
    cluster: "link",
    title: "Talk through the phone: two-way audio, echo, and volume",
    description: "Hold to talk in the browser and the phone plays your voice. How it works, why echo and howling happen, how loud to set it, and what changes on a robot.",
    summary: [
      "You hear the room continuously; you hold a button (or T) to talk.",
      "Echo is the phone's speaker leaking into its own mic. Lower the volume and avoid hard surfaces.",
      "The phone's volume buttons are the only volume control. Set it in the room.",
      "On a robot, wind and motor whine join the mic. That noise is also useful information."
    ],
    intro: [
      "Two-way audio is why a phone beats a mute camera for a porch or a child's room. You hear the room. You answer. The answer comes out of the phone's speaker, which is small and close. People in the room hear a voice, not a public-address system.",
      "In the browser you hold to talk, the way a radio works, so the mic and the speaker are not both shouting the whole time. Let go, and you go back to listening. That also keeps a howl from starting as easily.",
      "The person at home does not press anything to hear you, as long as the call is up and the media volume is up. Silence the ringer so a text does not blast through your sentence.",
      "Sound and picture share the same call. If the picture is up, the voice has a path. If the call drops, both drop. There is no separate intercom line."
    ],
    sections: [
      {
        id: "why-echo-happens",
        heading: "Why echo happens",
        body: [
          {
            figure: "audio-echo",
            caption: "Your voice leaves the phone's speaker, bounces off nearby surfaces, and reaches the phone's microphone. Echo cancellation removes most of it; distance, soft surfaces, and lower volume remove the rest."
          },
          "Echo happens when the phone's speaker feeds its own microphone and comes back to you a moment later. Put the phone on a soft surface, lower the volume, and do not sit the microphone facing a bare wall right behind the speaker. The phone tries to cancel echo. A loud tiled kitchen will still defeat it.",
          "You will hear yourself a beat late if the robot's speaker is loud and its microphone is open. That is physics, then a software canceller that is good and not magic. Hold to talk so you are not feeding the speaker during the worst of it.",
          "Turn the media volume down until a person beside the robot can hear you and the howl stops. Then stop. Louder feels clearer for one sentence and then fills the call with a whistle.",
          "Do not mount the phone in a hard cup. A cup is a megaphone aimed at the microphone. A bit of cloth under the phone, and a clear path for sound out the front, behaves better. Do not cover the mic hole with tape and then wonder why the field is silent.",
          "Headphones on the operator's side help you. They do nothing for the robot's mic. The howl is on the robot."
        ]
      },
      {
        id: "how-loud",
        heading: "How loud",
        body: [
          "Talk is hold-to-talk from the browser, played out loud on the robot. Echo is the mic hearing that speaker. Volume is the other half. A phone at full media volume, on a wooden plank, is a surprising shout. Set it while you are in the room, not from the other side of a test you cannot hear.",
          "There is no separate 'robot loudness' that the account remembers as a safety limit. The phone's own volume buttons are the control. A pocket dial of those buttons while the phone is mounted will surprise you later. Glance at the buttons if a session starts louder than the last one.",
          "A shelf camera in a baby's room should be barely audible. Say the name first, quietly, once you know the level. Do not test with a shout. The [baby monitor guide](/articles/spare-phone-baby-monitor) covers the rest of that setup.",
          "Too quiet is the other failure, in a workshop with a tool running. You will not win against a saw. Wait, or accept that talk is for quiet rooms. Raising the volume until it distorts does not add range. It adds a rattle.",
          "Headphones on the operator stop you hearing the room twice. They do not change how loud the robot is in its own room. Walk over and listen once. That walk is the calibration."
        ]
      },
      {
        id: "talking-through-a-moving-robot",
        heading: "Talking through a moving robot",
        body: [
          "Talking through the robot is the same path as talking through a parked phone. The difference is that the speaker is moving, and wind and motor noise are now in the microphone.",
          "Motor noise is a whine in the mic, not a bug in the codec. Mount the phone off the plank a little, on something that does not buzz, and do not tape the microphone hole shut. You still want to hear the surface.",
          "People near the robot will hear you. Say so, if you are driving past them. A talking plank is funny until it is rude. Volume that is clear at two metres is the target, not volume that carries across a field.",
          "Motors add a whine. The canceller is built for a voice in a room, not for a gearbox. You will hear the motors. Use that. Silence from the motors while the stick is forward means they are not actually turning."
        ]
      },
      {
        id: "if-you-hear-nothing",
        heading: "If you hear nothing",
        body: [
          {
            list: [
              "No sound from the room: the microphone permission was denied, or the operator page has the robot's audio muted. Unmute on the page; grant the permission in Android settings and restart the call.",
              "They cannot hear you: your browser's microphone permission, or you are not holding the talk button. Media volume on the phone may also be at zero.",
              "Sound cuts in and out with the picture: it is the same call. Fix the connection, not the audio. See [no picture troubleshooting](/articles/no-picture-video-call-troubleshooting)."
            ]
          }
        ]
      }
    ]
  }
];
