import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SIMULATOR_RULES,
  aggregateInnings,
  buildScoreboard,
  deriveNextDeliveryState,
  formatOvers,
  formatRunRate,
  shouldEndInnings,
  type BallScoreInput,
  type InningsProgress,
} from "../src/lib/scoreboard";
import { EVENT_WEIGHTS, generateBall, type BallEventType } from "../src/lib/ball-generator";

const MATCH = { team1: "India", team2: "Australia", current_innings: 2 };

function ball(partial: Partial<BallScoreInput> & { innings: number }): BallScoreInput {
  return {
    runs: 0,
    extras: 0,
    wickets: 0,
    is_legal: true,
    event_type: "dot",
    ...partial,
  };
}

test("formatOvers converts legal deliveries to overs.balls", () => {
  assert.equal(formatOvers(0), "0.0");
  assert.equal(formatOvers(5), "0.5");
  assert.equal(formatOvers(6), "1.0");
  assert.equal(formatOvers(17), "2.5");
  assert.equal(formatOvers(120), "20.0");
});

test("formatRunRate uses legal deliveries only and handles zero balls", () => {
  assert.equal(formatRunRate(0, 0), "0.00");
  assert.equal(formatRunRate(47, 24), "11.75");
  assert.equal(formatRunRate(0, 6), "0.00");
  assert.equal(formatRunRate(120, 30), "24.00");
});

test("aggregateInnings includes extras in team runs and counts legal deliveries separately", () => {
  const balls: BallScoreInput[] = [
    ball({ innings: 1, runs: 4, event_type: "boundary" }),
    ball({ innings: 1, runs: 0, extras: 1, is_legal: false, event_type: "wide" }),
    ball({ innings: 1, runs: 2, extras: 1, is_legal: false, event_type: "no_ball" }),
    ball({ innings: 1, runs: 0, extras: 2, is_legal: true, event_type: "bye" }),
    ball({ innings: 1, runs: 0, extras: 1, is_legal: true, event_type: "leg_bye" }),
    ball({ innings: 1, runs: 0, wickets: 1, event_type: "wicket" }),
    ball({ innings: 1, runs: 1, event_type: "run" }),
  ];

  const agg = aggregateInnings(balls).get(1)!;
  assert.equal(agg.runs, 4 + 1 + (2 + 1) + 2 + 1 + 0 + 1, "team score = runs + all extras");
  assert.equal(agg.runs_batted, 7, "batsman runs exclude extras");
  assert.equal(agg.extras, 5, "wides, no-ball penalty, byes and leg-byes are extras");
  assert.equal(agg.wickets, 1, "wickets tracked separately from runs");
  assert.equal(agg.legal_balls, 5, "wides and no-balls are illegal; byes/leg-byes are legal");
});

test("buildScoreboard maps teams, overs, run rate and chase target", () => {
  const scoreboard = buildScoreboard(MATCH, [
    { innings: 1, runs: 47, runs_batted: 47, extras: 0, wickets: 1, legal_balls: 24 },
    { innings: 2, runs: 39, runs_batted: 38, extras: 1, wickets: 1, legal_balls: 17 },
  ]);

  assert.equal(scoreboard.innings.length, 2);
  assert.equal(scoreboard.innings[0].batting_team, "Australia");
  assert.equal(scoreboard.innings[0].bowling_team, "India");
  assert.equal(scoreboard.innings[0].overs, "4.0");
  assert.equal(scoreboard.innings[0].run_rate, "11.75");

  assert.equal(scoreboard.innings[1].batting_team, "India");
  assert.equal(scoreboard.innings[1].bowling_team, "Australia");
  assert.equal(scoreboard.innings[1].runs, 39);
  assert.equal(scoreboard.innings[1].extras, 1);
  assert.equal(scoreboard.innings[1].overs, "2.5");
  assert.equal(scoreboard.innings[1].run_rate, "13.76");

  assert.equal(scoreboard.current?.innings, 2);
  assert.equal(scoreboard.target, 48, "target = first innings runs + 1");
});

test("buildScoreboard handles continuous innings pairs and empty active innings", () => {
  const first = buildScoreboard({ ...MATCH, current_innings: 3 }, [
    { innings: 1, runs: 100, runs_batted: 98, extras: 2, wickets: 4, legal_balls: 60 },
    { innings: 2, runs: 101, runs_batted: 99, extras: 2, wickets: 6, legal_balls: 62 },
  ]);
  assert.equal(first.current?.innings, 3);
  assert.equal(first.current?.batting_team, "Australia", "odd innings = team2");
  assert.equal(first.current?.runs, 0);
  assert.equal(first.target, null, "no target in the first innings of a pair");

  const chasing = buildScoreboard({ ...MATCH, current_innings: 4 }, [
    { innings: 1, runs: 100, runs_batted: 98, extras: 2, wickets: 4, legal_balls: 60 },
    { innings: 2, runs: 101, runs_batted: 99, extras: 2, wickets: 6, legal_balls: 62 },
    { innings: 3, runs: 145, runs_batted: 140, extras: 5, wickets: 3, legal_balls: 72 },
    { innings: 4, runs: 10, runs_batted: 10, extras: 0, wickets: 0, legal_balls: 6 },
  ]);
  assert.equal(chasing.target, 146, "target from the most recent odd innings, not innings 1");
});

