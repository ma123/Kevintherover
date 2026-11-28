/**
 * Edit this list to move the public timeline.
 * status: "done" | "in-progress" | "upcoming"
 */
export type MilestoneStatus = "done" | "in-progress" | "upcoming";

export type Milestone = {
  title: string;
  status: MilestoneStatus;
  note?: string;
};

export const milestones: Milestone[] = [
  { title: "Day 0", status: "done", note: "A name, a plan, and a repo." },
  {
    title: "Kevin gets a home on the internet (server)",
    status: "in-progress",
    note: "The database is up. This site is the front door.",
  },
  { title: "Kevin gets a face (app)", status: "upcoming" },
  { title: "Kevin sees (camera, no body)", status: "upcoming" },
  { title: "Kevin gets a brain (Arduino + BLE)", status: "upcoming" },
  { title: "Building the body", status: "upcoming" },
  { title: "First steps", status: "upcoming" },
  { title: "The yard", status: "upcoming" },
  { title: "Far from home (LTE)", status: "upcoming" },
  { title: "New brain (ESP32)", status: "upcoming" },
  { title: "500 m", status: "upcoming" },
  { title: "1 km", status: "upcoming" },
  { title: "2–3 km", status: "upcoming" },
  { title: "Kevin thinks (autonomy)", status: "upcoming" },
  { title: "Mission date announced", status: "upcoming" },
  { title: "Rehearsal", status: "upcoming" },
  { title: "THE MISSION (live)", status: "upcoming" },
  { title: "Build your own Kevin.", status: "upcoming" },
];
