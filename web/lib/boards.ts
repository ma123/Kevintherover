import type { BoardSample, NearbyBoard } from "./protocol.ts";

/** What mission control knows about one robot's motor board. */
export type RobotBoards = {
  id: string;
  name: string;
  live: boolean;
  board?: BoardSample;
};

/** A board the operator can choose for a robot. owner: the robot driving with it now. */
export type BoardChoice = {
  id: string;
  name: string | null;
  /** Signal as the chosen robot hears it; null when only another robot's telemetry knows it. */
  rssi: number | null;
  known: boolean;
  owner: { id: string; name: string } | null;
};

/** Release, wait for the board to advertise again, then connect. */
export type BoardPlan = {
  release: string[];
  connect: { robotId: string; boardId: string }[];
};

/** How long a released board needs before another phone can join it. */
export const RELEASE_GAP_MS = 1500;

/** The last two bytes of the address: HM-10 boards all call themselves "HMSoft". */
export function shortId(id: string): string {
  return id.slice(-5);
}

export function boardLabel(name: string | null | undefined, id: string): string {
  return `${name ?? "Unnamed"} ·${shortId(id)}`;
}

/** Which robot holds which board, by address. Only connected boards that report an id. */
export function boardOwners(robots: RobotBoards[]): Map<string, { id: string; name: string }> {
  const owners = new Map<string, { id: string; name: string }>();
  for (const robot of robots) {
    const board = robot.board;
    if (board?.ble === "connected" && board.id) owners.set(board.id, { id: robot.id, name: robot.name });
  }
  return owners;
}

/**
 * Boards the robot could switch to: what its phone hears, plus boards other robots hold.
 * A connected HM-10 stops advertising, so those only show up through their owner's telemetry.
 * Boards the robot hears come first (strongest first), then the ones held elsewhere.
 */
/**
 * The list refreshes every second while the phone listens. Sorted by signal, rows swapped
 * places under the pointer and a click landed on another device. Known boards first, then
 * named devices by name, then the rest by address; the bars still show the signal.
 */
function steadyOrder(a: NearbyBoard, b: NearbyBoard): number {
  if (a.known !== b.known) return a.known ? -1 : 1;
  if (Boolean(a.name) !== Boolean(b.name)) return a.name ? -1 : 1;
  const byName = (a.name ?? "").localeCompare(b.name ?? "", "en", { sensitivity: "base" });
  return byName !== 0 ? byName : a.id.localeCompare(b.id);
}

export function boardChoices(robotId: string, robots: RobotBoards[]): BoardChoice[] {
  const self = robots.find((robot) => robot.id === robotId);
  const owners = boardOwners(robots);
  const choices: BoardChoice[] = [];
  const seen = new Set<string>();
  const ownId = self?.board?.ble === "connected" ? self.board.id : undefined;
  if (ownId) seen.add(ownId);
  const heard: NearbyBoard[] = [...(self?.board?.nearby ?? [])].sort(steadyOrder);
  for (const item of heard) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const owner = owners.get(item.id);
    choices.push({
      id: item.id,
      name: item.name,
      rssi: item.rssi,
      known: item.known,
      owner: owner && owner.id !== robotId ? owner : null,
    });
  }
  for (const robot of robots) {
    if (robot.id === robotId) continue;
    const board = robot.board;
    if (board?.ble !== "connected" || !board.id || seen.has(board.id)) continue;
    seen.add(board.id);
    choices.push({
      id: board.id,
      name: board.name ?? null,
      rssi: null,
      known: false,
      owner: { id: robot.id, name: robot.name },
    });
  }
  return choices;
}

/** Put boardId on robotId. A robot holding it now lets go first. */
export function planAssign(robots: RobotBoards[], robotId: string, boardId: string): BoardPlan {
  const owner = boardOwners(robots).get(boardId);
  if (owner?.id === robotId) return { release: [], connect: [] };
  return {
    release: owner ? [owner.id] : [],
    connect: [{ robotId, boardId }],
  };
}

/** Trade boards between two robots that both have one. Null when that isn't possible. */
export function planSwap(robots: RobotBoards[], a: string, b: string): BoardPlan | null {
  const first = robots.find((robot) => robot.id === a);
  const second = robots.find((robot) => robot.id === b);
  const firstBoard = first?.board?.ble === "connected" ? first.board.id : undefined;
  const secondBoard = second?.board?.ble === "connected" ? second.board.id : undefined;
  if (!first?.live || !second?.live || !firstBoard || !secondBoard || a === b) return null;
  return {
    release: [a, b],
    connect: [
      { robotId: a, boardId: secondBoard },
      { robotId: b, boardId: firstBoard },
    ],
  };
}