test("deriveNextDeliveryState produces deterministic increasing seq and correct over/ball numbers", () => {
  const base: InningsProgress = {
    innings: 1,
    runs: 0,
    wickets: 0,
    legal_balls: 0,
    max_seq: 42,
    last_ball: null,
  };

  assert.deepEqual(deriveNextDeliveryState(base), {
    seq: 43,
    innings: 1,
    over_number: 0,
    ball_number: 1,
  });

  // A wide at ball 6 of the over: illegal, so the next ball stays in over 0 (ball 7).
  const afterWideAtSix: InningsProgress = {
    ...base,
    legal_balls: 5,
    last_ball: { over_number: 0, ball_number: 6, is_legal: false },
  };
  assert.deepEqual(deriveNextDeliveryState(afterWideAtSix), {
    seq: 43,
    innings: 1,
    over_number: 0,
    ball_number: 7,
  });

  // 6th legal delivery completes the over even if delivered at ball_number 8.
  const afterOverComplete: InningsProgress = {
    ...base,
    legal_balls: 6,
    last_ball: { over_number: 0, ball_number: 8, is_legal: true },
  };
  assert.deepEqual(deriveNextDeliveryState(afterOverComplete), {
    seq: 43,
    innings: 1,
    over_number: 1,
    ball_number: 1,
  });

  // Ball number is capped to satisfy balls_ball_number_valid (<= 20).
  const longOver: InningsProgress = {
    ...base,
    legal_balls: 5,
    last_ball: { over_number: 0, ball_number: 20, is_legal: false },
  };
  assert.equal(deriveNextDeliveryState(longOver).ball_number, 20);
});

test("shouldEndInnings enforces all out, overs limit and chase target", () => {
  const progress = { innings: 1, runs: 80, wickets: 0, legal_balls: 30 };
  const rules = DEFAULT_SIMULATOR_RULES;

  assert.equal(shouldEndInnings({ ...progress, wickets: 10 }, 90, rules), true, "all out");
  assert.equal(shouldEndInnings({ ...progress, legal_balls: 120 }, 200, rules), true, "overs exhausted");
  assert.equal(shouldEndInnings({ ...progress, runs: 90 }, 90, rules), false, "chase only applies to even innings");
  assert.equal(shouldEndInnings({ ...progress, innings: 2, runs: 90 }, 90, rules), true, "target chased");
  assert.equal(shouldEndInnings(progress, 90, rules), false);
});

test("generateBall respects cricket rules for every event type", () => {
  const expectedTypes = Object.keys(EVENT_WEIGHTS) as BallEventType[];
  assert.equal(expectedTypes.length, 9);

  // Exhaustively walk the weighted selector with fine-grained RNG steps.
  const seen = new Set<BallEventType>();
  for (let i = 0; i < 2000; i++) {
    const rng = () => (i + 0.5) / 2000;
    const b = generateBall(rng);
    seen.add(b.event_type);
    assert.ok(b.runs >= 0 && b.runs <= 7);
    assert.ok(b.extras >= 0 && b.extras <= 7);
    assert.ok(b.wickets === 0 || b.wickets === 1);

    if (b.event_type === "wide" || b.event_type === "no_ball") {
      assert.equal(b.is_legal, false, "wides and no-balls are illegal deliveries");
      assert.ok(b.extras >= 1, "wide and no-ball always add extras");
      assert.equal(b.wickets, 0);
    } else {
      assert.equal(b.is_legal, true, "all other events are legal deliveries");
    }

    if (b.event_type === "bye" || b.event_type === "leg_bye") {
      assert.equal(b.runs, 0, "byes/leg-byes are extras, not batsman runs");
      assert.ok(b.extras >= 1);
    }
    if (b.event_type === "wicket") assert.equal(b.wickets, 1);
    if (b.event_type === "boundary") assert.equal(b.runs, 4);
    if (b.event_type === "six") assert.equal(b.runs, 6);
    if (b.event_type === "dot") assert.equal(b.runs + b.extras + b.wickets, 0);
    if (b.event_type === "run") assert.ok(b.runs >= 1 && b.runs <= 3);
  }
  assert.deepEqual([...seen].sort(), [...expectedTypes].sort(), "all event types are reachable");
});

test("generateBall is deterministic for the same RNG", () => {
  const makeRng = (seed: number) => () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const a = generateBall(makeRng(42));
  const b = generateBall(makeRng(42));
  assert.deepEqual(a, b);
});
