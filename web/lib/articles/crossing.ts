import { article } from "./types.ts";

/** The mission, as proof. The homepage still owns the story. */
export const crossingArticles = [
  article(
    "point-to-point-for-a-robot",
    "crossing",
    "What point-to-point means for a robot",
    "Point-to-point means leave one place and arrive at another. Not a loop in the yard. Kevin's points are two villages, about 5 km of fields apart.",
    [
      "A lot of robots are demonstrated in a circle. They start where they finish, and the video cuts before the battery does. Point-to-point is ruder. The start and the end are different places, and the machine is in the wrong village if it quits halfway.",
      "For this project the points are specific. One Slovak village, the next village, fields in between, about 5 km. A person drives. Other people can watch. The homepage is that story. This note only names the shape.",
      "The phone reports where it thinks it is. The driver uses the camera. GPS is the progress mark, not the steering wheel. Arriving is a picture of the destination and a pin that agrees, not a pin alone.",
      "Nothing in the software plots a route and follows it. There is no autonomy in the first crossing. Point-to-point here is a job for a driver, with stops that actually stop.",
      "If you build one, pick two points you can walk. Walk them. Then decide whether the robot should. The homepage is one pair of points already chosen.",
    ],
  ),
  article(
    "grass-mud-and-ditches",
    "crossing",
    "Drive across grass, mud, and ditches",
    "Fields are not floors. Grass steals torque, mud hides holes, and a ditch is a wall with a friendly top. Small wheels learn this immediately.",
    [
      "Indoor robots float across tile and then meet a rug. Outdoor ones meet grass, which is a rug that grabs. Wet grass is worse. The motors that seemed strong on a workshop floor will slow down, heat up, and stall one side, and a stall on one side is a surprise turn.",
      "Mud hides the difference between a soft patch and a hole. The camera sees a dark smear. Sound helps: a sudden quiet from one wheel means it is spinning, not rolling. Stop. Reverse. A stuck throttle digs a grave.",
      "Ditches look low until the plank is the same width as the gap. High-centering on the deck, with both wheels in the air, is a classic end. Clearance matters more than top speed. Larger wheels, a higher deck, and the honesty to go around.",
      "The failsafe will not pull you out. It will only stop you digging. Recovery is a person, or a careful reverse while you can still see.",
      "The 5 km on the homepage is this surface, not a path in a park. Budget time for going around.",
    ],
  ),
  article(
    "a-long-trip-needs-a-sim",
    "crossing",
    "A long trip needs a SIM, not the house Wi-Fi",
    "House Wi-Fi cannot cross a field. The phone needs a SIM with signal along the route. Walk the route with that phone before you send the robot.",
    [
      "The flattering test is a robot in the driveway on the house network. The picture is clean. Everyone is impressed. The gate is where that test ends. Beyond it, only the mobile network exists, and only where that network exists.",
      "Put the SIM in the robot's phone and walk. Not the new phone in your pocket. The old one, in a spot as low as the plank will carry it, because a pocket is higher than a deck and height is signal. Mark the dead patches. A dead patch is a place the wheels will stop, if you are lucky, or a place you will drive blind, if you are not.",
      "Data is part of the walk. Watch for a while on the small picture and see what the plan thinks of a long call. A throttled SIM is a stop you paid for.",
      "Do not tether the robot to the phone in your pocket and call that a solution. Then the range is your range, and you are not watching a crossing. You are walking.",
      "The homepage trip is only real on the day the SIM agrees with the fields. The software cannot argue with a hill.",
    ],
  ),
  article(
    "watch-the-crossing-live",
    "crossing",
    "Watch the crossing while it is happening",
    "Spectators watch the same kind of call the driver watches. Live picture, not a highlight reel. If the link stops, the public view stops. The wheels are supposed to stop too.",
    [
      "The point of the mission is that other people can come along. They see the picture the phone is sending and where the phone says it is. They do not get a polished edit. A muddy lens is a muddy lens.",
      "Watching spends the phone's data just as driving does. A crowd of sharp pictures is a crowd of calls. The small picture is how a weak signal still lets someone see that the robot is in a field and moving, or not moving.",
      "There is no replay baked into the page. If you looked away, you missed that minute. The story of the trip is whatever was live, plus whatever someone chose to record on their own side.",
      "A spectator is not a second driver unless they are on the account and you handed them the controls. Seeing is not steering. The stop rules still belong to the driver and to the robot.",
      "The homepage is where that trip is announced. This note is only how watching works: live, lossy, and honest.",
    ],
  ),
  article(
    "a-shelf-camera-cannot-make-the-trip",
    "crossing",
    "A camera on a shelf cannot finish a journey",
    "A security camera stays. A point-to-point robot has to leave. The phone can be either. The shelf cannot do the mission.",
    [
      "It is tempting to treat the camera notes and the trip as one feature list. They are not. A phone aimed at a door can be excellent and still be in the wrong village at the end of the day, because it never moved.",
      "The mission needs wheels, a motor pack, a surface the body can cross, and a SIM that survives the route. None of those are required to watch a pet. Adding them does not make the pet camera worse. It makes a different machine that happens to share a head.",
      "If you came here from a search for a camera, stay with the camera notes and the shelf. If you came here because a machine should arrive somewhere else, the shelf is only the rehearsal for the call.",
      "Kevin's job, the one on the front page, is the second kind. The villages are the points. The fields are the reason a shelf will not do.",
      "Same phone. Different ask. Do not buy wheels for a problem that was only a view of a room.",
    ],
  ),
  article(
    "from-a-parked-phone-to-the-next-village",
    "crossing",
    "From a parked phone to the next village",
    "Start parked. Learn the call. Then add wheels. The next village is the mission on the homepage, after the driveway and the SIM agree.",
    [
      "The sensible order is boring. First the phone as a camera on a shelf, so you know pairing, picture size, and voice. Then the phone on a plank in the workshop, so you know stop. Then the driveway on the SIM, so you know delay. Then a field you can walk out of. Then, maybe, the other village.",
      "Skipping to the village is how you learn about ditches with an audience. The software will stop the wheels. It will not carry the plank home.",
      "The homepage keeps the promise in one place: about 5 km, Slovak fields, a person driving, people watching. These notes exist so the searches around the platform have somewhere true to land, not so each one retells the trip.",
      "When the body can do a kilometre of the real surface without a rescue, the trip is a plan. Until then it is a sentence. Both can be on the site. Only one of them should be believed as a date.",
      "Parked to rolling is a hardware change. Rolling to arriving is a route, a pack, and a day of attention. The phone is ready earlier than the route is.",
    ],
  ),
];
