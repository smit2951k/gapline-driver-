import type { Race } from "./sim.ts";
export type Member = {
  id: number;
  name: string;
  car: number;
  color: number;
  passenger: boolean;
};
export type Driver = Pick<
  Race,
  | "x"
  | "d"
  | "v"
  | "vx"
  | "time"
  | "status"
  | "score"
  | "near"
  | "passes"
  | "impact"
> & { id: number };
export type Room = {
  type: "room";
  code: string;
  track: string;
  phase: "lobby" | "loading" | "racing" | "results";
  self: number;
  host: number;
  members: Member[];
  board: Driver[];
};
export type Frame = {
  type: "frame";
  watch: number;
  ack?: number;
  board: Driver[];
  details: Pick<
    Race,
    | "count"
    | "braking"
    | "bonus"
    | "combo"
    | "chain"
    | "message"
    | "notice"
    | "steer"
    | "crashes"
    | "recover"
    | "grace"
  >;
  traffic: number[][];
};
export type Reply = Room | Frame | { type: "error"; message: string };
