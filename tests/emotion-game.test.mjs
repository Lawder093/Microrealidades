import assert from "node:assert/strict";
import test, { after } from "node:test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
const root = fileURLToPath(new URL("..", import.meta.url));
const vite = await createServer({
  appType: "custom",
  configFile: false,
  root,
  resolve: { alias: { "@": root } },
  server: { middlewareMode: true, hmr: false },
});
after(() => vite.close());
const { EMOTIONS, EMOTION_BY_ID } = await vite.ssrLoadModule(
  "/lib/emotions/data.ts",
);
const { createEmotionRounds, emotionGameReducer } = await vite.ssrLoadModule(
  "/lib/emotions/game.ts",
);
function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

test("each deck contains eight unique emotions and three distinct shuffled choices including its character", () => {
  const positions = new Set(),
    orders = new Set();
  for (let seed = 1; seed <= 100; seed++) {
    const rounds = createEmotionRounds(random(seed));
    assert.equal(rounds.length, 8);
    assert.equal(new Set(rounds.map((round) => round.emotionId)).size, 8);
    for (const round of rounds) {
      assert.equal(round.options.length, 3);
      assert.equal(new Set(round.options).size, 3);
      assert.ok(round.options.includes(round.emotionId));
      round.options.forEach((id) => assert.ok(EMOTION_BY_ID[id]));
      positions.add(round.options.indexOf(round.emotionId));
    }
    orders.add(rounds.map((round) => round.emotionId).join(","));
  }
  assert.equal(positions.size, 3);
  assert.ok(orders.size > 90);
});

test("retries are kind and unscored, representation can be skipped, and only eight contextualized rounds complete the game", () => {
  const rounds = createEmotionRounds(random(9));
  const before = JSON.stringify(rounds);
  let state = emotionGameReducer(
    { screen: "welcome" },
    { type: "start", rounds },
  );
  for (let index = 0; index < 8; index++) {
    assert.equal(state.screen, "playing");
    assert.equal(state.roundIndex, index);
    assert.equal(state.phase, "recognize");
    assert.equal(
      emotionGameReducer(state, { type: "next", roundIndex: index }),
      state,
    );
    const round = rounds[index],
      wrong = round.options.find((id) => id !== round.emotionId);
    state = emotionGameReducer(state, {
      type: "answer",
      roundIndex: index,
      emotionId: wrong,
    });
    assert.equal(state.phase, "recognize");
    assert.equal(state.roundIndex, index);
    assert.equal(state.tryAgain, true);
    state = emotionGameReducer(state, {
      type: "answer",
      roundIndex: index,
      emotionId: round.emotionId,
    });
    assert.equal(state.phase, "represent");
    assert.equal(state.tryAgain, false);
    state = emotionGameReducer(state, { type: "discuss", roundIndex: index });
    assert.equal(state.phase, "context");
    const old = state;
    state = emotionGameReducer(state, { type: "next", roundIndex: index });
    assert.notEqual(state, old);
    assert.equal(
      emotionGameReducer(state, { type: "next", roundIndex: index }),
      state,
      "un doble click no debe saltar una bolita",
    );
  }
  assert.deepEqual(state, { screen: "complete" });
  assert.equal(JSON.stringify(rounds), before);
  const restart = emotionGameReducer(state, {
    type: "start",
    rounds: createEmotionRounds(random(99)),
  });
  assert.equal(restart.roundIndex, 0);
  assert.equal(restart.phase, "recognize");
  assert.equal(restart.tryAgain, false);
  assert.equal("answers" in restart, false);
  assert.equal("score" in restart, false);
});

test("every emotion has a supported local illustration, non-color visual clues, an explanation and a contextual question", async () => {
  const palette = [
    "#EBC34F",
    "#7399C4",
    "#A18BC4",
    "#D66B70",
    "#E8A35C",
    "#9BA65B",
    "#65B4A4",
    "#D68BB5",
  ];
  assert.deepEqual(
    EMOTIONS.map((entry) => entry.color),
    palette,
  );
  for (const emotion of EMOTIONS) {
    const illustration = await readFile(`${root}/public${emotion.image}`);
    if (emotion.image.endsWith(".svg")) {
      const svg = illustration.toString("utf8");
      assert.match(svg, /viewBox="0 0 360 360"/);
      assert.match(svg, /feTurbulence/);
      assert.ok(svg.includes(emotion.color));
      assert.doesNotMatch(svg, /<script|<foreignObject|<image|href=/i);
    } else {
      assert.match(emotion.image, /\.jpe?g$/i);
      assert.deepEqual([...illustration.subarray(0, 3)], [0xff, 0xd8, 0xff]);
      assert.deepEqual([...illustration.subarray(-2)], [0xff, 0xd9]);
    }
    assert.ok(emotion.imageDescription.length > 60);
    assert.ok(emotion.explanation.length > 40);
    assert.match(emotion.question, /\?$/);
  }
});
