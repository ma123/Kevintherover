import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { boardChoices, boardLabel, boardOwners, planAssign, planSwap, type RobotBoards } from "./boards.ts";

const A = "AA:BB:CC:DD:EE:0A";
const B = "AA:BB:CC:DD:EE:0B";
const C = "AA:BB:CC:DD:EE:0C";

function connected(id: string, name = "HMSoft") {
  return { ble: "connected" as const, rssi: -60, profile: "hm10" as const, motorMv: 7400, name, id, nearby: [] };
}

const fleet: RobotBoards[] = [
  { id: "kevin", name: "Kevin", live: true, board: connected(A) },
  { id: "kevin2", name: "Kevin 2", live: true, board: connected(B) },
];

describe("boards", () => {
  it("labels boards by the end of their address", () => {
    assert.equal(boardLabel("HMSoft", A), "HMSoft ·EE:0A");
    assert.equal(boardLabel(null, A), "Unnamed ·EE:0A");
  });

  it("knows who holds which board", () => {
    const owners = boardOwners(fleet);
    assert.equal(owners.get(A)?.name, "Kevin");
    assert.equal(owners.get(B)?.name, "Kevin 2");
    assert.equal(owners.size, 2);
  });

  it("offers heard boards first, then boards other robots hold", () => {
    const robots: RobotBoards[] = [
      {
        id: "kevin",
        name: "Kevin",
        live: true,
        board: {
          ...connected(A),
          nearby: [
            { id: C, name: "HMSoft", rssi: -80, known: false },
            { id: A, name: "HMSoft", rssi: -40, known: true },
          ],
        },
      },
      fleet[1]!,
    ];
    const choices = boardChoices("kevin", robots);
    assert.deepEqual(
      choices.map((choice) => [choice.id, choice.owner?.name ?? null, choice.rssi]),
      [
        [C, null, -80],
        [B, "Kevin 2", null],
      ],
    );
  });

  it("moves a board: the holder lets go first", () => {
    assert.deepEqual(planAssign(fleet, "kevin", B), {
      release: ["kevin2"],
      connect: [{ robotId: "kevin", boardId: B }],
    });
    assert.deepEqual(planAssign(fleet, "kevin", C), { release: [], connect: [{ robotId: "kevin", boardId: C }] });
    assert.deepEqual(planAssign(fleet, "kevin", A), { release: [], connect: [] });
  });

  it("swaps boards only between two live robots that both have one", () => {
    assert.deepEqual(planSwap(fleet, "kevin", "kevin2"), {
      release: ["kevin", "kevin2"],
      connect: [
        { robotId: "kevin", boardId: B },
        { robotId: "kevin2", boardId: A },
      ],
    });
    assert.equal(planSwap([fleet[0]!, { ...fleet[1]!, live: false }], "kevin", "kevin2"), null);
    assert.equal(planSwap(fleet, "kevin", "kevin"), null);
  });
});
