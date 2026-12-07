import { article } from "./types.ts";

/** Fourth batch. What Kevin's own build taught, episodes 3 and 4. */
export const robotArticlesFourth = [
  article(
    "3d-printed-body-for-a-phone-robot",
    "robot",
    "A 3D-printed body for an old phone robot",
    "Kevin's body is printed, wobbly, and on toy car wheels. A printed chassis works if the phone is firm, the battery is low, and the wheels can still be swapped.",
    [
      "A plank is the cheapest honest body. A printed chassis is the next step, not a requirement. Kevin got one in episode 3, and the first thing it taught was that printed does not mean stiff. Thin walls flex. The phone nods on every bump, and the picture nods with it.",
      "Print the parts that carry load thicker than the slicer suggests. The motor mounts and the phone cradle take the shocks. Decorative panels can stay thin. If a part wobbles in your hand, it will wobble more on the floor.",
      "Leave room for change. The first wheels will not be the last, the motor board will move, and the battery will get bigger. Screw holes and slots beat glue. A body you cannot open is a body you will reprint.",
      "Keep the phone's camera clear, its speaker and microphone uncovered, and air around it while it charges. A neat printed box that seals the phone in is the same mistake as a sealed tub on a shelf.",
      "PLA softens in a hot car and in full summer sun. For the field, either print in a tougher material later or accept that the printed body is the indoor body. Kevin's is, for now.",
    ],
  ),
  article(
    "toy-car-wheels-on-a-robot",
    "robot",
    "Toy car wheels on a homemade robot",
    "Toy car wheels are free and they fit the first indoor drives. They are small, hard, and slippery, so they belong on floors, not in the field.",
    [
      "Kevin's first wheels came off a toy car. That is a fine start. They are light, they are round, and you already own them. Indoors, on a flat floor, they roll well enough to prove the motors, the board, and stop.",
      "Small wheels mean slow travel at the same motor speed. Each turn of the gearbox moves the robot only as far as the wheel's circumference. If your robot feels painfully slow, the wheel diameter is part of the answer before you touch the code.",
      "Hard plastic tyres slip. On a smooth floor they spin on a quick start, and on a rug they bounce. A band of rubber or a strip of bicycle tube around each wheel gives grip for almost nothing.",
      "The fit to the motor shaft is the weak point. Toy hubs are made for a toy axle, not a D-shaft. A loose wheel wobbles, then walks off the shaft. Glue, a set screw, or a printed adapter keeps it on.",
      "Outdoors the rule from the wheel-size note still holds: a wheel smaller than the grass cannot roll over it. Toy wheels are the indoor chapter. Bigger ones come before the yard.",
    ],
  ),
  article(
    "arduino-upload-wrong-port",
    "robot",
    "The Arduino upload went to the wrong port",
    "If the sketch will not upload, or uploads and nothing changes, check the port first. Kevin's first brain was delivered to the wrong address.",
    [
      "The Arduino IDE sends the sketch to whatever port is selected. With a phone, a Bluetooth adapter, and a USB hub plugged in, there can be several. Pick the wrong one and the upload fails, or worse, it seems fine and the Nano never got it.",
      "Unplug the Nano and look at the port list. Plug it back in and look again. The port that appeared is the board. On Windows it is a COM number, on a Mac it is a usbserial or wchusbserial name, on Linux it is usually ttyUSB0.",
      "Many cheap Nanos use a CH340 USB chip and need its driver before any port shows up. Some also need the 'old bootloader' processor option. If the port is right and the upload still times out, try that setting before you blame the board.",
      "Keep D0 and D1 free. They are the USB serial line the upload uses. Kevin's sketch talks to the HM-10 on D2 and D4 for exactly this reason. A module wired to D0 and D1 fights the upload and makes a healthy board look dead.",
      "When the upload finishes, open the serial monitor at 115200 and look for the board's hello line. A sketch you have not seen start is only a hope that it started.",
    ],
  ),
  article(
    "robot-does-not-move-check-the-battery",
    "robot",
    "Mission control says drive and nothing happens",
    "The call is up, the board is connected, and the wheels do not turn. Before you debug the code, check the motor battery. Kevin's first drive was a dead pack.",
    [
      "In Kevin's episode 4 the sketch was uploaded, Bluetooth was connected, mission control said drive, and nothing moved. The motor pack was flat. The Nano runs on very little, so it looked alive while the motors had nothing to push with.",
      "Read the B line if you have one. With the voltage divider soldered in, the board reports the motor pack in millivolts and the browser shows it. Kevin's divider is not fitted yet, so his board sends no B line at all. A missing number is not a healthy number. It is no number.",
      "No meter reading? Put the robot on a box and drive with the wheels in the air. A healthy pack spins them right away. A tired one hums, twitches, or turns one wheel and not the other.",
      "Then check the boring things in order: the motor battery switch, the pack's connector, the motor wires at the driver terminals, and, on an L298N, the enable jumpers. Only after those should the protocol or the code get a look.",
      "Charge both packs the night before any real drive. The phone's percentage on the screen says nothing about the motors. They are two batteries on purpose.",
    ],
  ),
  article(
    "why-my-robot-moves-so-slowly",
    "robot",
    "Why the robot moves so slowly",
    "A first drive that crawls is normal. Slow comes from small wheels, a low speed limit, a tired pack, and gearmotors built for torque. Only some of that needs fixing.",
    [
      "Kevin's first metres in episode 4 were very slow. That is the right first speed. A slow robot gives you time to see the late picture, to let go, and to watch stop work.",
      "Look at the speed limit first. Mission control caps the drive value, and a low cap is a feature for the first hallway. Raise it a little at a time, not all at once.",
      "Then look at the pack. A battery near empty gives the driver less to work with, and small drivers lose some voltage on the way. Kevin runs on two L9110S modules, which are cheap and modest. A fresh, correctly sized pack is often the biggest jump in speed.",
      "Wheel size is the next. A small toy wheel covers little ground per turn. Bigger wheels make the same motor faster, and they also need more torque, so go up in steps.",
      "Gear reduction is last, and usually it should stay. Fast bare motors stall in grass. A robot that is slow indoors and still moving outdoors is better than one that is quick on the floor and stuck at the first tuft.",
    ],
  ),
  article(
    "teach-a-skid-steer-robot-to-turn",
    "robot",
    "Teaching a skid-steer robot to turn",
    "A robot with no steering turns by running one side slower than the other, or backwards. Kevin has two motors a side. Test turns on a box before the wall gets close.",
    [
      "Kevin can drive straight. Turning is the next episode, because the wall was getting closer. He has four motors, two on the left and two on the right, and no steering at all. Like a tank, he turns by giving the two sides different speeds.",
      "A gentle curve is one side a bit slower than the other. A spin in place is one side forward and the other backward. Spinning is the tool for tight rooms. Curves are for corridors and field tracks.",
      "Four wheels that cannot steer have to skid sideways to turn. On a rug that scrub eats power, and a weak pack or a small driver may stall mid-turn. Hard toy wheels skid more easily, which helps here and hurts on a slope. Two driven wheels and a caster turn with less fight.",
      "If a left command turns right, a side is wired backwards or the left and right outputs are swapped. If one wheel on a side fights the other, that one motor is reversed. Fix it at the driver terminals, not with a sign flip buried in the code, so the next person reading the wiring is not fooled.",
      "Turn slowly through the late picture. The video shows where the robot was, not where it is. Short nudges, a pause, and another look beat one long held turn that ends at the skirting board.",
    ],
  ),
];
